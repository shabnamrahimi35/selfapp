import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Bell,
  ChevronLeft,
  CreditCard,
  RefreshCw,
  TriangleAlert,
} from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  DeviceEventEmitter,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { SafeAreaView } from "react-native-safe-area-context";
import { clearLogin, getToken, getUsername } from "../../auth";
import { API_URL } from "../../config";

// ساختار اطلاعات برنامه رزرو

type MealSlot = {
  day_of_week: number;
  meal_id: number;
  self_id: number | null;
  self_name: string;
};

// ساختار اطلاعات غذای رزروشده

type Reservation = {
  date: string;
  day_title: string;
  meal_id: number;
  meal_name: string;
  food_name: string;
  self_name: string;
};

const DAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];

export default function HomeScreen() {
  const router = useRouter();

  // اطلاعات کاربر

  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");

  // وضعیت اتصال به سلف

  const [connected, setConnected] = useState<boolean | null>(null);

  // موجودی کیف پول

  const [balance, setBalance] = useState<number | null>(null);
  const [shortfall, setShortfall] = useState<number | null>(null);
  const [estimateRange, setEstimateRange] = useState("");
  const [estimatePending, setEstimatePending] = useState(false);
  const [estimateError, setEstimateError] = useState(false);
  const requestId = useRef(0);
  const previousUsername = useRef<string | null>(null);

  // وضعیت رزرو خودکار

  const [autoReserve, setAutoReserve] = useState(false);
  const [scheduleReady, setScheduleReady] = useState(false);

  // برنامه هفتگی

  const [slots, setSlots] = useState<MealSlot[]>([]);

  // رزروهای ثبت‌شده

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [reservationsReady, setReservationsReady] = useState(false);

  // وضعیت بارگذاری

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");

  // نوتیف
  const [unreadCount, setUnreadCount] = useState(0);

  // دریافت اطلاعات صفحه خانه

  const fetchHomeData = useCallback(async () => {
    const id = ++requestId.current;
    const current = () => id === requestId.current;
    setLoading(true);
    setError("");
    setEstimatePending(true);
    setEstimateError(false);

    const clearAccountData = () => {
      setBalance(null);
      setShortfall(null);
      setEstimateRange("");
      setReservations([]);
      setReservationsReady(false);
    };

    try {
      const token = await getToken();
      const savedUsername = await getUsername();
      if (!current()) return;
      if (!token) {
        router.replace("/login");
        return;
      }
      if (previousUsername.current !== savedUsername) {
        clearAccountData();
        setConnected(null);
        setFirstName("");
        setSlots([]);
        setScheduleReady(false);
        setAutoReserve(false);
        previousUsername.current = savedUsername;
      }
      setUsername(savedUsername || "");
      const headers = { Authorization: `Token ${token}` };
      // نام واقعی کاربر، بدون وابسته کردن بارگذاری رزروها به درخواست حساب.
      void (async () => {
        try {
          const response = await fetch(`${API_URL}/api/auth/me/`, { headers });
          if (!response.ok) return;
          const data = await response.json();
          if (current())
            setFirstName(
              typeof data.first_name === "string" ? data.first_name.trim() : "",
            );
        } catch {
          /* نمایش نام کاربری به عنوان جایگزین */
        }
      })();
      const get = async (path: string) => {
        const response = await fetch(`${API_URL}/api/self/${path}/`, {
          headers,
        });
        if (!current()) return null;
        if (response.status === 401) {
          ++requestId.current;
          clearAccountData();
          // await clearLogin();
          router.replace("/login");
          return null;
        }
        if (!response.ok) throw new Error(path);
        return response.json();
      };
      const [profile, schedule] = await Promise.all([
        get("profile"),
        get("schedule"),
      ]);
      if (!current() || !profile || !schedule) return;
      const isConnected = profile.connected === true;
      const nextSlots = Array.isArray(schedule.slots) ? schedule.slots : [];
      setConnected(isConnected);
      setAutoReserve(schedule.is_active === true);
      setSlots(nextSlots);
      setScheduleReady(true);
      if (!isConnected) {
        clearAccountData();
        return;
      }

      // اطلاعات قبلی تا رسیدن پاسخ جدید باقی می‌مانند.
      // درخواست‌ها مستقل هستند تا برآورد کند، کیف پول و رزروها را معطل نکند.
      let estimateHasBalance = false;
      const walletTask = async () => {
        try {
          const wallet = await get("wallet");
          if (
            current() &&
            !estimateHasBalance &&
            wallet?.balance != null &&
            Number.isFinite(Number(wallet.balance))
          ) {
            setBalance(Number(wallet.balance));
          }
        } catch {
          /* آخرین موجودی معتبر حفظ می‌شود. */
        }
      };
      const reservationsTask = async () => {
        try {
          const data = await get("reservations");
          if (current() && Array.isArray(data)) {
            setReservations(data);
            setReservationsReady(true);
          }
        } catch {
          /* آخرین رزروهای معتبر حفظ می‌شوند. */
        }
      };
      const estimateTask = async () => {
        try {
          if (nextSlots.length === 0) {
            setShortfall(null);
            setEstimateRange("");
            return;
          }
          const estimate = await get("estimate");
          if (!current()) return;
          if (
            !estimate ||
            typeof estimate.is_enough !== "boolean" ||
            estimate.shortfall == null ||
            !Number.isFinite(Number(estimate.shortfall))
          ) {
            throw new Error("estimate");
          }
          if (
            estimate.balance != null &&
            Number.isFinite(Number(estimate.balance))
          ) {
            estimateHasBalance = true;
            setBalance(Number(estimate.balance));
          }
          setShortfall(
            estimate.is_enough === false && Number(estimate.shortfall) > 0
              ? Number(estimate.shortfall)
              : null,
          );
          setEstimateRange(
            estimate.from_date && estimate.to_date
              ? `از ${estimate.from_date} تا ${estimate.to_date}`
              : "",
          );
          if (__DEV__) {
            console.log("Estimate:", {
              balance: estimate.balance,
              estimated_total: estimate.estimated_total,
              shortfall: estimate.shortfall,
              is_enough: estimate.is_enough,
              from_date: estimate.from_date,
              to_date: estimate.to_date,
              reservations_count: estimate.reservations_count,
              unestimated_count: estimate.unestimated_count,
            });
          }
        } catch {
          if (current()) {
            setShortfall(null);
            setEstimateRange("");
            setEstimateError(true);
          }
        } finally {
          if (current()) setEstimatePending(false);
        }
      };
      await Promise.allSettled([
        walletTask(),
        reservationsTask(),
        estimateTask(),
      ]);
    } catch {
      if (current()) {
        setError("دریافت اطلاعات جدید ناموفق بود. دوباره تلاش کنید.");
        setShortfall(null);
        setEstimateRange("");
      }
    } finally {
      if (current()) {
        setLoading(false);
        setEstimatePending(false);
      }
    }
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      fetchHomeData();
      return () => {
        ++requestId.current;
      };
    }, [fetchHomeData]),
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const fetchUnreadCount = async () => {
        try {
          const token = await getToken();

          if (!token) return;

          const response = await fetch(
            `${API_URL}/api/self/notifications/?unread=1`,
            {
              headers: {
                Authorization: `Token ${token}`,
              },
            },
          );

          if (response.ok) {
            const data = await response.json();

            if (active) {
              setUnreadCount(data.unread_count ?? 0);
            }
          }
        } catch (error) {
          console.log("Notification count error:", error);
        }
      };

      const subscription = DeviceEventEmitter.addListener(
        "selfapp:unread",
        async (event: { username: string; count: number }) => {
          try {
            const user = await getUsername();
            if (active && user === event.username)
              setUnreadCount(Math.max(0, event.count));
          } catch {
            /* وضعیت قبلی حفظ می‌شود. */
          }
        },
      );
      fetchUnreadCount();

      return () => {
        active = false;
        subscription.remove();
      };
    }, []),
  );

  // فعال یا غیرفعال کردن رزرو خودکار

  const handleAutoReserve = async (value: boolean) => {
    if (updating || loading || !scheduleReady) {
      return;
    }

    // بررسی اتصال به حساب سلف

    if (value && !connected) {
      Alert.alert(
        "نیاز به اتصال",
        "ابتدا باید حساب سلف دانشگاه خود را متصل کنید.",
        [
          {
            text: "انصراف",
            style: "cancel",
          },
          {
            text: "اتصال به حساب سلف",
            onPress: () => router.push("/university-account"),
          },
        ],
      );

      return;
    }

    // بررسی انتخاب حداقل یک وعده

    if (value && slots.length === 0) {
      Alert.alert(
        "برنامه رزرو تکمیل نشده",
        "برای فعال کردن رزرو خودکار، ابتدا حداقل یک روز و وعده غذایی در برنامه رزرو انتخاب کنید.",
      );

      return;
    }

    setUpdating(true);

    try {
      const token = await getToken();

      if (!token) {
        router.replace("/login");
        return;
      }

      const response = await fetch(`${API_URL}/api/self/schedule/`, {
        method: "PUT",

        headers: {
          "Content-Type": "application/json",
          Authorization: `Token ${token}`,
        },

        body: JSON.stringify({
          is_active: value,
        }),
      });

      if (response.status === 401) {
        await clearLogin();
        router.replace("/login");
        return;
      }

      const data = await response.json().catch(() => null);

      if (response.ok && typeof data?.is_active === "boolean") {
        setAutoReserve(data.is_active);

        if (Array.isArray(data.slots)) {
          setSlots(data.slots);
        }

        Alert.alert(
          data.is_active ? "رزرو خودکار فعال شد" : "رزرو خودکار غیرفعال شد",

          data.is_active
            ? "تنظیمات فعال‌سازی رزرو خودکار ذخیره شد."
            : "رزرو خودکار غذا متوقف شد.",
        );
      } else {
        Alert.alert(
          "خطا",
          typeof data?.detail === "string"
            ? data.detail
            : "تغییر وضعیت رزرو خودکار ناموفق بود.",
        );
      }
    } catch {
      Alert.alert(
        "خطای ارتباط",
        "نتیجه عملیات مشخص نیست. وضعیت دوباره بررسی می‌شود.",
      );

      await fetchHomeData();
    } finally {
      setUpdating(false);
    }
  };

  // موجودی با واحد ریال، مطابق طرح صفحه اصلی.
  const formattedBalance =
    balance !== null
      ? balance.toLocaleString("fa-IR", { maximumFractionDigits: 0 })
      : "ـــــ";

  const sortedReservations = [...reservations].sort(
    (a, b) => a.date.localeCompare(b.date) || a.meal_id - b.meal_id,
  );
  const firstReservation = sortedReservations[0];

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="homeTop" cx="0%" cy="7%" rx="86%" ry="46%">
              <Stop offset="0%" stopColor="#F2FFF6" stopOpacity={1} />
              <Stop offset="24%" stopColor="#F2FFF6" stopOpacity={0.96} />
              <Stop offset="48%" stopColor="#F2FFF6" stopOpacity={0.72} />
              <Stop offset="72%" stopColor="#F2FFF6" stopOpacity={0.35} />
              <Stop offset="90%" stopColor="#F2FFF6" stopOpacity={0.08} />
              <Stop offset="100%" stopColor="#F2FFF6" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient
              id="homeBottom"
              cx="90%"
              cy="90%"
              rx="120%"
              ry="46%"
            >
              <Stop offset="0%" stopColor="#F8F2E9" stopOpacity={1} />
              <Stop offset="24%" stopColor="#F8F2E9" stopOpacity={0.96} />
              <Stop offset="48%" stopColor="#F8F2E9" stopOpacity={0.74} />
              <Stop offset="72%" stopColor="#F8F2E9" stopOpacity={0.36} />
              <Stop offset="90%" stopColor="#F8F2E9" stopOpacity={0.08} />
              <Stop offset="100%" stopColor="#F8F2E9" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#homeTop)" />
          <Rect width="100%" height="100%" fill="url(#homeBottom)" />
        </Svg>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => router.push("/(tabs)/notifications")}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`اعلان‌ها، ${unreadCount.toLocaleString("fa-IR")} خوانده‌نشده`}
          >
            <View style={{ position: "relative" }}>
              <Bell size={25} color="#343D38" strokeWidth={1.8} />
              {unreadCount > 0 && (
                <View pointerEvents="none" style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>
                    {unreadCount > 99
                      ? "+۹۹"
                      : unreadCount.toLocaleString("fa-IR")}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.greeting}>
              سلام {firstName || username || "کاربر"}
            </Text>
            {!!firstName && !!username && (
              <Text style={styles.username}>{username}</Text>
            )}
          </View>
        </View>

        {!!error && (
          <View style={styles.errorBox}>
            <TouchableOpacity
              onPress={fetchHomeData}
              accessibilityRole="button"
              accessibilityLabel="تلاش مجدد"
            >
              <RefreshCw size={22} color="#A65F63" />
            </TouchableOpacity>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {connected === null ? (
          <View style={styles.pendingCard}>
            {loading ? (
              <ActivityIndicator color="#12B886" />
            ) : (
              <Text style={styles.noDataText}>وضعیت اتصال در دسترس نیست.</Text>
            )}
            {loading && (
              <Text style={styles.noDataText}>در حال دریافت اطلاعات...</Text>
            )}
          </View>
        ) : connected === false ? (
          <View style={styles.connectionCard}>
            <Text style={styles.connectionTitle}>حساب سلف متصل نیست</Text>
            <Text style={styles.connectionDescription}>
              بدون اتصال، رزرو خودکار انجام نمی‌شود.
            </Text>
            <TouchableOpacity
              style={styles.connectionButton}
              onPress={() => router.push("/university-account")}
              accessibilityRole="button"
              activeOpacity={0.8}
            >
              <Text style={styles.connectionButtonText}>اتصال به حساب سلف</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.reservationCard}
            onPress={() => router.push("/(tabs)/reservations")}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="مشاهده رزروها"
          >
            {firstReservation ? (
              <>
                <View style={styles.reservationTop}>
                  <Text style={styles.reservationDate}>
                    {firstReservation.day_title} - {firstReservation.meal_name}
                  </Text>
                  <Text style={styles.reservationTitle}>رزرو بعدی</Text>
                </View>
                <Text style={styles.foodName}>
                  {firstReservation.food_name}
                </Text>
                <View style={styles.reservationBottom}>
                  <ChevronLeft size={20} color="#064832" />
                  <Text style={styles.reservationDetails}>
                    {firstReservation.self_name}
                  </Text>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.reservationTitle}>
                  {loading && !reservationsReady
                    ? "در حال دریافت رزروها..."
                    : reservationsReady
                      ? "هنوز رزروی ندارید"
                      : "اطلاعات رزرو در دسترس نیست"}
                </Text>
                <View style={styles.reservationDivider} />
                <Text style={styles.noReservation}>
                  {reservationsReady
                    ? "رزروهای ثبت‌شده پس از دریافت از سامانه سلف اینجا نمایش داده می‌شوند."
                    : loading
                      ? "لطفاً کمی صبر کنید."
                      : "برای بررسی دوباره، صفحه رزروها را باز کنید."}
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}

        <View style={styles.walletCard}>
          <CreditCard size={26} color="#827553" strokeWidth={1.8} />
          <View style={styles.walletDetails}>
            <Text style={styles.walletTitle}>اعتبار کیف پول</Text>
            <View style={styles.balanceRow}>
              <Text style={styles.currency}>ریال</Text>
              <Text style={styles.balance}>{formattedBalance}</Text>
            </View>
            {(connected !== true || balance === null || loading) && (
              <Text style={styles.walletDescription}>
                {connected === false
                  ? "برای دیدن اعتبار، حساب سلف را متصل کنید."
                  : loading
                    ? "در حال به‌روزرسانی..."
                    : "موجودی در دسترس نیست."}
              </Text>
            )}
          </View>
        </View>

        {connected === true && shortfall !== null && (
          <View style={styles.shortfallCard}>
            <View style={styles.shortfallHeading}>
              <Text style={styles.shortfallTitle}>کمبود موجودی</Text>
              <TriangleAlert size={23} color="#A65F63" />
            </View>
            <Text style={styles.shortfallDescription}>
              موجودی شما برای رزروهای برنامه‌ریزی‌شده کافی نیست.
            </Text>
            {estimateRange !== "" && (
              <Text style={styles.shortfallDescription}>
                بازه برآورد: {estimateRange}
              </Text>
            )}
            {estimatePending && (
              <Text style={styles.shortfallDescription}>
                در حال به‌روزرسانی برآورد...
              </Text>
            )}
            <View style={styles.shortfallRow}>
              <Text style={styles.shortfallAmount}>
                {shortfall.toLocaleString("fa-IR", {
                  maximumFractionDigits: 0,
                })}{" "}
                ریال
              </Text>
              <Text style={styles.shortfallDescription}>کسری موجودی:</Text>
            </View>
          </View>
        )}
        {connected === true && estimateError && (
          <Text style={styles.note}>برآورد هزینه فعلاً در دسترس نیست.</Text>
        )}

        <View style={styles.autoCard}>
          {updating ? (
            <ActivityIndicator color="#12B886" />
          ) : (
            <Switch
              value={autoReserve && connected === true}
              onValueChange={handleAutoReserve}
              disabled={loading || updating || !scheduleReady}
              accessibilityLabel="رزرو خودکار"
              trackColor={{ false: "#DDE3DE", true: "#12B886" }}
              thumbColor="#FFFFFF"
            />
          )}
          <Text style={styles.autoTitle}>رزرو خودکار</Text>
        </View>

        <View style={styles.weekCard}>
          <Text style={styles.weekTitle}>این هفته</Text>
          <View style={styles.daysRow}>
            {DAYS.map((day, index) => {
              const selected =
                scheduleReady &&
                slots.some((slot) => slot.day_of_week === index);
              return (
                <View
                  key={day}
                  style={styles.dayItem}
                  accessible
                  accessibilityLabel={`${day}، ${!scheduleReady ? "نامشخص" : selected ? "وعده برنامه‌ریزی شده" : "بدون برنامه"}`}
                >
                  <Text style={styles.dayName}>{day}</Text>
                  <View
                    style={[styles.dayCircle, selected && styles.selectedDay]}
                  />
                </View>
              );
            })}
          </View>
          <Text style={styles.weekDescription}>
            {!scheduleReady
              ? "اطلاعات برنامه در دسترس نیست."
              : slots.length > 0
                ? `${slots.length.toLocaleString("fa-IR")} وعده در برنامه هفتگی انتخاب شده است.`
                : "هنوز وعده‌ای در برنامه رزرو انتخاب نشده است."}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const regular = "Vazirmatn_400Regular";
const medium = "Vazirmatn_500Medium";
const semi = "Vazirmatn_600SemiBold";
const bold = "Vazirmatn_700Bold";

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF", overflow: "hidden" },
  content: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 26,
    paddingBottom: 26,
    gap: 20,
  },
  header: {
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    minHeight: 76,
    marginBottom: 18,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: { flex: 1, gap: 4, paddingRight: 4 },
  greeting: {
    fontFamily: bold,
    fontSize: 18,
    color: "#343D38",
    textAlign: "right",
  },
  username: {
    fontFamily: regular,
    fontSize: 12,
    color: "#858D87",
    textAlign: "right",
    writingDirection: "ltr",
  },
  notificationBadge: {
    position: "absolute",
    top: -6,
    right: -9,
    minWidth: 18,
    paddingHorizontal: 3,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#B42332",
    borderWidth: 1,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  notificationBadgeText: {
    fontFamily: semi,
    fontSize: 10,
    color: "#FFFFFF",
    lineHeight: 14,
  },
  pendingCard: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E8EBE6",
    borderWidth: 1,
    borderRadius: 16,
    minHeight: 104,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    padding: 16,
  },
  noDataText: {
    fontFamily: regular,
    fontSize: 12,
    color: "#626B65",
    textAlign: "center",
  },
  connectionCard: {
    borderRadius: 16,
    backgroundColor: "#FCEBED",
    padding: 16,
    minHeight: 132,
    justifyContent: "space-between",
    gap: 10,
  },
  connectionTitle: {
    fontFamily: bold,
    fontSize: 16,
    color: "#A65F63",
    textAlign: "right",
  },
  connectionDescription: {
    fontFamily: regular,
    fontSize: 12,
    color: "#626B65",
    lineHeight: 20,
    textAlign: "right",
  },
  connectionButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#087F5B",
    borderRadius: 20,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  connectionButtonText: { fontFamily: semi, fontSize: 12, color: "#087F5B" },
  reservationCard: {
    backgroundColor: "#12B886",
    borderRadius: 16,
    minHeight: 104,
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 8,
    justifyContent: "center",
  },
  reservationTop: {
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 10,
    flexWrap: "wrap",
  },
  reservationTitle: {
    fontFamily: bold,
    fontSize: 15,
    color: "#06382A",
    textAlign: "right",
  },
  reservationDate: {
    fontFamily: medium,
    fontSize: 12,
    color: "#064832",
    textAlign: "right",
  },
  foodName: {
    fontFamily: bold,
    fontSize: 16,
    color: "#06382A",
    textAlign: "right",
  },
  reservationDetails: {
    flex: 1,
    fontFamily: semi,
    fontSize: 14,
    color: "#064832",
    textAlign: "right",
  },
  reservationBottom: {
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reservationDivider: {
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderColor: "#087F5B",
    width: "56%",
    alignSelf: "flex-end",
  },
  noReservation: {
    fontFamily: regular,
    fontSize: 12,
    lineHeight: 20,
    textAlign: "right",
    color: "#064832",
  },
  walletCard: {
    backgroundColor: "#FAF1D8",
    borderRadius: 16,
    minHeight: 86,
    padding: 16,
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    gap: 16,
  },
  walletDetails: { flex: 1, gap: 5 },
  walletTitle: {
    fontFamily: semi,
    fontSize: 14,
    color: "#51482E",
    textAlign: "right",
  },
  balanceRow: {
    flexDirection: "row",
    direction: "ltr",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 10,
  },
  balance: {
    fontFamily: bold,
    fontSize: 20,
    color: "#51482E",
    textAlign: "right",
  },
  currency: { fontFamily: regular, fontSize: 14, color: "#51482E" },
  walletDescription: {
    fontFamily: regular,
    fontSize: 11,
    lineHeight: 18,
    color: "#827553",
    textAlign: "right",
  },
  shortfallCard: {
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EBE6",
    padding: 16,
    gap: 6,
  },
  shortfallHeading: {
    flexDirection: "row",
    direction: "ltr",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 10,
  },
  shortfallTitle: {
    fontFamily: semi,
    fontSize: 14,
    color: "#A65F63",
    textAlign: "right",
  },
  shortfallDescription: {
    fontFamily: regular,
    fontSize: 12,
    color: "#626B65",
    lineHeight: 20,
    textAlign: "right",
  },
  shortfallRow: {
    flexDirection: "row",
    direction: "ltr",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 8,
  },
  shortfallAmount: { fontFamily: bold, fontSize: 14, color: "#A65F63" },
  note: {
    fontFamily: regular,
    fontSize: 12,
    color: "#626B65",
    textAlign: "right",
  },
  autoCard: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E8EBE6",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    justifyContent: "space-between",
  },
  autoTitle: {
    fontFamily: semi,
    fontSize: 14,
    color: "#343D38",
    textAlign: "right",
  },
  weekCard: { paddingTop: 16, paddingHorizontal: 4, gap: 14 },
  weekTitle: {
    fontFamily: bold,
    fontSize: 16,
    color: "#343D38",
    textAlign: "right",
  },
  daysRow: {
    flexDirection: "row-reverse",
    direction: "ltr",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dayItem: { flex: 1, alignItems: "center", gap: 10 },
  dayName: {
    fontFamily: medium,
    fontSize: 9,
    color: "#626B65",
    textAlign: "center",
  },
  dayCircle: {
    width: 29,
    height: 29,
    borderRadius: 15,
    backgroundColor: "#DDE3DE",
  },
  selectedDay: { backgroundColor: "#12B886" },
  weekDescription: {
    fontFamily: regular,
    fontSize: 11,
    color: "#626B65",
    textAlign: "right",
    lineHeight: 19,
  },
  errorBox: {
    borderRadius: 12,
    backgroundColor: "#F8EEEE",
    padding: 12,
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    gap: 10,
  },
  errorText: {
    flex: 1,
    fontFamily: regular,
    color: "#A65F63",
    fontSize: 12,
    textAlign: "right",
  },
});
