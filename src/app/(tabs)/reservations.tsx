import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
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
  { id: 0, name: "همه" },
  { id: 1, name: "صبحانه" },
  { id: 2, name: "نهار" },
  { id: 3, name: "شام" },
];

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
      fetchReservations();
    }, [fetchReservations]),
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
      {/* هدر */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>رزروهای من</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchReservations(true)}
            colors={["#07966c"]}
            tintColor="#07966c"
          />
        }
      >
        {/* انتخاب هفته */}
        <View style={styles.weekSelector}>
          <TouchableOpacity
            style={[styles.weekButton, week === 0 && styles.activeWeek]}
            onPress={() => setWeek(0)}
            activeOpacity={0.8}
          >
            <Text
              style={[styles.weekText, week === 0 && styles.activeWeekText]}
            >
              این هفته
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.weekButton, week === 1 && styles.activeWeek]}
            onPress={() => setWeek(1)}
            activeOpacity={0.8}
          >
            <Text
              style={[styles.weekText, week === 1 && styles.activeWeekText]}
            >
              هفته بعد
            </Text>
          </TouchableOpacity>
        </View>

        {/* فیلتر وعده غذایی */}
        <View style={styles.mealFilters}>
          {MEALS.map((meal) => (
            <TouchableOpacity
              key={meal.id}
              activeOpacity={0.8}
              onPress={() => setSelectedMeal(meal.id)}
              style={[
                styles.filterButton,
                selectedMeal === meal.id && styles.activeFilter,
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  selectedMeal === meal.id && styles.activeFilterText,
                ]}
              >
                {meal.name}
              </Text>
            </TouchableOpacity>
          ))}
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
            <ActivityIndicator size="large" color="#07966c" />

            <Text style={styles.stateText}>در حال دریافت رزروها...</Text>
          </View>
        ) : error && !hasSnapshot ? (
          /* حالت خطا */
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={34} color="#ad1818" />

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
            <Ionicons name="link-outline" size={48} color="#07966c" />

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
            <Ionicons name="calendar-outline" size={48} color="#9ca3af" />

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#faf7ed",
  },

  header: {
    height: 85,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#172126",
  },

  content: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 24,
    paddingBottom: 35,
  },

  weekSelector: {
    flexDirection: "row-reverse",
    backgroundColor: "#ebe8df",
    borderRadius: 18,
    padding: 4,
    marginBottom: 22,
  },

  weekButton: {
    flex: 1,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
  },

  activeWeek: {
    backgroundColor: "#ffffff",
  },

  weekText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#96948d",
  },

  activeWeekText: {
    color: "#172126",
    fontWeight: "700",
  },

  mealFilters: {
    flexDirection: "row-reverse",
    gap: 9,
    marginBottom: 38,
  },

  filterButton: {
    flex: 1,
    minHeight: 44,
    backgroundColor: "#ffffff",
    borderRadius: 25,
    borderWidth: 1,
    borderColor: "#eeeeee",
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowRadius: 3,
    shadowOffset: {
      width: 0,
      height: 2,
    },
  },

  activeFilter: {
    borderColor: "#d5a51c",
    backgroundColor: "#faf5e5",
  },

  filterText: {
    fontSize: 14,
    color: "#172126",
  },

  activeFilterText: {
    fontWeight: "700",
  },

  reservationList: {
    paddingHorizontal: 5,
  },

  dayGroup: {
    marginBottom: 24,
  },

  dayTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#172126",
    textAlign: "right",
    marginBottom: 12,
  },

  reservationCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: "#ffffff",
    borderRadius: 17,
    minHeight: 100,
    paddingHorizontal: 17,
    paddingVertical: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#eeeeee",
    elevation: 3,
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: {
      width: 0,
      height: 2,
    },
  },

  foodDetails: {
    flex: 1,
    alignItems: "flex-end",
    gap: 12,
  },

  mealTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#172126",
    textAlign: "right",
  },

  foodName: {
    fontSize: 15,
    color: "#172126",
    textAlign: "right",
  },

  selfBadge: {
    maxWidth: "45%",
    backgroundColor: "#faf7ed",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },

  selfName: {
    fontSize: 13,
    color: "#85827a",
    textAlign: "center",
    lineHeight: 21,
  },

  stateBox: {
    alignItems: "center",
    padding: 25,
    marginTop: 30,
    gap: 15,
  },

  stateTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#172126",
    textAlign: "center",
  },

  stateText: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
    lineHeight: 24,
  },

  connectButton: {
    backgroundColor: "#07966c",
    borderRadius: 14,
    paddingHorizontal: 25,
    paddingVertical: 15,
    marginTop: 8,
  },

  connectText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },

  errorBox: {
    backgroundColor: "#fce7e7",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
    gap: 15,
  },

  errorText: {
    color: "#ad1818",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 23,
  },

  retryButton: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    paddingHorizontal: 25,
    paddingVertical: 12,
  },

  retryText: {
    color: "#ad1818",
    fontWeight: "600",
    fontSize: 14,
  },
});
