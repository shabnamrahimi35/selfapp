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
          await clearLogin();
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
          <View style={styles.headerText}>
            <Text style={styles.greeting}>
              سلام، {username || "کاربر"} عزیز
            </Text>

            <Text style={styles.welcome}>به سلف اپ خوش آمدی</Text>
          </View>

          <View style={styles.avatar}>
            <Ionicons name="person-outline" size={32} color="#07966c" />
          </View>
        </View>

        {/* نمایش وضعیت بارگذاری */}

        {loading && !scheduleReady && (
          <ActivityIndicator
            size="small"
            color="#07966c"
            style={{ marginBottom: 15 }}
          />
        )}

        {/* نمایش خطا */}

        {error !== "" && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>

            <TouchableOpacity onPress={fetchHomeData}>
              <Ionicons name="refresh-outline" size={24} color="#ad1818" />
            </TouchableOpacity>
          </View>
        )}

        {/* کارت رزرو غذا */}

        <View style={styles.reservationCard}>
          <View style={styles.cardHeading}>
            <Text style={styles.reservationTitle}>رزرو غذا</Text>

            <Ionicons name="restaurant-outline" size={27} color="#ffffff" />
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

            <Ionicons name="chevron-back" size={18} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* کارت هشدار عدم اتصال */}

        {connected === false && (
          <View style={styles.connectionCard}>
            <View style={styles.cardHeading}>
              <Text style={styles.connectionTitle}>حساب سلف متصل نیست</Text>

              <Ionicons name="alert-circle-outline" size={27} color="#ad1818" />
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

            <Ionicons name="wallet-outline" size={30} color="#745600" />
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
              <Ionicons name="warning-outline" size={27} color="#ad1818" />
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
              <ActivityIndicator color="#07966c" />
            ) : (
              <Switch
                value={autoReserve && connected === true}
                onValueChange={handleAutoReserve}
                disabled={loading || updating || !scheduleReady}
                trackColor={{
                  false: "#d1d5db",
                  true: "#07966c",
                }}
                thumbColor="#ffffff"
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

            <Ionicons name="time-outline" size={29} color="#111111" />
          </View>

          <Text style={styles.autoDescription}>
            رزرو غذا بر اساس برنامه و ترجیحات غذایی شما
          </Text>
        </View>

        {/* برنامه هفتگی */}

        <View style={styles.weekCard}>
          <View style={styles.cardHeading}>
            <Text style={styles.weekTitle}>برنامه هفتگی رزرو</Text>

            <Ionicons name="calendar-outline" size={25} color="#111111" />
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
    backgroundColor: "#faf7ed",
  },

  content: {
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 30,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 26,
  },

  headerText: {
    flex: 1,
  },

  greeting: {
    fontSize: 21,
    fontWeight: "800",
    color: "#172126",
    textAlign: "right",
  },

  welcome: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "right",
    marginTop: 5,
  },

  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#dcfce7",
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
    backgroundColor: "#07966c",
    borderRadius: 20,
    padding: 22,
    minHeight: 175,
    marginBottom: 18,
    elevation: 3,
  },

  reservationTitle: {
    color: "#ffffff",
    fontSize: 19,
    fontWeight: "700",
  },

  foodName: {
    color: "#ffffff",
    fontSize: 23,
    fontWeight: "800",
    textAlign: "right",
    marginTop: 18,
  },

  reservationDetails: {
    color: "#ffffff",
    fontSize: 14,
    textAlign: "right",
    marginTop: 8,
  },

  noReservation: {
    color: "#ffffff",
    fontSize: 16,
    textAlign: "right",
    lineHeight: 26,
    marginTop: 20,
  },

  reservationLink: {
    flexDirection: "row-reverse",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    marginTop: 20,
  },

  reservationLinkText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "600",
  },

  connectionCard: {
    backgroundColor: "#fce7e7",
    borderRadius: 18,
    padding: 20,
    marginBottom: 18,
  },

  connectionTitle: {
    color: "#ad1818",
    fontSize: 17,
    fontWeight: "700",
  },

  connectionDescription: {
    color: "#7f1d1d",
    fontSize: 14,
    lineHeight: 25,
    textAlign: "right",
    marginTop: 12,
  },

  connectionButton: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 16,
  },

  connectionButtonText: {
    color: "#ad1818",
    fontSize: 15,
    fontWeight: "700",
  },

  walletCard: {
    backgroundColor: "#f3e5b3",
    borderRadius: 18,
    padding: 20,
    marginBottom: 18,
    elevation: 2,
  },

  walletTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#745600",
  },

  balance: {
    fontSize: 26,
    fontWeight: "800",
    color: "#172126",
    textAlign: "right",
    marginTop: 16,
  },

  walletDescription: {
    fontSize: 13,
    color: "#745600",
    textAlign: "right",
    marginTop: 7,
  },

  shortfallCard: {
    backgroundColor: "#fce7e7",
    borderRadius: 18,
    padding: 20,
    marginBottom: 18,
  },
  shortfallTitle: {
    color: "#ad1818",
    fontSize: 17,
    fontWeight: "700",
  },
  shortfallDescription: {
    color: "#7f1d1d",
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
    borderTopColor: "#eacaca",
    marginTop: 12,
    paddingTop: 8,
  },
  shortfallAmount: {
    color: "#ad1818",
    fontSize: 17,
    fontWeight: "700",
  },

  autoCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 20,
    marginBottom: 18,
    elevation: 2,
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
    fontSize: 18,
    fontWeight: "700",
    color: "#172126",
    textAlign: "right",
  },

  autoStatus: {
    fontSize: 13,
    color: "#6b7280",
    textAlign: "right",
    marginTop: 5,
  },

  autoDescription: {
    fontSize: 13,
    color: "#6b7280",
    textAlign: "right",
    marginTop: 16,
    lineHeight: 23,
  },

  weekCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 18,
    elevation: 2,
  },

  weekTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#172126",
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
    backgroundColor: "#f0f0f0",
    alignItems: "center",
    justifyContent: "center",
  },

  selectedDay: {
    backgroundColor: "#07966c",
  },

  dayLetter: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6b7280",
  },

  selectedDayText: {
    color: "#ffffff",
  },

  dayName: {
    fontSize: 9,
    color: "#6b7280",
    marginTop: 8,
  },

  weekDescription: {
    fontSize: 13,
    color: "#6b7280",
    textAlign: "right",
    marginTop: 20,
    lineHeight: 22,
  },

  errorBox: {
    backgroundColor: "#fce7e7",
    borderRadius: 12,
    padding: 14,
    marginBottom: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  errorText: {
    flex: 1,
    fontSize: 14,
    color: "#ad1818",
    textAlign: "right",
  },
});
