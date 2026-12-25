import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  ArrowRight,
  Circle,
  CircleDot,
  Coffee,
  Moon,
  Pencil,
  Plus,
  Utensils,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { clearLogin, getToken } from "../../../auth";
import { API_URL } from "../../../config";

const GREEN = "#087F5B";
const PRIMARY = "#12B886";
const DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه"];
const MEALS = [
  { id: 1, name: "صبحانه", icon: Coffee },
  { id: 2, name: "ناهار", icon: Utensils },
  { id: 3, name: "شام", icon: Moon },
] as const;
type Cafeteria = { self_id: number | null; self_name: string };
type Slot = Cafeteria & { day_of_week: number; meal_id: number };
const ANY: Cafeteria = { self_id: null, self_name: "" };

export default function ScheduleScreen() {
  const router = useRouter();
  const [mealId, setMealId] = useState(1);
  const [skipMeal, setSkipMeal] = useState(false);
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
      const availableSlots = (data.slots as Slot[]).filter(
        (slot) => slot.day_of_week >= 0 && slot.day_of_week < DAYS.length,
      );
      setSlots(availableSlots);
      setReady(true);
      setDirty(availableSlots.length !== data.slots.length);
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
  const findSlot = (day: number, meal: number) =>
    slots.find((s) => s.day_of_week === day && s.meal_id === meal);
  function openMeal(day: number, meal: number) {
    if (draft) {
      Alert.alert("انتخاب ناتمام", "ابتدا انتخاب فعلی را تأیید یا لغو کنید.");
      return;
    }
    const old = findSlot(day, meal);
    setSkipMeal(false);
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
      ...(skipMeal ? [] : [next]),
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
      setSlots(
        (data.slots as Slot[]).filter(
          (slot) => slot.day_of_week >= 0 && slot.day_of_week < DAYS.length,
        ),
      );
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
      router.canGoBack()
        ? router.back()
        : router.replace("/(tabs)/preferences");
    if (dirty || draft)
      Alert.alert("تغییرات ذخیره نشده", "بدون ذخیره خارج می‌شوید؟", [
        { text: "ماندن", style: "cancel" },
        { text: "خروج", style: "destructive", onPress: leave },
      ]);
    else leave();
  }
  const selectedMeal = MEALS.find((meal) => meal.id === mealId) ?? MEALS[0];
  const draftMeal = MEALS.find((meal) => meal.id === draft?.meal_id);
  const oldDraftSlot = draft
    ? findSlot(draft.day_of_week, draft.meal_id)
    : undefined;
  const options = [ANY, ...catalog];
  if (
    oldDraftSlot &&
    oldDraftSlot.self_id !== null &&
    !catalog.some((s) => s.self_id === oldDraftSlot.self_id)
  ) {
    options.push({
      self_id: oldDraftSlot.self_id,
      self_name: oldDraftSlot.self_name,
    });
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar style="dark" />
      <PageBackground />
      <View style={[styles.header, styles.mainHeader]}>
        <Text style={styles.headerTitle}>برنامه هفتگی رزرو</Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="بازگشت"
          disabled={saving}
          onPress={goBack}
          style={styles.back}
        >
          <ArrowRight size={24} color="#343D38" />
        </TouchableOpacity>
      </View>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#12B886" />
          <Text style={styles.subtitle}>در حال دریافت برنامه هفتگی...</Text>
        </View>
      ) : !ready ? (
        <View style={styles.content}>
          <Text style={styles.warning}>{error}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={loadSchedule}
            style={styles.button}
          >
            <Text style={styles.white}>تلاش مجدد</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={[styles.content, styles.mainContent]}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.mealTabs}>
              {MEALS.map((meal) => {
                const Icon = meal.icon;
                const count = slots.filter(
                  (slot) => slot.meal_id === meal.id,
                ).length;
                const active = meal.id === mealId;
                return (
                  <TouchableOpacity
                    key={meal.id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active, disabled: saving }}
                    disabled={saving}
                    onPress={() => setMealId(meal.id)}
                    style={[styles.mealTab, active && styles.selected]}
                  >
                    <Icon
                      size={24}
                      color={active ? "#438A70" : "#626B65"}
                      strokeWidth={1.8}
                    />
                    <Text
                      style={[styles.mealTabTitle, active && { color: GREEN }]}
                    >
                      {meal.name}
                    </Text>
                    <Text style={styles.countText}>
                      {count.toLocaleString("fa-IR")} روز
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                برنامه {selectedMeal.name}
              </Text>
              <Text style={styles.sectionLabel}>سلف انتخابی</Text>
            </View>
            <View style={styles.weekCard}>
              {DAYS.map((dayName, dayIndex) => {
                const slot = findSlot(dayIndex, mealId);
                const Icon = slot ? Pencil : Plus;
                return (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={
                      dayName +
                      "، " +
                      selectedMeal.name +
                      "، " +
                      (slot ? slot.self_name || "هر سلف موجود" : "رزرو نشود")
                    }
                    key={dayName}
                    disabled={saving}
                    onPress={() => openMeal(dayIndex, mealId)}
                    style={[
                      styles.dayRow,
                      dayIndex !== DAYS.length - 1 && styles.dayDivider,
                    ]}
                  >
                    <Text style={styles.dayName}>{dayName}</Text>
                    <Text
                      style={[
                        styles.cafeteriaName,
                        !slot && styles.inactiveText,
                      ]}
                    >
                      {slot ? slot.self_name || "هر سلف موجود" : "رزرو نشود"}
                    </Text>
                    <Icon
                      size={22}
                      strokeWidth={1.8}
                      color={slot ? "#438A70" : "#858D87"}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={[styles.hint, styles.mainHint]}>
              برای تغییر سلف یا افزودن وعده، روز موردنظر را لمس کنید.
            </Text>
            <Text style={[styles.hint, styles.mainHint]}>
              ارائه غذا در هر سلف به منوی دانشگاه بستگی دارد.
            </Text>
          </ScrollView>

          <View style={[styles.footer, styles.mainFooter]}>
            <View style={styles.totalRow}>
              <Text style={styles.sectionLabel}>مجموع برنامه هفتگی</Text>
              <Text style={styles.total}>
                {slots.length.toLocaleString("fa-IR")} وعده
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ disabled: saving, busy: saving }}
              disabled={saving}
              style={[styles.button, saving && { opacity: 0.6 }]}
              onPress={save}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.white}>ذخیره برنامه هفتگی</Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}

      <Modal
        visible={draft !== null}
        animationType="slide"
        onRequestClose={() => setDraft(null)}
      >
        <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
          <StatusBar style="dark" />
          <PageBackground />
          <View style={styles.header}>
            <Text style={styles.headerTitle}>انتخاب سلف</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="بازگشت بدون تغییر"
              onPress={() => setDraft(null)}
              style={styles.back}
            >
              <ArrowRight size={24} color="#343D38" />
            </TouchableOpacity>
          </View>
          {draft && draftMeal && (
            <>
              <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.contextCard}>
                  <draftMeal.icon size={24} color="#438A70" />
                  <Text style={styles.contextTitle}>
                    {draftMeal.name} · {DAYS[draft.day_of_week]}
                  </Text>
                </View>
                <Text style={styles.hint}>
                  سلف موردنظر این وعده را انتخاب کنید.
                </Text>
                {catalogLoading && (
                  <ActivityIndicator
                    color="#12B886"
                    style={{ marginVertical: 12 }}
                  />
                )}
                {!!catalogError && (
                  <View style={styles.errorBox}>
                    <Text style={styles.warning}>{catalogError}</Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={loadCafeterias}
                      style={styles.linkButton}
                    >
                      <Text style={styles.link}>تلاش مجدد</Text>
                    </TouchableOpacity>
                  </View>
                )}
                {options.map((cafeteria) => {
                  const active =
                    chosen && !skipMeal && draft.self_id === cafeteria.self_id;
                  const Radio = active ? CircleDot : Circle;
                  return (
                    <TouchableOpacity
                      key={String(cafeteria.self_id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                      onPress={() => {
                        setDraft({ ...draft, ...cafeteria });
                        setSkipMeal(false);
                        setChosen(true);
                      }}
                      style={[styles.option, active && styles.selected]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          active && styles.selectedText,
                        ]}
                      >
                        {cafeteria.self_name || "هر سلف موجود"}
                      </Text>
                      <Radio
                        size={20}
                        strokeWidth={1.8}
                        color={active ? PRIMARY : "#858D87"}
                      />
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  accessibilityRole="radio"
                  accessibilityState={{ checked: chosen && skipMeal }}
                  onPress={() => {
                    setSkipMeal(true);
                    setChosen(true);
                  }}
                  style={[
                    styles.option,
                    chosen && skipMeal && styles.skipSelected,
                  ]}
                >
                  <Text style={[styles.optionText, { color: "#A65F63" }]}>
                    این وعده رزرو نشود
                  </Text>
                  {chosen && skipMeal ? (
                    <CircleDot size={20} color="#A65F63" strokeWidth={1.8} />
                  ) : (
                    <Circle size={20} color="#A65F63" strokeWidth={1.8} />
                  )}
                </TouchableOpacity>
              </ScrollView>
              <View style={[styles.footer, styles.modalFooter]}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !chosen }}
                  disabled={!chosen}
                  style={[styles.button, !chosen && { opacity: 0.45 }]}
                  onPress={confirm}
                >
                  <Text style={styles.white}>تأیید انتخاب</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.linkButton}
                  onPress={() => setDraft(null)}
                >
                  <Text style={styles.link}>لغو تغییرات</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function PageBackground() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="scheduleTop" cx="0%" cy="7%" rx="78%" ry="42%">
            <Stop offset="0%" stopColor="#F2FFF6" stopOpacity={1} />
            <Stop offset="50%" stopColor="#F2FFF6" stopOpacity={1} />
            <Stop offset="75%" stopColor="#F2FFF6" stopOpacity={0.65} />
            <Stop offset="100%" stopColor="#F2FFF6" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient
            id="scheduleBottom"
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
        <Rect width="100%" height="100%" fill="url(#scheduleTop)" />
        <Rect width="100%" height="100%" fill="url(#scheduleBottom)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF", overflow: "hidden" },
  header: {
    height: 56,
    marginTop: 8,
    marginBottom: 8,
    direction: "ltr",
    alignItems: "center",
    justifyContent: "center",
  },
  mainHeader: { height: 48, marginTop: 4, marginBottom: 4 },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Vazirmatn_700Bold",
    color: "#343D38",
    textAlign: "center",
    marginHorizontal: 62,
  },
  back: {
    position: "absolute",
    right: 16,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 },
  mainContent: { paddingTop: 2, paddingBottom: 6 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 16,
  },
  subtitle: {
    fontSize: 12,
    fontFamily: "Vazirmatn_400Regular",
    color: "#626B65",
    textAlign: "center",
  },
  mealTabs: { direction: "ltr", flexDirection: "row-reverse", gap: 8 },
  mealTab: {
    flex: 1,
    minHeight: 74,
    borderRadius: 16,
    padding: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EBE6",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  selected: { backgroundColor: "#F2FFF6", borderColor: PRIMARY },
  mealTabTitle: {
    fontFamily: "Vazirmatn_600SemiBold",
    fontSize: 14,
    color: "#343D38",
  },
  countText: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 11,
    color: "#626B65",
  },
  sectionHeader: {
    direction: "ltr",
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 48,
    marginBottom: 8,
  },
  sectionTitle: {
    fontFamily: "Vazirmatn_600SemiBold",
    fontSize: 14,
    color: "#343D38",
  },
  sectionLabel: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 12,
    color: "#626B65",
  },
  weekCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8EBE6",
    paddingHorizontal: 12,
    overflow: "hidden",
  },
  dayRow: {
    minHeight: 44,
    paddingVertical: 7,
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
  },
  dayDivider: { borderBottomWidth: 1, borderBottomColor: "#E8EBE6" },
  dayName: {
    width: 86,
    fontSize: 13,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#343D38",
    textAlign: "right",
  },
  cafeteriaName: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Vazirmatn_400Regular",
    lineHeight: 20,
    color: "#343D38",
    textAlign: "right",
  },
  inactiveText: { color: "#626B65" },
  hint: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 12,
    color: "#626B65",
    textAlign: "right",
    lineHeight: 20,
    marginTop: 12,
  },
  mainHint: { marginTop: 6, lineHeight: 18 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: "transparent",
  },
  mainFooter: { paddingTop: 6, paddingBottom: 8 },
  modalFooter: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E8EBE6",
  },
  totalRow: {
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  total: { fontFamily: "Vazirmatn_700Bold", fontSize: 14, color: "#343D38" },
  button: {
    minHeight: 48,
    borderRadius: 12,
    padding: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  white: {
    fontFamily: "Vazirmatn_600SemiBold",
    fontSize: 14,
    color: "#FFFFFF",
    textAlign: "center",
  },
  contextCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 16,
    minHeight: 60,
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    padding: 12,
    gap: 12,
  },
  contextTitle: {
    flex: 1,
    fontFamily: "Vazirmatn_600SemiBold",
    fontSize: 15,
    color: "#343D38",
    textAlign: "right",
  },
  option: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 12,
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 8,
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  optionText: {
    flex: 1,
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 13,
    color: "#343D38",
    textAlign: "right",
  },
  selectedText: { fontFamily: "Vazirmatn_600SemiBold", color: GREEN },
  skipSelected: { backgroundColor: "#F8EEEE", borderColor: "#A65F63" },
  linkButton: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    padding: 8,
  },
  link: {
    fontFamily: "Vazirmatn_600SemiBold",
    fontSize: 13,
    color: "#626B65",
    textAlign: "center",
  },
  errorBox: {
    marginVertical: 6,
    backgroundColor: "#F8EEEE",
    borderRadius: 12,
    padding: 8,
  },
  warning: {
    fontFamily: "Vazirmatn_400Regular",
    fontSize: 12,
    color: "#A65F63",
    textAlign: "right",
    lineHeight: 20,
    padding: 8,
  },
});
