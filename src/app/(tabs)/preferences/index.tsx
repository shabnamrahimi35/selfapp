import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function PreferencesScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>ترجیحات من</Text>
      </View>
      <View style={styles.content}>
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/(tabs)/preferences/food-preferences")}
        >
          <Ionicons name="chevron-back" size={22} color="#777" />
          <View style={styles.info}>
            <Text style={styles.cardTitle}>اولویت‌های من</Text>
            <Text style={styles.subtitle}>
              مدیریت ترجیحات و اولویت‌های غذایی
            </Text>
          </View>
          <Ionicons name="restaurant-outline" size={30} color="#172126" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/(tabs)/preferences/schedule")}
        >
          <Ionicons name="chevron-back" size={22} color="#777" />
          <View style={styles.info}>
            <Text style={styles.cardTitle}>برنامه هفتگی رزرو</Text>
            <Text style={styles.subtitle}>انتخاب روزها، وعده‌ها و سلف</Text>
          </View>
          <Ionicons name="calendar-outline" size={30} color="#172126" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#faf7ed" },
  header: {
    height: 85,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 24, fontWeight: "800", color: "#172126" },
  content: { paddingHorizontal: 26, paddingTop: 48 },
  card: {
    minHeight: 105,
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "#eee",
    elevation: 3,
  },
  info: { flex: 1 },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "right",
    color: "#172126",
  },
  subtitle: {
    fontSize: 13,
    textAlign: "right",
    color: "#6b7280",
    marginTop: 6,
  },
});
