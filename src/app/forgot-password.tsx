import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import AuthHeader from "../components/AuthHeader";
import { API_URL } from "../config";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    if (!email.trim()) {
      Alert.alert("خطا", "ایمیل را وارد کنید");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/accounts/api/forgot-password/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      // اگر سرور جواب JSON نداد (مثلاً خطای ۵۰۰ یا ۴۰۴) برنامه نباید خراب شود
      let data: any = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (res.ok) {
        Alert.alert(
          "ارسال شد",
          data.message ||
            "اگر این ایمیل ثبت شده باشد، لینک بازیابی برایتان ارسال شد",
          [{ text: "باشه", onPress: () => router.back() }],
        );
      } else {
        Alert.alert("خطا", data.error || "ارسال ناموفق بود");
      }
    } catch (e) {
      Alert.alert("خطا", "اتصال به سرور برقرار نشد");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground
      source={require("../../assets/images/campus.png")}
      style={styles.bg}
      resizeMode="cover"
    >
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <AuthHeader
            title="فراموشی رمز عبور"
            subtitle="ایمیل خود را وارد کنید تا لینک بازیابی ارسال شود"
            curve={30}
          />

          <View style={styles.form}>
            <View style={styles.inputBox}>
              <Ionicons name="mail-outline" size={26} color="#111" />
              <TextInput
                style={styles.input}
                placeholder="آدرس ایمیل"
                placeholderTextColor="#374151"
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

            <TouchableOpacity style={styles.pill} onPress={() => router.back()}>
              <Text style={styles.pillText}>
                <Text style={styles.link}>بازگشت به ورود</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 80 },
  form: { paddingHorizontal: 26, paddingTop: 21 },
  inputBox: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 16,
    height: 57,
    paddingHorizontal: 22,
    marginBottom: 14,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 16,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "#111",
    textAlign: "right",
    padding: 0,
  },
  button: {
    height: 56,
    backgroundColor: "#10b981",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    marginBottom: 20,
  },
  buttonText: { fontSize: 20, fontWeight: "700", color: "#000" },
  pill: {
    alignSelf: "center",
    backgroundColor: "rgba(255,255,255,0.6)",
    borderRadius: 30,
    paddingVertical: 8,
    paddingHorizontal: 24,
  },
  pillText: { fontSize: 18, fontWeight: "500", color: "#000" },
  link: { color: "#047857" },
});
