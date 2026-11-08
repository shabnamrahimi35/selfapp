import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { setSeenWelcome } from "../auth";

type IconName = keyof typeof Ionicons.glyphMap;

// متن‌ها نمونه‌اند؛ بعداً با متن طراح عوض می‌شوند
const SLIDES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "restaurant-outline",
    title: "به برنامه رزرو اتومات غذای سلف خوش اومذید.",
    text: "رزرو غذای خود را به ما بسپارید.",
  },
  {
    icon: "calendar-outline",
    title: "لیست غذاها را ببینید",
    text: "لیست غذاها را ببینید و غذای مورد علاقه خود را انتخاب کنید.",
  },
  {
    icon: "checkmark-done-outline",
    title: "رزرو اتوماتیک",
    text: "رزرو شما ثبت می‌شود و هر وقت خواستید می‌توانید آن را لغو کنید.",
  },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const [page, setPage] = useState(0);
  const isLast = page === SLIDES.length - 1;
  const slide = SLIDES[page];

  const finish = async () => {
    try {
      await setSeenWelcome();
    } catch (e) {
      // اگر ذخیره نشد، فقط دفعه‌ی بعد دوباره ولکام نشان داده می‌شود
    }
    router.replace("/login");
  };

  const next = () => {
    if (isLast) {
      finish();
    } else {
      setPage(page + 1);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.top}>
        <View style={styles.iconCircle}>
          <Ionicons name={slide.icon} size={80} color="#fff" />
        </View>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.text}>{slide.text}</Text>
      </View>

      <View style={styles.bottom}>
        <View style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i === page && styles.dotActive]}
            />
          ))}
        </View>

        <TouchableOpacity style={styles.button} onPress={next}>
          <Text style={styles.buttonText}>{isLast ? "شروع" : "بعدی"}</Text>
        </TouchableOpacity>

        {!isLast ? (
          <TouchableOpacity onPress={finish}>
            <Text style={styles.skip}>رد کردن</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ height: 22 }} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#ecfdf5",
    paddingHorizontal: 28,
    paddingTop: 90,
    paddingBottom: 48,
    justifyContent: "space-between",
  },
  top: { alignItems: "center" },
  iconCircle: {
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: "#10b981",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#042f2c",
    textAlign: "center",
    marginBottom: 14,
  },
  text: {
    fontSize: 16,
    color: "#374151",
    textAlign: "center",
    lineHeight: 28,
  },
  bottom: { alignItems: "center" },
  dots: { flexDirection: "row", gap: 8, marginBottom: 28 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#a7f3d0",
  },
  dotActive: { width: 28, backgroundColor: "#10b981" },
  button: {
    alignSelf: "stretch",
    height: 56,
    backgroundColor: "#10b981",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  buttonText: { fontSize: 20, fontWeight: "700", color: "#000" },
  skip: { fontSize: 16, fontWeight: "600", color: "#047857" },
});
