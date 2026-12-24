import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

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
        setSlots([]);
        setScheduleReady(false);
        setAutoReserve(false);
        previousUsername.current = savedUsername;
      }
      setUsername(savedUsername || "");
      const headers = { Authorization: `Token ${token}` };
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

      fetchUnreadCount();

      return () => {
        active = false;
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

  // تبدیل موجودی ریال به تومان

  const formattedBalance =
    balance !== null
      ? (balance / 10).toLocaleString("fa-IR", { maximumFractionDigits: 1 })
      : "نامشخص";

  // مرتب‌سازی رزروهای ثبت‌شده

  const sortedReservations = [...reservations].sort(
    (a, b) => a.date.localeCompare(b.date) || a.meal_id - b.meal_id,
  );

  const firstReservation = sortedReservations[0];

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* اطلاعات کاربر */}

        <View style={styles.header}>
          <View style={styles.headerActions}>
            {/* آیکون اعلان‌ها */}

            <TouchableOpacity
              style={styles.headerIconButton}
              onPress={() => router.push("/(tabs)/notifications")}
              activeOpacity={0.7}
              accessibilityLabel={`اعلان‌ها، ${unreadCount.toLocaleString("fa-IR")} خوانده‌نشده`}
            >
              <View style={{ position: "relative" }}>
                <Ionicons
                  name="notifications-outline"
                  size={24}
                  color="#438A70"
                />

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

            {/* آیکون پروفایل */}

            <View style={styles.avatar}>
              <Ionicons name="person-outline" size={28} color="#438A70" />
            </View>
          </View>

          <View style={styles.headerText}>
            <Text style={styles.greeting}>
              سلام، {username || "کاربر"} عزیز
            </Text>

            <Text style={styles.welcome}>به سلف اپ خوش آمدی</Text>
          </View>
        </View>

        {/* نمایش وضعیت بارگذاری */}

        {loading && !scheduleReady && (
          <ActivityIndicator
            size="small"
            color="#438A70"
            style={{ marginBottom: 15 }}
          />
        )}

        {/* نمایش خطا */}

        {error !== "" && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>

            <TouchableOpacity onPress={fetchHomeData}>
              <Ionicons name="refresh-outline" size={24} color="#A65F63" />
            </TouchableOpacity>
          </View>
        )}

        {/* کارت رزرو غذا */}

        <View style={styles.reservationCard}>
          <View style={styles.cardHeading}>
            <Text style={styles.reservationTitle}>نزدیک‌ترین رزرو</Text>

            <Ionicons name="restaurant-outline" size={24} color="#438A70" />
          </View>

          {firstReservation ? (
            <>
              <Text style={styles.foodName}>{firstReservation.food_name}</Text>

              <Text style={styles.reservationDetails}>
                {firstReservation.day_title} - {firstReservation.date}
              </Text>

              <Text style={styles.reservationDetails}>
                {firstReservation.meal_name} - {firstReservation.self_name}
              </Text>
            </>
          ) : (
            <Text style={styles.noReservation}>
              {loading && !reservationsReady
                ? "در حال دریافت اطلاعات..."
                : connected === false
                  ? "برای مشاهده رزروها به سلف متصل شوید."
                  : reservationsReady
                    ? "در حال حاضر رزروی ثبت نشده است."
                    : "اطلاعات رزرو در دسترس نیست."}
            </Text>
          )}

          <TouchableOpacity
            style={styles.reservationLink}
            onPress={() => router.push("/(tabs)/reservations")}
          >
            <Text style={styles.reservationLinkText}>مشاهده رزروها</Text>

            <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* کارت هشدار عدم اتصال */}

        {connected === false && (
          <View style={styles.connectionCard}>
            <View style={styles.cardHeading}>
              <Text style={styles.connectionTitle}>حساب سلف متصل نیست</Text>

              <Ionicons name="alert-circle-outline" size={27} color="#A65F63" />
            </View>

            <Text style={styles.connectionDescription}>
              برای استفاده از امکانات اپلیکیشن، حساب سلف دانشگاه خود را متصل
              کنید.
            </Text>

            <TouchableOpacity
              style={styles.connectionButton}
              onPress={() => router.push("/university-account")}
            >
              <Text style={styles.connectionButtonText}>اتصال به حساب سلف</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* کارت موجودی کیف پول */}

        <View style={styles.walletCard}>
          <View style={styles.cardHeading}>
            <Text style={styles.walletTitle}>موجودی کیف پول</Text>

            <Ionicons name="wallet-outline" size={24} color="#827553" />
          </View>

          <Text style={styles.balance}>
            {balance !== null ? `${formattedBalance} تومان` : "نامشخص"}
          </Text>

          <Text style={styles.walletDescription}>
            {connected === false
              ? "ابتدا حساب سلف را متصل کنید."
              : balance !== null
                ? loading
                  ? "آخرین موجودی؛ در حال به‌روزرسانی"
                  : "اعتبار حساب سلف دانشگاه"
                : "موجودی در دسترس نیست."}
          </Text>
        </View>

        {/* هشدار کمبود موجودی */}

        {connected === true && shortfall !== null && (
          <View style={styles.shortfallCard}>
            <View style={styles.cardHeading}>
              <Text style={styles.shortfallTitle}>کمبود موجودی</Text>
              <Ionicons name="warning-outline" size={27} color="#A65F63" />
            </View>
            <Text style={styles.shortfallDescription}>
              موجودی شما برای رزرو غذاهای برنامه‌ریزی‌شده کافی نیست.
            </Text>
            {estimateRange !== "" && (
              <Text style={styles.shortfallDescription}>
                بازه برآورد: {estimateRange}
              </Text>
            )}
            {estimatePending && (
              <Text style={styles.shortfallDescription}>
                برآورد قبلی؛ در حال به‌روزرسانی...
              </Text>
            )}
            <View style={styles.shortfallRow}>
              <Text style={styles.shortfallAmount}>
                {(shortfall / 10).toLocaleString("fa-IR", {
                  maximumFractionDigits: 1,
                })}{" "}
                تومان
              </Text>
              <Text style={styles.shortfallDescription}>مبلغ کسری موجودی:</Text>
            </View>
          </View>
        )}

        {connected === true && estimateError && (
          <Text style={styles.weekDescription}>
            برآورد هزینه فعلاً در دسترس نیست.
          </Text>
        )}

        {/* کارت رزرو خودکار */}

        <View style={styles.autoCard}>
          <View style={styles.autoRow}>
            {updating ? (
              <ActivityIndicator color="#438A70" />
            ) : (
              <Switch
                value={autoReserve && connected === true}
                onValueChange={handleAutoReserve}
                disabled={loading || updating || !scheduleReady}
                trackColor={{
                  false: "#DDE3DE",
                  true: "#438A70",
                }}
                thumbColor="#FFFFFF"
              />
            )}

            <View style={styles.autoTextBox}>
              <Text style={styles.autoTitle}>رزرو خودکار</Text>

              <Text style={styles.autoStatus}>
                {!scheduleReady || connected === null
                  ? "وضعیت نامشخص"
                  : autoReserve && connected
                    ? "فعال است"
                    : "غیرفعال است"}
              </Text>
            </View>

            <Ionicons name="time-outline" size={26} color="#438A70" />
          </View>

          <Text style={styles.autoDescription}>
            رزرو غذا بر اساس برنامه و ترجیحات غذایی شما
          </Text>
        </View>

        {/* برنامه هفتگی */}

        <View style={styles.weekCard}>
          <View style={styles.cardHeading}>
            <Text style={styles.weekTitle}>برنامه هفتگی رزرو</Text>

            <Ionicons name="calendar-outline" size={24} color="#438A70" />
          </View>

          <View style={styles.daysRow}>
            {DAYS.map((day, index) => {
              const selected = slots.some((slot) => slot.day_of_week === index);

              return (
                <View key={day} style={styles.dayItem}>
                  <View
                    style={[styles.dayCircle, selected && styles.selectedDay]}
                  >
                    <Text
                      style={[
                        styles.dayLetter,
                        selected && styles.selectedDayText,
                      ]}
                    >
                      {day.charAt(0)}
                    </Text>
                  </View>

                  <Text style={styles.dayName}>{day}</Text>
                </View>
              );
            })}
          </View>

          <Text style={styles.weekDescription}>
            {!scheduleReady
              ? "اطلاعات برنامه در دسترس نیست."
              : slots.length > 0
                ? `${slots.length.toLocaleString("fa-IR")} وعده در برنامه انتخاب شده است.`
                : "هنوز وعده‌ای در برنامه رزرو انتخاب نشده است."}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// استایل‌های صفحه خانه

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F8F5",
  },

  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 30,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 26,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  headerIconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EBE6",
    alignItems: "center",
    justifyContent: "center",
  },

  notificationBadge: {
    position: "absolute",
    top: -6,
    right: -7,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: "#A65F63",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
    borderWidth: 1,
    borderColor: "#FFFFFF",
  },

  notificationBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontFamily: "Vazirmatn_600SemiBold",
  },

  headerText: {
    flex: 1,
  },

  greeting: {
    fontFamily: "Vazirmatn_700Bold",
    fontSize: 20,
    fontWeight: "700",
    color: "#343D38",
    textAlign: "right",
  },

  welcome: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 14,
    color: "#858D87",
    textAlign: "right",
    marginTop: 5,
  },

  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#E7F0EA",
    alignItems: "center",
    justifyContent: "center",
  },

  cardHeading: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 12,
  },

  reservationCard: {
    backgroundColor: "#E7F0EA",
    borderColor: "#DCE8DF",
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    minHeight: 175,
    marginBottom: 16,
  },

  reservationTitle: {
    fontFamily: "Vazirmatn_700Bold",
    color: "#343D38",
    fontSize: 16,
    fontWeight: "700",
  },

  foodName: {
    fontFamily: "Vazirmatn_700Bold",
    color: "#343D38",
    fontSize: 20,
    fontWeight: "800",
    textAlign: "right",
    marginTop: 18,
  },

  reservationDetails: {
    fontFamily: "Vazirmatn_400Regular",
    color: "#626B65",
    fontSize: 13,
    textAlign: "right",
    marginTop: 8,
  },

  noReservation: {
    fontFamily: "Vazirmatn_400Regular",
    color: "#626B65",
    fontSize: 14,
    textAlign: "right",
    lineHeight: 26,
    marginTop: 20,
  },

  reservationLink: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "stretch",
    gap: 5,
    marginTop: 18,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#438A70",
  },

  reservationLinkText: {
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },

  connectionCard: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E8EBE6",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 18,
  },

  connectionTitle: {
    fontFamily: "Vazirmatn_700Bold",
    color: "#A65F63",
    fontSize: 17,
    fontWeight: "700",
  },

  connectionDescription: {
    fontFamily: "Vazirmatn_400Regular",
    color: "#626B65",
    fontSize: 14,
    lineHeight: 25,
    textAlign: "right",
    marginTop: 12,
  },

  connectionButton: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 16,
  },

  connectionButtonText: {
    fontFamily: "Vazirmatn_700Bold",
    color: "#A65F63",
    fontSize: 15,
    fontWeight: "700",
  },

  walletCard: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E8EBE6",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },

  walletTitle: {
    fontFamily: "Vazirmatn_700Bold",
    fontSize: 17,
    fontWeight: "700",
    color: "#827553",
  },

  balance: {
    fontFamily: "Vazirmatn_700Bold",
    fontSize: 26,
    fontWeight: "800",
    color: "#343D38",
    textAlign: "right",
    marginTop: 16,
  },

  walletDescription: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 13,
    color: "#827553",
    textAlign: "right",
    marginTop: 7,
  },

  shortfallCard: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E8EBE6",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 18,
  },

  shortfallTitle: {
    fontFamily: "Vazirmatn_700Bold",
    color: "#A65F63",
    fontSize: 17,
    fontWeight: "700",
  },

  shortfallDescription: {
    fontFamily: "Vazirmatn_400Regular",
    color: "#626B65",
    fontSize: 13,
    lineHeight: 24,
    textAlign: "right",
    marginTop: 8,
  },

  shortfallRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    borderTopWidth: 1,
    borderTopColor: "#E8DCDC",
    marginTop: 12,
    paddingTop: 8,
  },

  shortfallAmount: {
    fontFamily: "Vazirmatn_700Bold",
    color: "#A65F63",
    fontSize: 17,
    fontWeight: "700",
  },

  autoCard: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E8EBE6",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },

  autoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  autoTextBox: {
    flex: 1,
  },

  autoTitle: {
    fontFamily: "Vazirmatn_700Bold",
    fontSize: 18,
    fontWeight: "700",
    color: "#343D38",
    textAlign: "right",
  },

  autoStatus: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 13,
    color: "#858D87",
    textAlign: "right",
    marginTop: 5,
  },

  autoDescription: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 13,
    color: "#858D87",
    textAlign: "right",
    marginTop: 16,
    lineHeight: 23,
  },

  weekCard: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E8EBE6",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },

  weekTitle: {
    fontFamily: "Vazirmatn_700Bold",
    fontSize: 17,
    fontWeight: "700",
    color: "#343D38",
  },

  daysRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    marginTop: 24,
  },

  dayItem: {
    flex: 1,
    alignItems: "center",
  },

  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#EEF2EE",
    alignItems: "center",
    justifyContent: "center",
  },

  selectedDay: {
    backgroundColor: "#438A70",
  },

  dayLetter: {
    fontFamily: "Vazirmatn_700Bold",
    fontSize: 14,
    fontWeight: "700",
    color: "#858D87",
  },

  selectedDayText: {
    color: "#ffffff",
  },

  dayName: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 9,
    color: "#858D87",
    marginTop: 8,
  },

  weekDescription: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 13,
    color: "#858D87",
    textAlign: "right",
    marginTop: 20,
    lineHeight: 22,
  },

  errorBox: {
    backgroundColor: "#F8EEEE",
    borderColor: "#F0DDDE",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  errorText: {
    fontFamily: "Vazirmatn_400Regular",
    flex: 1,
    fontSize: 14,
    color: "#A65F63",
    textAlign: "right",
  },
});
