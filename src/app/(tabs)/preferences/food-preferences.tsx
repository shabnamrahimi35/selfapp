import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Circle,
  CircleDot,
  CirclePlus,
  CircleX,
  Plus,
  Search,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { useCallback, useEffect, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { getToken } from "../../../auth";
import { API_URL } from "../../../config";

type Food = {
  food_id: number;

  name: string;

  food_type_name?: string;
};

type Fallback = "any_available" | "skip_and_notify";
type PriorityMode = "self_first" | "food_first";
type PickerMode = "priority" | "disliked";

const GREEN = "#087F5B";
const PRIMARY = "#12B886";
const GOLD = "#D8C58B";
const GOLD_TEXT = "#D4B04A";
const BG = "#FFFFFF";

export default function PreferencesScreen() {
  const router = useRouter();
  const [foods, setFoods] = useState<Food[]>([]);

  const [priorities, setPriorities] = useState<Food[]>([]);

  const [disliked, setDisliked] = useState<Food[]>([]);

  const [fallback, setFallback] = useState<Fallback>("any_available");

  const [priorityMode, setPriorityMode] = useState<PriorityMode>("self_first");

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [pickerVisible, setPickerVisible] = useState(false);

  const [pickerMode, setPickerMode] = useState<PickerMode>("priority");

  const [search, setSearch] = useState("");

  const getHeaders = async () => {
    const token = await getToken();

    if (!token) {
      throw new Error("ابتدا وارد حساب کاربری شوید.");
    }

    return {
      "Content-Type": "application/json",

      Authorization: `Token ${token}`,
    };
  };

  const readResponse = async (res: Response) => {
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 401) {
        throw new Error("نشست شما منقضی شده است. دوباره وارد شوید.");
      }

      const message =
        data.detail ||
        Object.entries(data)

          .map(
            ([key, value]) =>
              `${key}: ${
                Array.isArray(value) ? value.join("، ") : String(value)
              }`,
          )

          .join("\n");

      throw new Error(message || `خطای سرور: ${res.status}`);
    }

    return data;
  };

  const loadData = useCallback(async () => {
    setLoading(true);

    try {
      const headers = await getHeaders();

      const [foodsRes, preferencesRes] = await Promise.all([
        fetch(`${API_URL}/api/self/foods/`, { headers }),

        fetch(`${API_URL}/api/self/preferences/`, { headers }),
      ]);

      const foodsData = await readResponse(foodsRes);

      const preferencesData = await readResponse(preferencesRes);

      setFoods(Array.isArray(foodsData) ? foodsData : []);

      setPriorities(
        Array.isArray(preferencesData.priorities)
          ? preferencesData.priorities
          : [],
      );

      setDisliked(
        Array.isArray(preferencesData.disliked) ? preferencesData.disliked : [],
      );

      setFallback(
        preferencesData.fallback === "skip_and_notify"
          ? "skip_and_notify"
          : "any_available",
      );

      setPriorityMode(
        preferencesData.priority_mode === "food_first"
          ? "food_first"
          : "self_first",
      );
    } catch (error) {
      Alert.alert(
        "خطا در دریافت اطلاعات",

        error instanceof Error ? error.message : "خطای نامشخص",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openPicker = (mode: PickerMode) => {
    setPickerMode(mode);

    setSearch("");

    setPickerVisible(true);
  };

  const addFood = (food: Food) => {
    const inPriorities = priorities.some(
      (item) => item.food_id === food.food_id,
    );

    const inDisliked = disliked.some((item) => item.food_id === food.food_id);

    if (inPriorities || inDisliked) {
      Alert.alert(
        "غذای تکراری",

        "این غذا قبلاً انتخاب شده است. ابتدا آن را از لیست قبلی حذف کنید.",
      );

      return;
    }

    if (pickerMode === "priority") {
      setPriorities((prev) => [...prev, food]);
    } else {
      setDisliked((prev) => [...prev, food]);
    }

    setPickerVisible(false);
  };

  const removePriority = (id: number) => {
    setPriorities((prev) => prev.filter((item) => item.food_id !== id));
  };

  const removeDisliked = (id: number) => {
    setDisliked((prev) => prev.filter((item) => item.food_id !== id));
  };

  const movePriority = (index: number, direction: number) => {
    const nextIndex = index + direction;

    if (nextIndex < 0 || nextIndex >= priorities.length) {
      return;
    }

    setPriorities((prev) => {
      const updated = [...prev];

      [updated[index], updated[nextIndex]] = [
        updated[nextIndex],

        updated[index],
      ];

      return updated;
    });
  };

  const savePreferences = async () => {
    if (saving) return;

    setSaving(true);

    try {
      const headers = await getHeaders();

      const body = {
        priorities: priorities.map((food) => food.food_id),
        disliked: disliked.map((food) => food.food_id),
        fallback,
        priority_mode: priorityMode,
      };

      const res = await fetch(`${API_URL}/api/self/preferences/`, {
        method: "PUT",

        headers,

        body: JSON.stringify(body),
      });

      const data = await readResponse(res);

      if (Array.isArray(data.priorities)) {
        setPriorities(data.priorities);
      }

      if (Array.isArray(data.disliked)) {
        setDisliked(data.disliked);
      }

      Alert.alert("موفق", "ترجیحات غذایی ذخیره شدند.");
    } catch (error) {
      Alert.alert(
        "خطا در ذخیره",

        error instanceof Error ? error.message : "خطای نامشخص",
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredFoods = foods.filter((food) => {
    const matchesSearch = food.name

      .toLocaleLowerCase()

      .includes(search.trim().toLocaleLowerCase());

    const alreadySelected =
      priorities.some((item) => item.food_id === food.food_id) ||
      disliked.some((item) => item.food_id === food.food_id);

    return matchesSearch && !alreadySelected;
  });

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar style="dark" />
      <PageBackground />
      <View style={styles.header}>
        <Text style={styles.title}>ترجیحات غذایی</Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="بازگشت"
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowRight size={24} color="#343D38" strokeWidth={2} />
        </TouchableOpacity>
      </View>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#12B886" />
          <Text style={styles.loadingText}>در حال دریافت ترجیحات غذایی...</Text>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.intro}>
              هر روز بالاترین اولویت منو در رزرو غذا لحاظ می‌شود.
            </Text>
            <Text style={styles.sectionTitle}>اولویت‌های من</Text>

            {priorities.map((food, index) => (
              <View key={food.food_id} style={styles.priorityCard}>
                <View style={styles.numberCircle}>
                  <Text style={styles.numberText}>
                    {(index + 1).toLocaleString("fa-IR")}
                  </Text>
                </View>
                <Text style={styles.foodName}>{food.name}</Text>
                {priorities.length > 1 && (
                  <View style={styles.moveButtons}>
                    <TouchableOpacity
                      style={styles.iconButton}
                      accessibilityRole="button"
                      accessibilityLabel={"بالا بردن اولویت " + food.name}
                      accessibilityState={{ disabled: index === 0 }}
                      disabled={index === 0}
                      onPress={() => movePriority(index, -1)}
                    >
                      <ChevronUp
                        size={22}
                        color={index === 0 ? "#C8CDC9" : GOLD_TEXT}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.iconButton}
                      accessibilityRole="button"
                      accessibilityLabel={"پایین بردن اولویت " + food.name}
                      accessibilityState={{
                        disabled: index === priorities.length - 1,
                      }}
                      disabled={index === priorities.length - 1}
                      onPress={() => movePriority(index, 1)}
                    >
                      <ChevronDown
                        size={22}
                        color={
                          index === priorities.length - 1
                            ? "#C8CDC9"
                            : GOLD_TEXT
                        }
                      />
                    </TouchableOpacity>
                  </View>
                )}
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={"حذف " + food.name}
                  onPress={() => removePriority(food.food_id)}
                  style={styles.removeButton}
                >
                  <CircleX size={20} color="#858D87" />
                </TouchableOpacity>
              </View>
            ))}

            <TouchableOpacity
              style={styles.addPriority}
              accessibilityRole="button"
              onPress={() => openPicker("priority")}
            >
              <View style={styles.numberCircle}>
                <Text style={styles.numberText}>
                  {(priorities.length + 1).toLocaleString("fa-IR")}
                </Text>
              </View>
              <Text
                style={[
                  styles.addPriorityText,
                  { flex: 1, textAlign: "right" },
                ]}
              >
                افزودن اولویت
              </Text>
              <CirclePlus size={22} color={GOLD_TEXT} />
            </TouchableOpacity>

            <Text style={styles.sectionTitle}>غذاهایی که نمی‌خورم</Text>
            <Text style={styles.sectionSubtitle}>
              این غذاها هرگز رزرو نخواهند شد.
            </Text>
            <View style={styles.chipsContainer}>
              {disliked.map((food) => (
                <TouchableOpacity
                  key={food.food_id}
                  accessibilityRole="button"
                  accessibilityLabel={"حذف از غذاهای ممنوع: " + food.name}
                  style={styles.chip}
                  hitSlop={{ top: 4, bottom: 4 }}
                  onPress={() => removeDisliked(food.food_id)}
                >
                  <Text style={styles.chipText}>{food.name}</Text>
                  <X size={14} color="#A65F63" />
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={styles.addChip}
                hitSlop={{ top: 4, bottom: 4 }}
                accessibilityRole="button"
                onPress={() => openPicker("disliked")}
              >
                <Plus size={16} color={GOLD_TEXT} />
                <Text style={styles.addPriorityText}>افزودن</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>اگر هیچ‌کدام در منو نبود</Text>
            <Choice
              selected={fallback === "any_available"}
              title="هر غذای موجود (بجز لیست سیاه)"
              onPress={() => setFallback("any_available")}
            />
            <Choice
              selected={fallback === "skip_and_notify"}
              title="رزرو نشود و اعلان بده"
              onPress={() => setFallback("skip_and_notify")}
            />

            <Text style={styles.sectionTitle}>اولویت شما برای رزرو</Text>
            <Text style={styles.sectionSubtitle}>
              وقتی هم غذای دلخواهتان و هم سلف انتخابی‌تان در دسترس باشند،
              کدام‌یک را در اولویت قرار می‌دهید؟
            </Text>
            <Choice
              selected={priorityMode === "self_first"}
              title="سلف انتخابی من"
              description="ترجیح می‌دهم از همان سلفی غذا بگیرم که انتخاب کرده‌ام."
              onPress={() => setPriorityMode("self_first")}
            />
            <Choice
              selected={priorityMode === "food_first"}
              title="غذای موردعلاقه‌ام"
              description="اگر غذای دلخواهم در سلف دیگری باشد، ترجیح می‌دهم همان غذا را انتخاب کنم."
              onPress={() => setPriorityMode("food_first")}
            />
          </ScrollView>
          <View style={styles.saveFooter}>
            <TouchableOpacity
              style={[styles.saveButton, saving && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityState={{ disabled: saving, busy: saving }}
              onPress={savePreferences}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveButtonText}>ذخیره اولویت‌ها</Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}

      <Modal
        visible={pickerVisible}
        animationType="slide"
        onRequestClose={() => setPickerVisible(false)}
      >
        <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
          <StatusBar style="dark" />
          <PageBackground />
          <View style={styles.header}>
            <Text style={styles.modalTitle}>
              {pickerMode === "priority"
                ? "انتخاب غذای دلخواه"
                : "انتخاب غذای ممنوع"}
            </Text>
            <TouchableOpacity
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="بستن فهرست"
              onPress={() => setPickerVisible(false)}
            >
              <X size={24} color="#343D38" />
            </TouchableOpacity>
          </View>

          <View style={styles.searchBox}>
            <Search size={22} color="#858D87" />
            <TextInput
              style={styles.searchInput}
              accessibilityLabel="جستجوی غذا"
              placeholder="جستجوی غذا"
              placeholderTextColor="#858D87"
              value={search}
              onChangeText={setSearch}
            />
          </View>

          <FlatList
            data={filteredFoods}
            keyExtractor={(item) => String(item.food_id)}
            contentContainerStyle={styles.foodList}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={styles.emptyText}>
                {foods.length === 0
                  ? "فهرست غذاها هنوز خالی است. ابتدا باید منوی سلف دریافت شود."
                  : "غذایی برای انتخاب پیدا نشد."}
              </Text>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.foodItem}
                accessibilityRole="button"
                onPress={() => addFood(item)}
              >
                <Text style={styles.foodItemText}>{item.name}</Text>
                <Plus size={22} color={GREEN} />
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Choice({
  selected,
  title,
  description,
  onPress,
}: {
  selected: boolean;
  title: string;
  description?: string;
  onPress: () => void;
}) {
  const Icon = selected ? CircleDot : Circle;
  return (
    <TouchableOpacity
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={[styles.option, selected && styles.selectedOption]}
      onPress={onPress}
    >
      <Icon
        size={20}
        color={selected ? PRIMARY : "#858D87"}
        strokeWidth={1.8}
      />
      <View style={styles.optionContent}>
        <Text style={styles.optionText}>{title}</Text>
        {description && (
          <Text style={styles.optionDescription}>{description}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

function PageBackground() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="foodTop" cx="0%" cy="7%" rx="78%" ry="42%">
            <Stop offset="0%" stopColor="#F2FFF6" stopOpacity={1} />
            <Stop offset="50%" stopColor="#F2FFF6" stopOpacity={1} />
            <Stop offset="75%" stopColor="#F2FFF6" stopOpacity={0.65} />
            <Stop offset="100%" stopColor="#F2FFF6" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="foodBottom" cx="90%" cy="90%" rx="120%" ry="42%">
            <Stop offset="0%" stopColor="#F8F2E9" stopOpacity={1} />
            <Stop offset="50%" stopColor="#F8F2E9" stopOpacity={1} />
            <Stop offset="75%" stopColor="#F8F2E9" stopOpacity={0.65} />
            <Stop offset="100%" stopColor="#F8F2E9" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#foodTop)" />
        <Rect width="100%" height="100%" fill="url(#foodBottom)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG, overflow: "hidden" },
  header: {
    height: 56,
    marginTop: 8,
    marginBottom: 8,
    alignItems: "center",
    justifyContent: "center",
    direction: "ltr",
  },
  backButton: {
    position: "absolute",
    right: 16,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 18,
    fontFamily: "Vazirmatn_700Bold",
    color: "#343D38",
    textAlign: "center",
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Vazirmatn_700Bold",
    color: "#343D38",
    textAlign: "center",
    marginHorizontal: 64,
  },
  content: { paddingHorizontal: 32, paddingTop: 4, paddingBottom: 24 },
  intro: {
    fontSize: 12,
    fontFamily: "Vazirmatn_400Regular",
    color: "#858D87",
    textAlign: "right",
    lineHeight: 24,
    marginHorizontal: -8,
    marginBottom: 8,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    gap: 12,
  },
  loadingText: {
    color: "#626B65",
    fontSize: 12,
    fontFamily: "Vazirmatn_400Regular",
    textAlign: "center",
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#343D38",
    textAlign: "right",
    marginTop: 24,
    marginBottom: 12,
  },
  sectionSubtitle: {
    fontSize: 11,
    fontFamily: "Vazirmatn_400Regular",
    textAlign: "right",
    color: "#858D87",
    lineHeight: 20,
    marginBottom: 12,
  },
  priorityCard: {
    minHeight: 56,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E8EBE6",
    paddingHorizontal: 10,
    paddingVertical: 5,
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  numberCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: GOLD,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: {
    fontSize: 14,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#FFFFFF",
  },
  foodName: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#343D38",
    textAlign: "right",
  },
  moveButtons: { flexDirection: "column", alignItems: "center" },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  removeButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  addPriority: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: GOLD,
    borderStyle: "dashed",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
    marginTop: 2,
  },
  addPriorityText: {
    fontSize: 13,
    fontFamily: "Vazirmatn_600SemiBold",
    color: GOLD_TEXT,
  },
  chipsContainer: {
    direction: "ltr",
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
  },
  chip: {
    minHeight: 36,
    maxWidth: "100%",
    backgroundColor: "#F8EEEE",
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  chipText: {
    fontSize: 12,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#A65F63",
    flexShrink: 1,
  },
  addChip: {
    minHeight: 36,
    borderWidth: 1,
    borderColor: GOLD,
    borderStyle: "dashed",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingHorizontal: 12,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  option: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 9,
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  selectedOption: { borderColor: PRIMARY, backgroundColor: "#FFFFFF" },
  optionContent: { flex: 1 },
  optionText: {
    fontSize: 13,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#343D38",
    textAlign: "right",
  },
  optionDescription: {
    fontSize: 12,
    fontFamily: "Vazirmatn_400Regular",
    color: "#626B65",
    textAlign: "right",
    marginTop: 4,
    lineHeight: 20,
  },
  saveFooter: {
    backgroundColor: "transparent",
    paddingHorizontal: 32,
    paddingTop: 10,
    paddingBottom: 12,
  },
  saveButton: {
    backgroundColor: PRIMARY,
    minHeight: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  saveButtonText: {
    fontSize: 14,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#FFFFFF",
  },
  searchBox: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    paddingHorizontal: 12,
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Vazirmatn_400Regular",
    textAlign: "right",
    color: "#343D38",
  },
  foodList: { padding: 16, gap: 10, paddingBottom: 24 },
  foodItem: {
    minHeight: 58,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
  },
  foodItemText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Vazirmatn_500Medium",
    color: "#343D38",
    textAlign: "right",
  },
  emptyText: {
    marginTop: 24,
    fontSize: 12,
    fontFamily: "Vazirmatn_400Regular",
    color: "#626B65",
    textAlign: "center",
    lineHeight: 20,
  },
});
