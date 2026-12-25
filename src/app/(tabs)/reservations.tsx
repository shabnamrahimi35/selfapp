import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Link2,
  TriangleAlert,
} from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { clearLogin, getToken } from "../../auth";
import { API_URL } from "../../config";

type Reservation = {
  date: string;
  day_title: string;
  meal_id: number;
  meal_name: string;
  food_name: string;
  self_name: string;
  reserve_id: number;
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

const MEALS = [
  { id: 1, name: "صبحانه" },
  { id: 2, name: "ناهار" },
  { id: 3, name: "شام" },
  { id: 0, name: "همه" },
];

const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

function formatWeekRange(dates: string[]) {
  if (dates.length === 0) return "";
  const [sy, sm, sd] = dates[0].split("/").map(Number);
  const [ey, em, ed] = dates[dates.length - 1].split("/").map(Number);

  const fa = (value: number) =>
    value.toLocaleString("fa-IR", { useGrouping: false });

  if (sy === ey && sm === em) {
    return `${fa(sd)} تا ${fa(ed)} ${JALALI_MONTHS[em - 1]}`;
  }
  if (sy === ey) {
    return `${fa(sd)} ${JALALI_MONTHS[sm - 1]} تا ${fa(ed)} ${JALALI_MONTHS[em - 1]}`;
  }
  return `${fa(sd)} ${JALALI_MONTHS[sm - 1]} ${fa(sy)} تا ${fa(ed)} ${JALALI_MONTHS[em - 1]} ${fa(ey)}`;
}

// یکسان‌سازی فرمت تاریخ دریافتی از بک‌اند
function normalizeDate(date: string) {
  return date
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/-/g, "/")
    .split("/")
    .map((part, index) => (index === 0 ? part : part.padStart(2, "0")))
    .join("/");
}

// محاسبه تاریخ‌های شمسی هفته جاری یا هفته بعد
function getWeekDates(week: number) {
  const todayParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());

  const getPart = (type: string) =>
    Number(todayParts.find((p) => p.type === type)?.value);

  const today = new Date(
    Date.UTC(getPart("year"), getPart("month") - 1, getPart("day"), 12),
  );

  // شروع هفته از شنبه
  const offset = (today.getUTCDay() + 1) % 7;

  const start = new Date(today);

  start.setUTCDate(today.getUTCDate() - offset + week * 7);

  const formatter = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
    timeZone: "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);

    date.setUTCDate(start.getUTCDate() + index);

    const parts = formatter.formatToParts(date);

    const year = parts.find((p) => p.type === "year")?.value;

    const month = parts.find((p) => p.type === "month")?.value;

    const day = parts.find((p) => p.type === "day")?.value;

    return normalizeDate(`${year}/${month}/${day}`);
  });
}

