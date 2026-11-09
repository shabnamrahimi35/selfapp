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

type IconName = keyof typeof Ionicons.glyphMap;

// فیلدها طبق بک‌اند هستند (شماره تلفن در طرح نبود ولی بک‌اند آن را اجباری می‌خواهد).
const FIELDS: {
  key: string;
  placeholder: string;
  icon: IconName;
  keyboardType?: "default" | "email-address" | "phone-pad";
  secure?: boolean;
}[] = [
  { key: "first_name", placeholder: "نام", icon: "person-outline" },
  { key: "last_name", placeholder: "نام خانوادگی", icon: "person-outline" },
  { key: "username", placeholder: "نام کاربری", icon: "person-outline" },
  {
    key: "email",
    placeholder: "آدرس ایمیل",
    icon: "mail-outline",
    keyboardType: "email-address",
  },
  {
    key: "phone_number",
    placeholder: "شماره تلفن",
    icon: "call-outline",
    keyboardType: "phone-pad",
  },
  {
    key: "password",
    placeholder: "رمز عبور",
    icon: "lock-closed-outline",
    secure: true,
  },
  {
    key: "confirm_password",
    placeholder: "تکرار رمز عبور",
    icon: "lock-closed-outline",
    secure: true,
  },
];

export default function RegisterScreen() {
  const router = useRouter();
  const [form, setForm] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const setValue = (key: string, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleRegister = async () => {
    for (const f of FIELDS) {
      if (!form[f.key]?.trim()) {
        Alert.alert("خطا", `فیلد «${f.placeholder}» را پر کنید`);
        return;
      }
    }
    if (form.password !== form.confirm_password) {
      Alert.alert("خطا", "رمز عبور و تکرار آن یکسان نیست");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/register/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      // اگر سرور جواب JSON نداد (مثلاً خطای ۵۰۰ یا ۴۰۴) برنامه نباید خراب شود
      let data: any = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (res.ok) {
        Alert.alert("ثبت نام موفق", "حالا می‌توانید وارد شوید", [
          { text: "باشه", onPress: () => router.replace("/login") },
        ]);
      } else if (Array.isArray(data.errors) && data.errors.length > 0) {
        Alert.alert("خطا", data.errors.join("\n"));
      } else {
        console.log("Register error:", res.status, data);

        const errorMessage = Object.entries(data)
          .map(([field, errors]) => {
            const message = Array.isArray(errors)
              ? errors.join("\n")
              : String(errors);

            return `${field}: ${message}`;
          })
          .join("\n");

        Alert.alert("خطای ثبت‌نام", errorMessage || `خطای سرور: ${res.status}`);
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
            title="ایجاد حساب کاربری"
            subtitle="برای رزرو خودکار غذای سلف ثبت نام کنید"
            curve={30}
          />

          <View style={styles.form}>
            {FIELDS.map((f) => (
              <View key={f.key} style={styles.inputBox}>
                <Ionicons name={f.icon} size={26} color="#111" />
                <TextInput
                  style={styles.input}
                  placeholder={f.placeholder}
                  placeholderTextColor="#374151"
                  value={form[f.key] ?? ""}
                  onChangeText={(v) => setValue(f.key, v)}
                  autoCapitalize="none"
                  keyboardType={f.keyboardType ?? "default"}
                  secureTextEntry={f.secure}
                />
              </View>
            ))}

            <TouchableOpacity
              style={styles.button}
              onPress={handleRegister}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#000" />
              ) : (
                <Text style={styles.buttonText}>ایجاد حساب</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.pill} onPress={() => router.back()}>
              <Text style={styles.pillText}>
                حساب کاربری دارید؟ <Text style={styles.link}>وارد شوید</Text>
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
