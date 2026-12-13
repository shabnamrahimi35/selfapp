import { Ionicons } from "@expo/vector-icons";

import { useCallback, useEffect, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  SafeAreaView,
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

const GREEN = "#07966c";

const GOLD = "#d5a51c";

const BG = "#faf9f5";

export default function PreferencesScreen() {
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

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={GREEN} />

          <Text style={styles.loadingText}>در حال دریافت ترجیحات غذایی...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>ترجیحات غذایی</Text>

        <Text style={styles.subtitle}>
          هر روز بالاترین اولویتی که در منو باشد رزرو می‌شود
        </Text>

        <Text style={styles.sectionTitle}>اولویت‌های من</Text>

        {priorities.map((food, index) => (
          <View key={food.food_id} style={styles.priorityCard}>
            <TouchableOpacity
              onPress={() => removePriority(food.food_id)}
              style={styles.removeButton}
            >
              <Ionicons name="close" size={25} color="#111" />
            </TouchableOpacity>

            <View style={styles.priorityContent}>
              <Text style={styles.foodName}>{food.name}</Text>

              <View style={styles.numberCircle}>
                <Text style={styles.numberText}>{index + 1}</Text>
              </View>
            </View>

            <View style={styles.moveButtons}>
              <TouchableOpacity
                disabled={index === 0}
                onPress={() => movePriority(index, -1)}
              >
                <Ionicons
                  name="chevron-up"
                  size={22}
                  color={index === 0 ? "#ccc" : GOLD}
                />
              </TouchableOpacity>

              <TouchableOpacity
                disabled={index === priorities.length - 1}
                onPress={() => movePriority(index, 1)}
              >
                <Ionicons
                  name="chevron-down"
                  size={22}
                  color={index === priorities.length - 1 ? "#ccc" : GOLD}
                />
              </TouchableOpacity>
            </View>
          </View>
        ))}

        <TouchableOpacity
          style={styles.addPriority}
          onPress={() => openPicker("priority")}
        >
          <Ionicons name="add" size={28} color={GOLD} />

          <Text style={styles.addPriorityText}>افزودن اولویت</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>غذاهایی که نمی‌خورم</Text>

        <Text style={styles.sectionSubtitle}>
          این غذاها هرگز رزرو نخواهند شد
        </Text>

        <View style={styles.chipsContainer}>
          {disliked.map((food) => (
            <TouchableOpacity
              key={food.food_id}
              style={styles.chip}
              onPress={() => removeDisliked(food.food_id)}
            >
              <Ionicons name="close" size={17} color="#a52b2b" />

              <Text style={styles.chipText}>{food.name}</Text>
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={styles.addChip}
            onPress={() => openPicker("disliked")}
          >
            <Ionicons name="add" size={20} color="#222" />

            <Text style={styles.addChipText}>افزودن</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>اگر هیچ‌کدام در منو نبود</Text>

        <TouchableOpacity
          style={[
            styles.option,

            fallback === "any_available" && styles.selectedOption,
          ]}
          onPress={() => setFallback("any_available")}
        >
          <Text style={styles.optionText}>هر غذای موجود (بجز لیست سیاه)</Text>

          <Ionicons
            name={
              fallback === "any_available"
                ? "radio-button-on"
                : "radio-button-off"
            }
            size={26}
            color={fallback === "any_available" ? "#16845d" : "#87948e"}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.option,

            fallback === "skip_and_notify" && styles.selectedOption,
          ]}
          onPress={() => setFallback("skip_and_notify")}
        >
          <Text style={styles.optionText}>رزرو نشود و اعلان بده</Text>

          <Ionicons
            name={
              fallback === "skip_and_notify"
                ? "radio-button-on"
                : "radio-button-off"
            }
            size={26}
            color={fallback === "skip_and_notify" ? "#16845d" : "#87948e"}
          />
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>اولویت شما برای رزرو</Text>

        <Text style={{ textAlign: "right", marginBottom: 12 }}>
          وقتی هم غذای دلخواهتان و هم سلف انتخابی‌تان در دسترس باشند، کدام‌یک را
          در اولویت قرار می‌دهید؟
        </Text>

        <TouchableOpacity
          style={[
            styles.option,
            priorityMode === "self_first" && styles.selectedOption,
          ]}
          onPress={() => setPriorityMode("self_first")}
        >
          <View style={styles.optionContent}>
            <Text style={styles.optionText}>سلف انتخابی من</Text>
            <Text style={styles.optionDescription}>
              ترجیح می‌دهم از همان سلفی غذا بگیرم که انتخاب کرده‌ام.
            </Text>
          </View>

          <Ionicons
            name={
              priorityMode === "self_first"
                ? "radio-button-on"
                : "radio-button-off"
            }
            size={26}
            color={priorityMode === "self_first" ? "#16845d" : "#87948e"}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.option,
            priorityMode === "food_first" && styles.selectedOption,
          ]}
          onPress={() => setPriorityMode("food_first")}
        >
          <View style={styles.optionContent}>
            <Text style={styles.optionText}>غذای موردعلاقه‌ام</Text>
            <Text style={styles.optionDescription}>
              اگر غذای دلخواهم در سلف دیگری باشد، ترجیح می‌دهم همان غذا را
              انتخاب کنم.
            </Text>
          </View>

          <Ionicons
            name={
              priorityMode === "food_first"
                ? "radio-button-on"
                : "radio-button-off"
            }
            size={26}
            color={priorityMode === "food_first" ? "#16845d" : "#87948e"}
          />
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.saveFooter}>
        <TouchableOpacity
          style={styles.saveButton}
          onPress={savePreferences}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>ذخیره اولویت‌ها</Text>
          )}
        </TouchableOpacity>
      </View>

      <Modal
        visible={pickerVisible}
        animationType="slide"
        onRequestClose={() => setPickerVisible(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setPickerVisible(false)}>
              <Ionicons name="close-circle-outline" size={35} color="#111" />
            </TouchableOpacity>

            <Text style={styles.modalTitle}>
              {pickerMode === "priority"
                ? "انتخاب غذا برای هر اولویت"
                : "انتخاب غذای ممنوع"}
            </Text>
          </View>

          <View style={styles.searchBox}>
            <TextInput
              style={styles.searchInput}
              placeholder="جستجوی غذا"
              placeholderTextColor="#67756f"
              value={search}
              onChangeText={setSearch}
            />

            <Ionicons name="search" size={26} color="#111" />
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
                onPress={() => addFood(item)}
              >
                <Ionicons name="add" size={30} color="#111" />

                <Text style={styles.foodItemText}>{item.name}</Text>
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,

    backgroundColor: BG,
  },

  content: {
    paddingHorizontal: 22,

    paddingTop: 30,

    paddingBottom: 24,
  },

  center: {
    flex: 1,

    alignItems: "center",

    justifyContent: "center",
  },

  loadingText: {
    marginTop: 16,

    color: "#555",
  },

  title: {
    fontSize: 28,

    fontWeight: "800",

    textAlign: "center",

    color: "#182126",
  },

  subtitle: {
    marginTop: 12,

    marginBottom: 26,

    fontSize: 15,

    color: "#6b7280",

    textAlign: "center",
  },

  sectionTitle: {
    fontSize: 20,

    fontWeight: "700",

    textAlign: "right",

    color: "#172126",

    marginTop: 24,

    marginBottom: 15,
  },

  sectionSubtitle: {
    textAlign: "right",

    color: "#6b7280",

    marginBottom: 16,
  },

  priorityCard: {
    minHeight: 80,

    backgroundColor: "#fff",

    borderRadius: 17,

    marginBottom: 12,

    paddingHorizontal: 15,

    flexDirection: "row",

    alignItems: "center",

    borderWidth: 1,

    borderColor: "#e8e4d9",

    elevation: 2,
  },

  removeButton: {
    padding: 8,
  },

  priorityContent: {
    flex: 1,

    flexDirection: "row",

    justifyContent: "flex-end",

    alignItems: "center",

    gap: 12,
  },

  foodName: {
    fontSize: 17,

    color: "#171717",

    fontWeight: "600",

    textAlign: "right",

    flexShrink: 1,
  },

  numberCircle: {
    width: 37,

    height: 37,

    borderRadius: 19,

    backgroundColor: "#f0cb5b",

    alignItems: "center",

    justifyContent: "center",
  },

  numberText: {
    color: "#fff",

    fontSize: 19,

    fontWeight: "800",
  },

  moveButtons: {
    marginLeft: 8,

    gap: 5,
  },

  addPriority: {
    minHeight: 76,

    borderWidth: 1.5,

    borderStyle: "dashed",

    borderColor: "#d7b94d",

    borderRadius: 17,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-around",

    marginTop: 4,

    marginBottom: 12,
  },

  addPriorityText: {
    fontSize: 19,

    color: GOLD,

    fontWeight: "700",
  },

  chipsContainer: {
    flexDirection: "row-reverse",

    flexWrap: "wrap",

    gap: 10,

    marginBottom: 25,
  },

  chip: {
    backgroundColor: "#fce7e7",

    borderRadius: 25,

    paddingHorizontal: 13,

    paddingVertical: 9,

    flexDirection: "row",

    alignItems: "center",

    gap: 7,
  },

  chipText: {
    color: "#a52b2b",

    fontWeight: "700",

    fontSize: 15,
  },

  addChip: {
    borderWidth: 1,

    borderStyle: "dashed",

    borderRadius: 25,

    paddingHorizontal: 15,

    paddingVertical: 9,

    flexDirection: "row",

    alignItems: "center",

    gap: 6,
  },

  addChipText: {
    fontSize: 15,

    fontWeight: "600",
  },

  option: {
    minHeight: 65,

    borderWidth: 1,

    borderColor: "#d4dfda",

    borderRadius: 14,

    paddingHorizontal: 15,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "flex-end",

    gap: 12,

    marginBottom: 12,

    backgroundColor: "#fff",
  },

  selectedOption: {
    borderWidth: 2,

    borderColor: "#16845d",

    backgroundColor: "#f4f8f5",
  },

  optionText: {
    fontSize: 15,

    color: "#111",

    fontWeight: "600",

    textAlign: "right",

    flexShrink: 1,
  },

  optionContent: {
    flex: 1,
  },

  optionDescription: {
    fontSize: 12,
    color: "#6b7280",
    textAlign: "right",
    marginTop: 5,
    lineHeight: 19,
  },

  saveFooter: {
    backgroundColor: BG,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: "#e8e4d9",
  },
  saveButton: {
    backgroundColor: GREEN,

    height: 66,

    borderRadius: 17,

    alignItems: "center",

    justifyContent: "center",
  },

  saveButtonText: {
    color: "#fff",

    fontSize: 21,

    fontWeight: "800",
  },

  modalContainer: {
    flex: 1,

    backgroundColor: "#fff",
  },

  modalHeader: {
    flexDirection: "row",

    justifyContent: "space-between",

    alignItems: "center",

    paddingHorizontal: 24,

    paddingTop: 30,

    paddingBottom: 25,
  },

  modalTitle: {
    fontSize: 22,

    fontWeight: "800",

    color: "#172126",

    textAlign: "right",

    flex: 1,

    marginLeft: 15,
  },

  searchBox: {
    height: 64,

    borderWidth: 1.5,

    borderColor: "#d5e3d9",

    borderRadius: 18,

    marginHorizontal: 22,

    paddingHorizontal: 20,

    flexDirection: "row",

    alignItems: "center",
  },

  searchInput: {
    flex: 1,

    fontSize: 18,

    textAlign: "right",

    color: "#111",
  },

  foodList: {
    paddingHorizontal: 22,

    paddingTop: 30,

    paddingBottom: 50,
  },

  foodItem: {
    height: 76,

    backgroundColor: "#f3f8f4",

    borderRadius: 17,

    paddingHorizontal: 22,

    marginBottom: 12,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",
  },

  foodItemText: {
    fontSize: 19,

    fontWeight: "700",

    color: "#111",

    textAlign: "right",
  },

  emptyText: {
    textAlign: "center",

    color: "#6b7280",

    marginTop: 45,

    fontSize: 16,

    lineHeight: 27,
  },
});
