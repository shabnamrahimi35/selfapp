import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { clearLogin, getToken } from "../auth";
import { API_URL } from "../config";

const GREEN = "#07966c";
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
  { id: 1, name: "صبحانه", icon: "cafe-outline" },
  { id: 2, name: "ناهار", icon: "restaurant-outline" },
  { id: 3, name: "شام", icon: "moon-outline" },
] as const;
type Cafeteria = { self_id: number | null; self_name: string };
type Slot = Cafeteria & { day_of_week: number; meal_id: number };
const ANY: Cafeteria = { self_id: null, self_name: "" };

export default function ScheduleScreen() {
  const router = useRouter();
  const [day, setDay] = useState(0);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [catalog, setCatalog] = useState<Cafeteria[]>([]);
  const [draft, setDraft] = useState<Slot | null>(null);
  const [chosen, setChosen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [catalogError, setCatalogError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);

  async function request(path: string, method = "GET", body?: object) {
    const token = await getToken();
    if (!token) {
      router.replace("/login");
      throw new Error("ابتدا وارد حساب شوید.");
    }
    const res = await fetch(`${API_URL}/api/self/${path}/`, {
      method,
      headers: {
        Authorization: `Token ${token}`,
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (res.status === 401) {
      await clearLogin();
      router.replace("/login");
      throw new Error("دوباره وارد حساب شوید.");
    }
    const data = await res.json().catch(() => null);
    if (!res.ok)
      throw new Error(
        typeof data?.detail === "string"
          ? data.detail
          : data
            ? JSON.stringify(data)
            : "خطا در ارتباط با سرور",
      );
    return data;
  }
  async function loadSchedule() {
    setLoading(true);
    setError("");
    setReady(false);
    try {
      const data = await request("schedule");
      if (!Array.isArray(data?.slots))
        throw new Error("ساختار برنامه نامعتبر است.");
      setSlots(data.slots);
      setReady(true);
      setDirty(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "دریافت برنامه ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  async function loadCafeterias() {
    setCatalogLoading(true);
    setCatalogError("");

    try {
      const data = await request("selves");

      if (
        !Array.isArray(data) ||
        !data.every(
          (s) => typeof s?.self_id === "number" && typeof s?.name === "string",
        )
      ) {
        throw new Error("ساختار فهرست سلف‌ها نامعتبر است.");
      }

      setCatalog(
        data.map((s) => ({
          self_id: s.self_id,
          self_name: s.name,
        })),
      );
    } catch (e) {
      setCatalogError(
        e instanceof Error ? e.message : "دریافت سلف‌ها ناموفق بود.",
      );
    } finally {
      setCatalogLoading(false);
    }
  }

  useEffect(() => {
    void loadSchedule();
    void loadCafeterias();
  }, []);
  const findSlot = (meal: number) =>
    slots.find((s) => s.day_of_week === day && s.meal_id === meal);
  function openMeal(meal: number) {
    if (draft) {
      Alert.alert("انتخاب ناتمام", "ابتدا انتخاب فعلی را تأیید یا لغو کنید.");
      return;
    }
    const old = findSlot(meal);
    setDraft(old ? { ...old } : { ...ANY, day_of_week: day, meal_id: meal });
    setChosen(!!old);
  }
  function confirm() {
    if (!draft || !chosen) return;
    const next = draft;
    setSlots((prev) => [
      ...prev.filter(
        (s) =>
          !(s.day_of_week === next.day_of_week && s.meal_id === next.meal_id),
      ),
      next,
    ]);
    setDraft(null);
    setDirty(true);
  }
  async function save() {
    if (!ready || saving) return;
    if (draft) {
      Alert.alert("انتخاب ناتمام", "ابتدا انتخاب وعده را تأیید یا لغو کنید.");
      return;
    }
    setSaving(true);
    try {
      const data = await request("schedule", "PUT", {
        slots: slots.map(({ day_of_week, meal_id, self_id }) => ({
          day_of_week,
          meal_id,
          self_id,
        })),
      });
      if (!Array.isArray(data?.slots))
        throw new Error(
          "پاسخ ذخیره نامعتبر است؛ وضعیت برنامه را دوباره بررسی کنید.",
        );
      setSlots(data.slots);
      setDirty(false);
      Alert.alert("موفق", "برنامه هفتگی ذخیره شد.");
    } catch (e) {
      Alert.alert(
        "خطا در ذخیره",
        e instanceof Error ? e.message : "ذخیره ناموفق بود.",
      );
    } finally {
      setSaving(false);
    }
  }
  function goBack() {
    if (saving) return;
    const leave = () =>
      router.canGoBack() ? router.back() : router.replace("/(tabs)/settings");
    if (dirty || draft)
      Alert.alert("تغییرات ذخیره نشده", "بدون ذخیره خارج می‌شوید؟", [
        { text: "ماندن", style: "cancel" },
        { text: "خروج", style: "destructive", onPress: leave },
      ]);
    else leave();
  }
  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <View style={{ width: 32 }} />
        <Text style={styles.headerTitle}>مدیریت زمان رزرو</Text>
        <TouchableOpacity onPress={goBack} accessibilityLabel="بازگشت">
          <Ionicons name="arrow-forward" size={26} color="#172126" />
        </TouchableOpacity>
      </View>
      {loading ? (
        <ActivityIndicator style={{ flex: 1 }} size="large" color={GREEN} />
      ) : !ready ? (
        <View style={styles.content}>
          <Text style={styles.warning}>{error}</Text>
          <TouchableOpacity onPress={loadSchedule} style={styles.button}>
            <Text style={styles.white}>تلاش مجدد</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.title}>روزهای رزرو</Text>
            <Text style={styles.subtitle}>
              روز و وعده موردنظر خود را انتخاب کنید.
            </Text>
            <View style={styles.days}>
              {DAYS.map((name, i) => (
                <TouchableOpacity
                  key={name}
                  disabled={saving}
                  style={[styles.day, day === i && styles.active]}
                  onPress={() => {
                    if (draft) {
                      Alert.alert(
                        "انتخاب ناتمام",
                        "ابتدا انتخاب وعده را تأیید یا لغو کنید.",
                      );
                      return;
                    }
                    setDay(i);
                  }}
                >
                  <Text style={[styles.label, day === i && styles.white]}>
                    {name}
                  </Text>
                  {slots.some((s) => s.day_of_week === i) && (
                    <View style={styles.dot} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.section}>وعده‌های {DAYS[day]}</Text>
            {MEALS.map((meal) => {
              const old = findSlot(meal.id);
              const opened = draft?.meal_id === meal.id;
              const options = [ANY, ...catalog];
              if (
                old &&
                old.self_id !== null &&
                !catalog.some((s) => s.self_id === old.self_id)
              )
                options.push({
                  self_id: old.self_id,
                  self_name: old.self_name,
                });
              return (
                <View key={meal.id} style={{ marginBottom: 14 }}>
                  <TouchableOpacity
                    disabled={saving}
                    style={[styles.card, old && styles.selected]}
                    onPress={() => openMeal(meal.id)}
                  >
                    <Ionicons
                      name={old ? "checkmark-circle" : "add-circle-outline"}
                      size={25}
                      color={GREEN}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.meal}>{meal.name}</Text>
                      {old && (
                        <Text style={styles.summary}>
                          {old.self_name || "هر سلف موجود"}
                        </Text>
                      )}
                    </View>
                    <Ionicons name={meal.icon} size={26} color={GREEN} />
                  </TouchableOpacity>
                  {opened && draft && (
                    <View style={styles.editor}>
                      <Text style={styles.heading}>سلف موردنظر</Text>
                      {catalogLoading && <ActivityIndicator color={GREEN} />}
                      {!!catalogError && (
                        <>
                          <Text style={styles.warning}>{catalogError}</Text>
                          <TouchableOpacity onPress={loadCafeterias}>
                            <Text style={styles.link}>تلاش مجدد</Text>
                          </TouchableOpacity>
                        </>
                      )}
                      {options.map((s) => (
                        <TouchableOpacity
                          key={String(s.self_id)}
                          style={[
                            styles.option,
                            chosen &&
                              draft.self_id === s.self_id &&
                              styles.selected,
                          ]}
                          onPress={() => {
                            setDraft({ ...draft, ...s });
                            setChosen(true);
                          }}
                        >
                          <Text style={styles.label}>
                            {s.self_name || "هر سلف موجود"}
                          </Text>
                        </TouchableOpacity>
                      ))}
                      <TouchableOpacity
                        disabled={!chosen}
                        style={[styles.button, !chosen && { opacity: 0.45 }]}
                        onPress={confirm}
                      >
                        <Text style={styles.white}>تأیید انتخاب</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setDraft(null)}>
                        <Text style={styles.link}>لغو تغییرات</Text>
                      </TouchableOpacity>
                      {old && (
                        <TouchableOpacity
                          onPress={() => {
                            setSlots((prev) =>
                              prev.filter(
                                (s) =>
                                  !(
                                    s.day_of_week === day &&
                                    s.meal_id === meal.id
                                  ),
                              ),
                            );
                            setDraft(null);
                            setDirty(true);
                          }}
                        >
                          <Text
                            style={[styles.warning, { textAlign: "center" }]}
                          >
                            حذف این وعده
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </View>
              );
            })}
            <Text style={styles.subtitle}>
              تعداد وعده‌های انتخاب‌شده در هفته:{" "}
              {slots.length.toLocaleString("fa-IR")}
            </Text>
            <Text style={styles.subtitle}>
              ارائه غذا در هر سلف به منوی دانشگاه بستگی دارد.
            </Text>
          </ScrollView>
          <View style={styles.footer}>
            <TouchableOpacity
              disabled={saving}
              style={[styles.button, saving && { opacity: 0.6 }]}
              onPress={save}
            >
              {saving ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.white}>ذخیره زمان‌بندی</Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#faf7ed" },
  header: {
    height: 85,
    backgroundColor: "white",
    paddingHorizontal: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#172126" },
  content: { padding: 22, paddingBottom: 30 },
  title: {
    fontSize: 23,
    fontWeight: "800",
    textAlign: "right",
    color: "#172126",
  },
  subtitle: {
    textAlign: "right",
    color: "#6b7280",
    lineHeight: 24,
    marginVertical: 12,
  },
  days: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 9,
    justifyContent: "center",
  },
  day: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#e2e7e3",
    borderRadius: 14,
    padding: 12,
    minWidth: 85,
    alignItems: "center",
  },
  active: { backgroundColor: GREEN, borderColor: GREEN },
  white: { color: "white", fontWeight: "800", fontSize: 16 },
  label: { color: "#172126", fontWeight: "700", textAlign: "right" },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#d5a51c",
    marginTop: 5,
  },
  section: {
    fontSize: 20,
    fontWeight: "800",
    textAlign: "right",
    marginTop: 26,
    marginBottom: 16,
    color: "#172126",
  },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: "#e5ebe6",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    elevation: 2,
  },
  meal: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "right",
    color: "#172126",
  },
  selected: { backgroundColor: "#eaf5ef", borderColor: GREEN },
  summary: {
    textAlign: "right",
    color: "#32634d",
    fontSize: 13,
    lineHeight: 22,
    marginTop: 4,
  },
  editor: { paddingVertical: 12, gap: 10 },
  heading: {
    textAlign: "right",
    fontWeight: "800",
    color: "#172126",
    marginTop: 8,
  },
  option: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#d9dedb",
    borderRadius: 12,
    padding: 16,
  },
  button: {
    backgroundColor: GREEN,
    padding: 17,
    borderRadius: 14,
    alignItems: "center",
  },
  link: { color: GREEN, textAlign: "center", padding: 8, fontWeight: "700" },
  warning: { color: "#ad1818", textAlign: "right", lineHeight: 22, padding: 8 },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    backgroundColor: "#faf7ed",
  },
});
