import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { CalendarDays, ChevronLeft, Utensils } from "lucide-react-native";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

export default function PreferencesScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient
              id="preferencesTop"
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
              id="preferencesBottom"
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
          <Rect width="100%" height="100%" fill="url(#preferencesTop)" />
          <Rect width="100%" height="100%" fill="url(#preferencesBottom)" />
        </Svg>
      </View>
      <View style={styles.header}>
        <Text style={styles.title}>ترجیحات من</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.75}
          accessibilityRole="button"
          onPress={() => router.push("/(tabs)/preferences/food-preferences")}
        >
          <Utensils size={24} color="#438A70" strokeWidth={2} />
          <View style={styles.info}>
            <Text style={styles.cardTitle}>اولویت‌های من</Text>
            <Text style={styles.subtitle}>
              مدیریت ترجیحات و اولویت‌های غذایی
            </Text>
          </View>
          <ChevronLeft size={22} color="#858D87" strokeWidth={2} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.75}
          accessibilityRole="button"
          onPress={() => router.push("/(tabs)/preferences/schedule")}
        >
          <CalendarDays size={24} color="#827553" strokeWidth={2} />
          <View style={styles.info}>
            <Text style={styles.cardTitle}>برنامه هفتگی رزرو</Text>
            <Text style={styles.subtitle}>انتخاب روزها، وعده‌ها و سلف</Text>
          </View>
          <ChevronLeft size={22} color="#858D87" strokeWidth={2} />
        </TouchableOpacity>
      </ScrollView>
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
  title: {
    fontSize: 18,
    fontFamily: "Vazirmatn_700Bold",
    color: "#343D38",
    textAlign: "center",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    minHeight: 84,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "#E8EBE6",
  },
  info: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 14,
    fontFamily: "Vazirmatn_600SemiBold",
    textAlign: "right",
    color: "#343D38",
  },
  subtitle: {
    fontSize: 12,
    fontFamily: "Vazirmatn_400Regular",
    color: "#626B65",
    textAlign: "right",
    marginTop: 4,
    lineHeight: 20,
  },
});
