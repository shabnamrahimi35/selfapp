import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { getToken, setSeenWelcome } from "../auth";

type IconName = keyof typeof Ionicons.glyphMap;

const GREEN = "#10B981";

const SLIDES: {
  icon: IconName;
  title: string;
  text: string;
}[] = [
  {
    icon: "restaurant-outline",
    title: "به رزرو اتوماتیک سلف خوش آمدید!",
    text: "رزرو غذای خود را به ما بسپارید",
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
    } catch (error) {
      console.log("Welcome save error:", error);
    }

    const token = await getToken();

    router.replace(token ? "/home" : "/login");
  };

  const next = () => {
    if (isLast) {
      void finish();
    } else {
      setPage((current) => current + 1);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Ionicons name={slide.icon} size={100} color="#FFFFFF" />
        </View>

        <Text style={styles.title}>{slide.title}</Text>

        <Text style={styles.description}>{slide.text}</Text>
      </View>

      <View style={styles.bottom}>
        <View style={styles.dots}>
          {SLIDES.map((_, index) => (
            <View
              key={index}
              style={[styles.dot, index === page && styles.activeDot]}
            />
          ))}
        </View>

        <TouchableOpacity
          style={styles.button}
          onPress={next}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>{isLast ? "شروع" : "بعدی"}</Text>
        </TouchableOpacity>

        {!isLast ? (
          <TouchableOpacity
            onPress={() => void finish()}
            style={styles.skipButton}
          >
            <Text style={styles.skipText}>رد کردن</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.skipPlaceholder} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 26,
    paddingTop: 35,
    paddingBottom: 30,
  },

  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 40,
  },

  iconCircle: {
    width: 205,
    height: 205,
    borderRadius: 103,
    backgroundColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 65,
  },

  title: {
    fontSize: 25,
    fontWeight: "800",
    color: "#000000",
    textAlign: "center",
    lineHeight: 42,
    marginBottom: 15,
  },

  description: {
    fontSize: 18,
    color: "#111111",
    textAlign: "center",
    lineHeight: 32,
    paddingHorizontal: 4,
  },

  bottom: {
    alignItems: "center",
  },

  dots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 32,
  },

  dot: {
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: "#BDF5E5",
  },

  activeDot: {
    width: 52,
    height: 17,
    borderRadius: 9,
    backgroundColor: "#42DDB1",
  },

  button: {
    width: "100%",
    height: 66,
    backgroundColor: GREEN,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  buttonText: {
    fontSize: 24,
    fontWeight: "800",
    color: "#000000",
  },

  skipButton: {
    marginTop: 25,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },

  skipText: {
    fontSize: 21,
    fontWeight: "700",
    color: GREEN,
  },

  skipPlaceholder: {
    height: 75,
  },
});
