import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, Ellipse } from "react-native-svg";

import { API_URL } from "../config";

const MINT = "#e8f5ec";
const ELLIPSE_H = 140;
const YELLOW = "#f2cf66";
const YELLOW_BORDER = "#efd98a";

const DEFAULT_MESSAGE =
  "اگر این ایمیل ثبت شده باشد، لینک بازیابی برای شما ارسال شده است.";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);

  const handleSend = async () => {
    if (!email.trim()) {
      Alert.alert("خطا", "ایمیل را وارد کنید");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/auth/forgot-password/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
        }),
      });

      // جلوگیری از خطا در صورت دریافت پاسخ غیر JSON
      let data: any = {};

      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (res.ok) {
        setMessage(data.detail || DEFAULT_MESSAGE);
        setSent(true);
      } else {
        const emailError = data.email;

        const errorMessage = Array.isArray(emailError)
          ? emailError.join("\n")
          : typeof emailError === "string"
            ? emailError
            : data.detail || "ارسال ناموفق بود";

        Alert.alert("خطا", errorMessage);
      }
    } catch (e) {
      Alert.alert("خطا", "اتصال به سرور برقرار نشد");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* دایره سبز کم‌رنگ بالا چپ */}
      <Svg
        width={160}
        height={150}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
        }}
        pointerEvents="none"
      >
        <Circle cx={19} cy={9} r={136} fill={MINT} />
      </Svg>

      {/* بیضی سبز کم‌رنگ پایین */}
      <Svg
        width={width}
        height={ELLIPSE_H}
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
        }}
        pointerEvents="none"
      >
        <Ellipse
          cx={width / 2}
          cy={ELLIPSE_H + 20}
          rx={width * 0.8}
          ry={ELLIPSE_H + 20}
          fill={MINT}
        />
      </Svg>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            style={styles.backArrow}
            onPress={() => router.back()}
            hitSlop={{
              top: 12,
              bottom: 12,
              left: 12,
              right: 12,
            }}
          >
            <Ionicons name="arrow-forward-outline" size={28} color="#111" />
          </TouchableOpacity>

          <View style={styles.iconBox}>
            <Ionicons
              name={sent ? "mail-open-outline" : "lock-open-outline"}
              size={46}
              color="#111"
            />
          </View>

          <Text style={styles.title}>
            {sent ? "ایمیل ارسال شد" : "بازیابی رمز عبور"}
          </Text>

          <Text style={styles.subtitle}>
            {sent
              ? message
              : "برای دریافت لینک بازیابی ایمیل خود را وارد کنید."}
          </Text>

          {sent ? (
            <>
              <View style={styles.noteCard}>
                <Text style={styles.noteText}>
                  لینک بازیابی فقط 10 دقیقه اعتبار دارد. اگر ایمیلی ندیدید،
                  پوشه‌ی هرزنامه (Spam) را هم نگاه کنید. بعد از باز کردن لینک،
                  رمز جدید را در مرورگر وارد می‌کنید و سپس با رمز جدید در اپ
                  وارد می‌شوید.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.button}
                onPress={() => router.back()}
              >
                <Text style={styles.buttonText}>بازگشت به ورود</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.label}>آدرس ایمیل</Text>

              <View style={styles.inputBox}>
                <Ionicons name="mail-outline" size={26} color="#111" />

                <TextInput
                  style={styles.input}
                  placeholder="name.lname@...."
                  placeholderTextColor="#6b7280"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                />
              </View>

              <TouchableOpacity
                style={styles.button}
                onPress={handleSend}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <Text style={styles.buttonText}>ارسال لینک بازیابی</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.retryWrap}>
        {sent ? (
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => setSent(false)}
          >
            <Text style={styles.backLinkText}>
              ایمیل را اشتباه وارد کردید؟{" "}
              <Text style={styles.retryText}>تلاش دوباره</Text>
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backLinkText}>بازگشت به ورود</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9f9f9",
  },

  scroll: {
    flexGrow: 1,
    paddingHorizontal: 30,
    paddingTop: 40,
    paddingBottom: 190,
  },

  backArrow: {
    alignSelf: "flex-end",
  },

  iconBox: {
    alignSelf: "flex-end",
    width: 100,
    height: 100,
    borderRadius: 22,
    backgroundColor: YELLOW,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 27,
  },

  title: {
    marginTop: 43,
    fontSize: 28,
    fontWeight: "500",
    color: "#1f2937",
    textAlign: "right",
  },

  subtitle: {
    marginTop: 11,
    fontSize: 17,
    color: "#111",
    textAlign: "right",
    lineHeight: 26,
  },

  label: {
    marginTop: 100,
    fontSize: 16,
    color: "#111",
    textAlign: "right",
  },

  inputBox: {
    marginTop: 17,
    height: 70,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: YELLOW_BORDER,
    borderRadius: 20,
    paddingHorizontal: 24,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 14,
  },

  input: {
    flex: 1,
    fontSize: 16,
    color: "#111",
    textAlign: "left",
    padding: 0,
    marginLeft: 10,
  },

  noteCard: {
    marginTop: 40,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: YELLOW_BORDER,
    borderRadius: 20,
    padding: 20,
  },

  noteText: {
    fontSize: 15,
    color: "#4b5563",
    textAlign: "right",
    lineHeight: 26,
  },

  button: {
    marginTop: 42,
    height: 70,
    backgroundColor: "#10b981",
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },

  buttonText: {
    fontSize: 22,
    fontWeight: "700",
    color: "#000",
  },

  pill: {
    alignSelf: "center",
    backgroundColor: "rgba(255,255,255,0.6)",
    borderRadius: 30,
    paddingVertical: 8,
    paddingHorizontal: 24,
  },

  backLink: {
    alignSelf: "center",
    marginTop: 22,
    padding: 8,
  },

  retryWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: ELLIPSE_H,
    paddingBottom: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  retryButton: {
    padding: 8,
  },

  retryText: {
    color: "#047857",
    fontWeight: "700",
  },

  backLinkText: {
    fontSize: 17,
    color: "#111",
  },
});