export default function ReservationsScreen() {
  const router = useRouter();

  const [mode, setMode] = useState<"current" | "history">("current");
  const [week, setWeek] = useState(0);
  const [selectedMeal, setSelectedMeal] = useState(0);

  const [reservations, setReservations] = useState<Reservation[]>([]);

  const [connected, setConnected] = useState<boolean | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const hasLoaded = useRef(false);
  const inFlight = useRef(false);
  const lastToken = useRef<string | null>(null);
  const [hasSnapshot, setHasSnapshot] = useState(false);

  // دریافت رزروهای واقعی از بک‌اند
  const fetchReservations = useCallback(
    async (refresh = false) => {
      if (inFlight.current) return;
      inFlight.current = true;
      if (refresh) {
        setRefreshing(true);
      } else if (!hasLoaded.current) {
        setLoading(true);
      }

      setError("");

      try {
        const token = await getToken();

        if (lastToken.current !== token) {
          lastToken.current = token;
          hasLoaded.current = false;
          setHasSnapshot(false);
          setReservations([]);
          setConnected(null);
          setLoading(true);
        }

        if (!token) {
          router.replace("/login");
          return;
        }

        const headers = {
          Authorization: `Token ${token}`,
        };

        // بررسی اتصال به حساب سلف
        const profileResponse = await fetch(`${API_URL}/api/self/profile/`, {
          headers,
        });

        if (profileResponse.status === 401) {
          hasLoaded.current = false;
          setHasSnapshot(false);
          setReservations([]);
          setConnected(null);
          await clearLogin();
          router.replace("/login");
          return;
        }

        if (!profileResponse.ok) {
          throw new Error("بررسی اتصال به حساب سلف ناموفق بود.");
        }

        const profile = await profileResponse.json();

        if (!profile.connected) {
          setConnected(false);
          setReservations([]);
          hasLoaded.current = true;
          setHasSnapshot(true);
          return;
        }

        // دریافت فهرست رزروها
        const response = await fetch(`${API_URL}/api/self/reservations/`, {
          headers,
        });

        if (response.status === 401) {
          hasLoaded.current = false;
          setHasSnapshot(false);
          setReservations([]);
          setConnected(null);
          await clearLogin();
          router.replace("/login");
          return;
        }

        const data = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(data?.detail || "دریافت رزروها ناموفق بود.");
        }

        if (!Array.isArray(data)) {
          throw new Error("اطلاعات رزروها نامعتبر است.");
        }

        setConnected(true);
        setReservations(data);
        hasLoaded.current = true;
        setHasSnapshot(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : "ارتباط با سرور برقرار نشد.");
      } finally {
        inFlight.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router],
  );

  // به‌روزرسانی اطلاعات هنگام ورود به صفحه
  useFocusEffect(
    useCallback(() => {
      if (mode === "current") fetchReservations();
    }, [fetchReservations, mode]),
  );

  const weekDates = getWeekDates(week);

  // فیلتر و دسته‌بندی براساس تاریخ و وعده
  const groupedReservations = weekDates
    .map((date, index) => ({
      date,
      day: DAYS[index],

      items: reservations
        .filter(
          (item) =>
            normalizeDate(item.date) === date &&
            (selectedMeal === 0 || item.meal_id === selectedMeal),
        )
        .sort((a, b) => a.meal_id - b.meal_id),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient
              id="reservationTop"
              cx="0%"
              cy="7%"
              rx="78%"
              ry="42%"
            >
              <Stop offset="0%" stopColor="#F2FFF6" stopOpacity={1} />
              <Stop offset="50%" stopColor="#F2FFF6" stopOpacity={1} />
              <Stop offset="75%" stopColor="#F2FFF6" stopOpacity={0.65} />
              <Stop offset="100%" stopColor="#F2FFF6" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient
              id="reservationBottom"
              cx="90%"
              cy="90%"
              rx="120%"
              ry="42%"
            >
              <Stop offset="0%" stopColor="#F8F2E9" stopOpacity={1} />
              <Stop offset="50%" stopColor="#F8F2E9" stopOpacity={1} />
              <Stop offset="75%" stopColor="#F8F2E9" stopOpacity={0.65} />
              <Stop offset="100%" stopColor="#F8F2E9" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#reservationTop)" />
          <Rect width="100%" height="100%" fill="url(#reservationBottom)" />
        </Svg>
      </View>
      {/* هدر */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>رزروهای من</Text>
      </View>

      <View style={historyStyles.selector}>
        <TouchableOpacity
          accessibilityRole="tab"
          accessibilityState={{ selected: mode === "current" }}
          onPress={() => setMode("current")}
          style={[
            historyStyles.tab,
            mode === "current" && historyStyles.selectedTab,
          ]}
        >
          <Text
            style={[
              historyStyles.tabText,
              mode === "current" && historyStyles.selectedText,
            ]}
          >
            رزروهای من
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="tab"
          accessibilityState={{ selected: mode === "history" }}
          onPress={() => setMode("history")}
          style={[
            historyStyles.tab,
            mode === "history" && historyStyles.selectedTab,
          ]}
        >
          <Text
            style={[
              historyStyles.tabText,
              mode === "history" && historyStyles.selectedText,
            ]}
          >
            تاریخچه رزرو خودکار
          </Text>
        </TouchableOpacity>
      </View>
      {mode === "history" ? (
        <AutoReservationHistory />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchReservations(true)}
              colors={["#12B886"]}
              tintColor="#12B886"
            />
          }
        >
          {/* انتخاب هفته با فلش و نمایش بازه تاریخ */}
          <View style={styles.weekSelector}>
            <TouchableOpacity
              style={styles.weekArrow}
              onPress={() => setWeek(1)}
              disabled={week === 1}
              accessibilityRole="button"
              accessibilityLabel="هفته بعد"
              accessibilityState={{ disabled: week === 1 }}
            >
              <ChevronLeft
                size={24}
                color={week === 1 ? "#C8CDC9" : "#438A70"}
              />
            </TouchableOpacity>

            <View style={styles.weekInfo}>
              <Text style={styles.weekText}>
                {week === 0 ? "این هفته" : "هفته بعد"}
              </Text>
              <Text style={styles.weekDate}>{formatWeekRange(weekDates)}</Text>
            </View>

            <TouchableOpacity
              style={styles.weekArrow}
              onPress={() => setWeek(0)}
              disabled={week === 0}
              accessibilityRole="button"
              accessibilityLabel="این هفته"
              accessibilityState={{ disabled: week === 0 }}
            >
              <ChevronRight
                size={24}
                color={week === 0 ? "#C8CDC9" : "#438A70"}
              />
            </TouchableOpacity>
          </View>

          {/* فیلترهای وعده غذایی */}
          <View style={styles.mealFilters}>
            {MEALS.map((meal) => {
              const selected = selectedMeal === meal.id;
              return (
                <TouchableOpacity
                  key={meal.id}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedMeal(meal.id)}
                  style={[styles.filterButton, selected && styles.activeFilter]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      selected && styles.activeFilterText,
                    ]}
                  >
                    {meal.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {error !== "" && hasSnapshot && (
            <View style={[styles.errorBox, { marginBottom: 16 }]}>
              <Text style={styles.errorText}>
                به‌روزرسانی ناموفق بود. اطلاعات قبلی نمایش داده می‌شود.
              </Text>
              <TouchableOpacity
                style={styles.retryButton}
                onPress={() => fetchReservations()}
              >
                <Text style={styles.retryText}>تلاش مجدد</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* حالت دریافت اطلاعات */}
          {loading ? (
            <View style={styles.stateBox}>
              <ActivityIndicator size="large" color="#12B886" />

              <Text style={styles.stateText}>در حال دریافت رزروها...</Text>
            </View>
          ) : error && !hasSnapshot ? (
            /* حالت خطا */
            <View style={styles.errorBox}>
              <TriangleAlert size={32} color="#A65F63" strokeWidth={1.8} />

              <Text style={styles.errorText}>{error}</Text>

              <TouchableOpacity
                style={styles.retryButton}
                onPress={() => fetchReservations()}
              >
                <Text style={styles.retryText}>تلاش مجدد</Text>
              </TouchableOpacity>
            </View>
          ) : connected === false ? (
            /* حساب سلف متصل نیست */
            <View style={styles.stateBox}>
              <Link2 size={40} color="#438A70" strokeWidth={1.8} />

              <Text style={styles.stateTitle}>حساب سلف متصل نیست</Text>

              <Text style={styles.stateText}>
                برای مشاهده رزروهای خود ابتدا به حساب سلف متصل شوید.
              </Text>

              <TouchableOpacity
                style={styles.connectButton}
                onPress={() => router.push("/university-account")}
              >
                <Text style={styles.connectText}>اتصال به حساب سلف</Text>
              </TouchableOpacity>
            </View>
          ) : groupedReservations.length === 0 ? (
            /* رزروی وجود ندارد */
            <View style={styles.stateBox}>
              <CalendarDays size={40} color="#858D87" strokeWidth={1.8} />

              <Text style={styles.stateTitle}>رزروی وجود ندارد</Text>

              <Text style={styles.stateText}>
                برای هفته و وعده انتخاب‌شده رزروی ثبت نشده است.
              </Text>
            </View>
          ) : (
            /* نمایش رزروها */
            <View style={styles.reservationList}>
              {groupedReservations.map((group) => (
                <View key={group.date} style={styles.dayGroup}>
                  <Text style={styles.dayTitle}>{group.day}</Text>

                  {group.items.map((item) => (
                    <View key={item.reserve_id} style={styles.reservationCard}>
                      <View style={styles.foodDetails}>
                        <Text style={styles.mealTitle}>
                          {group.day} · {item.meal_name}
                        </Text>

                        <Text style={styles.foodName}>{item.food_name}</Text>
                      </View>

                      <View style={styles.selfBadge}>
                        <Text style={styles.selfName}>{item.self_name}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },

  header: {
    height: 56,
    marginTop: 8,
    marginBottom: 8,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 18,
    fontFamily: "Vazirmatn_700Bold",
    color: "#343D38",
    textAlign: "center",
  },

  content: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 24,
  },

  weekSelector: {
    direction: "ltr",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 16,
    padding: 8,
    gap: 4,
    marginBottom: 16,
  },

  weekArrow: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  weekInfo: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },

  weekText: {
    fontSize: 14,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#343D38",
    textAlign: "center",
  },

  weekDate: {
    fontSize: 11,
    fontFamily: "Vazirmatn_400Regular",
    color: "#858D87",
    textAlign: "center",
    writingDirection: "rtl",
  },

  mealFilters: {
    direction: "ltr",
    flexDirection: "row-reverse",
    gap: 8,
    marginBottom: 24,
  },

  filterButton: {
    flex: 1,
    minHeight: 62,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E8EBE6",
    alignItems: "center",
    justifyContent: "center",
    padding: 6,
    gap: 4,
  },

  activeFilter: {
    borderColor: "#438A70",
    backgroundColor: "#E7F0EA",
  },

  filterText: {
    fontSize: 11,
    fontFamily: "Vazirmatn_400Regular",
    color: "#626B65",
    textAlign: "center",
  },

  activeFilterText: {
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#087F5B",
  },

  reservationList: {
    gap: 4,
  },

  dayGroup: {
    marginBottom: 16,
  },

  dayTitle: {
    fontSize: 14,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#343D38",
    textAlign: "right",
    marginBottom: 10,
  },

  reservationCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    minHeight: 104,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E8EBE6",
  },

  foodDetails: {
    flex: 1,
    gap: 4,
  },

  mealTitle: {
    fontSize: 12,
    fontFamily: "Vazirmatn_400Regular",
    color: "#626B65",
    textAlign: "right",
  },

  foodName: {
    fontSize: 14,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#343D38",
    textAlign: "right",
  },

  selfBadge: {
    maxWidth: "45%",
    backgroundColor: "#E7F0EA",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },

  selfName: {
    fontSize: 12,
    fontFamily: "Vazirmatn_500Medium",
    color: "#438A70",
    textAlign: "center",
    lineHeight: 20,
  },

  stateBox: {
    alignItems: "center",
    padding: 20,
    marginTop: 24,
    gap: 12,
  },

  stateTitle: {
    fontSize: 16,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#343D38",
    textAlign: "center",
  },

  stateText: {
    fontSize: 12,
    fontFamily: "Vazirmatn_400Regular",
    color: "#858D87",
    textAlign: "center",
    lineHeight: 20,
  },

  connectButton: {
    backgroundColor: "#12B886",
    borderRadius: 12,
    paddingHorizontal: 22,
    minHeight: 44,
    justifyContent: "center",
    marginTop: 8,
  },

  connectText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Vazirmatn_600SemiBold",
  },

  errorBox: {
    backgroundColor: "#F8EEEE",
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    gap: 12,
  },

  errorText: {
    color: "#A65F63",
    fontSize: 12,
    fontFamily: "Vazirmatn_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },

  retryButton: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 20,
    minHeight: 40,
    justifyContent: "center",
  },

  retryText: {
    color: "#A65F63",
    fontFamily: "Vazirmatn_600SemiBold",
    fontSize: 12,
  },
});

type AutoReservationLog = {
  date: string;
  meal_id: number;
  status: string;
  message: string;
  food_name: string;
  self_name: string;
  price: number | null;
  updated_at: string;
};

function historyStatus(status: string) {
  switch (status) {
    case "reserved":
      return { label: "رزرو موفق", color: "#438A70", background: "#E7F0EA" };
    case "skipped":
      return { label: "رزرو نشد", color: "#827553", background: "#F3EBD5" };
    case "failed":
      return { label: "رزرو ناموفق", color: "#A65F63", background: "#F8EEEE" };
    default:
      return { label: "وضعیت نامشخص", color: "#626B65", background: "#F2F4F2" };
  }
}

function AutoReservationHistory() {
  const router = useRouter();
  const [logs, setLogs] = useState<AutoReservationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);

  const loadHistory = useCallback(
    async (refresh = false) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const token = await getToken();
        if (controller.signal.aborted) return;
        if (!token) {
          setLogs([]);
          router.replace("/login");
          return;
        }
        const response = await fetch(`${API_URL}/api/self/auto-log/`, {
          headers: {
            Accept: "application/json",
            Authorization: `Token ${token}`,
          },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          setLogs([]);
          await clearLogin();
          if (!controller.signal.aborted) router.replace("/login");
          return;
        }
        if (!response.ok) throw new Error("دریافت تاریخچه رزرو ناموفق بود.");
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!Array.isArray(data))
          throw new Error("اطلاعات تاریخچه نامعتبر است.");
        setLogs(data);
      } catch (e) {
        if (!controller.signal.aborted) {
          setError(
            e instanceof Error ? e.message : "ارتباط با سرور برقرار نشد.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [router],
  );

  useFocusEffect(
    useCallback(() => {
      loadHistory();
      return () => request.current?.abort();
    }, [loadHistory]),
  );

  return (
    <ScrollView
      style={historyStyles.panel}
      contentContainerStyle={historyStyles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadHistory(true)}
          colors={["#12B886"]}
          tintColor="#12B886"
        />
      }
    >
      <Text style={historyStyles.heading}>نتایج رزرو خودکار</Text>
      <Text style={historyStyles.description}>
        تا ۵۰ نتیجه اخیر رزرو خودکار
      </Text>

      {!!error && (
        <View style={historyStyles.emptyBox}>
          <Text style={historyStyles.errorText}>{error}</Text>
          <TouchableOpacity
            onPress={() => loadHistory()}
            style={historyStyles.retry}
          >
            <Text style={historyStyles.retryText}>تلاش مجدد</Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#12B886"
          style={{ marginTop: 32 }}
        />
      ) : logs.length === 0 && !error ? (
        <View style={historyStyles.emptyBox}>
          <Clock size={40} color="#858D87" strokeWidth={1.8} />
          <Text style={historyStyles.heading}>هنوز گزارشی ثبت نشده است.</Text>
          <Text style={[historyStyles.description, { textAlign: "center" }]}>
            نتیجه اجرای رزرو خودکار پس از ثبت در بک‌اند اینجا نمایش داده می‌شود.
          </Text>
        </View>
      ) : (
        logs.map((log) => {
          const status = historyStatus(log.status);
          const meal =
            MEALS.find((m) => m.id === log.meal_id)?.name ?? "وعده غذایی";
          const date = normalizeDate(log.date).replace(
            /\d/g,
            (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)],
          );
          return (
            <View key={`${log.date}-${log.meal_id}`} style={historyStyles.card}>
              <View style={historyStyles.cardHeader}>
                <Text style={historyStyles.meal}>
                  {meal} · {date}
                </Text>
                <View
                  style={[
                    historyStyles.status,
                    { backgroundColor: status.background },
                  ]}
                >
                  <Text
                    style={[historyStyles.statusText, { color: status.color }]}
                  >
                    {status.label}
                  </Text>
                </View>
              </View>
              {!!log.food_name && (
                <Text style={historyStyles.food}>{log.food_name}</Text>
              )}
              {!!log.self_name && (
                <Text style={historyStyles.description}>{log.self_name}</Text>
              )}
              {!!log.message && (
                <Text style={historyStyles.message}>{log.message}</Text>
              )}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const historyStyles = StyleSheet.create({
  selector: {
    flexDirection: "row-reverse",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 8,
    padding: 4,
    borderRadius: 16,
    backgroundColor: "#E7F0EA",
  },
  tab: {
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    paddingHorizontal: 4,
  },
  selectedTab: { backgroundColor: "#FFFFFF" },
  tabText: {
    fontFamily: "Vazirmatn_500Medium",
    fontSize: 12,
    color: "#858D87",
    textAlign: "center",
  },
  selectedText: { color: "#087F5B", fontFamily: "Vazirmatn_600SemiBold" },
  panel: { flex: 1, backgroundColor: "transparent" },
  content: { flexGrow: 1, padding: 16, paddingBottom: 24 },
  heading: {
    fontFamily: "Vazirmatn_700Bold",
    fontSize: 16,
    color: "#343D38",
    textAlign: "right",
  },
  description: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 12,
    color: "#858D87",
    textAlign: "right",
    lineHeight: 20,
    marginTop: 4,
    marginBottom: 8,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  meal: {
    flex: 1,
    fontFamily: "Vazirmatn_600SemiBold",
    fontSize: 13,
    color: "#343D38",
    textAlign: "right",
  },
  status: { borderRadius: 12, paddingVertical: 5, paddingHorizontal: 9 },
  statusText: { fontFamily: "Vazirmatn_600SemiBold", fontSize: 11 },
  food: {
    fontFamily: "Vazirmatn_600SemiBold",
    fontSize: 14,
    color: "#343D38",
    textAlign: "right",
    marginTop: 8,
  },
  message: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 12,
    lineHeight: 20,
    color: "#626B65",
    textAlign: "right",
    marginTop: 8,
  },
  emptyBox: { alignItems: "center", gap: 10, padding: 16, marginTop: 24 },
  errorText: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 13,
    color: "#A65F63",
    textAlign: "center",
  },
  retry: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryText: {
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#A65F63",
    fontSize: 12,
  },
});
