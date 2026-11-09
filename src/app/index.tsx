import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, Text, View } from "react-native";

import { getToken, hasSeenWelcome } from "../auth";

const MIN_SHOW_MS = 2200; // حداقل زمان نمایش اسپلش (میلی‌ثانیه)

// این صفحه اولین صفحه‌ی اپ است: لوگو را نشان می‌دهد و بعد کاربر را به
// صفحه‌ی درست می‌فرستد (ولکام / ورود / صفحه‌ی اصلی).
export default function SplashScreen() {
  const router = useRouter();
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 700,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 6,
        useNativeDriver: true,
      }),
    ]).start();

    const startedAt = Date.now();
    let cancelled = false;

    const decide = async () => {
      let seen = false;
      let token: string | null = null;
      try {
        [seen, token] = await Promise.all([hasSeenWelcome(), getToken()]);
      } catch (e) {
        // اگر خواندن اطلاعات گوشی خطا داد، کاربر را به ورود می‌بریم
      }

      const remaining = Math.max(0, MIN_SHOW_MS - (Date.now() - startedAt));
      await new Promise((resolve) => setTimeout(resolve, remaining));
      if (cancelled) return;

      if (true) {
        router.replace("/welcome");
      } else {
      }
    };

    decide();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <View style={styles.container}>
      <Animated.View
        style={[styles.center, { opacity, transform: [{ scale }] }]}
      >
        <View style={styles.logoCircle}>
          <Image
            source={require("../../assets/images/logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.title}>رزرو اتوماتیک غذای سلف</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#10b981",
    alignItems: "center",
    justifyContent: "center",
  },
  center: { alignItems: "center" },
  logoCircle: {
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 24,
  },
  logo: { width: "85%", height: "85%" },
  title: { fontSize: 22, fontWeight: "600", color: "#000" },
});
