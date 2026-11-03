import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { API_URL } from "../config";

type IconName = keyof typeof Ionicons.glyphMap;

const FIELDS: {
  key: string;
  label: string;
  placeholder: string;
  icon: IconName;
  keyboardType?: "default" | "email-address" | "phone-pad";
  secure?: boolean;
}[] = [
  {
    key: "first_name",
    label: "نام",
    placeholder: "نام را وارد کنید",
    icon: "person-outline",
  },
  {
    key: "last_name",
    label: "نام خانوادگی",
    placeholder: "نام خانوادگی را وارد کنید",
    icon: "person-outline",
  },
  {
    key: "username",
    label: "نام کاربری",
    placeholder: "نام کاربری را وارد کنید",
    icon: "at-outline",
  },
  {
    key: "email",
    label: "ایمیل",
    placeholder: "ایمیل را وارد کنید",
    icon: "mail-outline",
    keyboardType: "email-address",
  },
  {
    key: "phone_number",
    label: "شماره تلفن",
    placeholder: "شماره تلفن را وارد کنید",
    icon: "call-outline",
    keyboardType: "phone-pad",
  },
  {
    key: "password",
    label: "رمز عبور",
    placeholder: "رمز را وارد کنید",
    icon: "lock-closed-outline",
    secure: true,
  },
  {
    key: "confirm_password",
    label: "تکرار رمز عبور",
    placeholder: "رمز را دوباره وارد کنید",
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
    // بررسی ساده قبل از فرستادن به سرور
    for (const f of FIELDS) {
      if (!form[f.key]?.trim()) {
        Alert.alert("خطا", `فیلد «${f.label}» را پر کنید`);
        return;
      }
    }
    if (form.password !== form.confirm_password) {
      Alert.alert("خطا", "رمز عبور و تکرار آن یکسان نیست");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/accounts/api/register/`, {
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
          { text: "باشه", onPress: () => router.replace("/") },
        ]);
      } else if (Array.isArray(data.errors) && data.errors.length > 0) {
        Alert.alert("خطا", data.errors.join("\n"));
      } else {
        Alert.alert("خطا", data.error || "ثبت نام ناموفق بود");
      }
    } catch (e) {
      Alert.alert("خطا", "اتصال به سرور برقرار نشد");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#ecfdf5" }}
      behavior="padding"
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>ثبت نام</Text>
          <Text style={styles.subtitle}>اطلاعات خود را وارد کنید</Text>
        </View>

        <View style={styles.form}>
          {FIELDS.map((f) => (
            <View key={f.key} style={styles.inputBox}>
              <Ionicons name={f.icon} size={24} color="#1f2937" />
              <View style={styles.inputContent}>
                <Text style={styles.label}>{f.label}</Text>
                <TextInput
                  style={styles.input}
                  placeholder={f.placeholder}
                  placeholderTextColor="#6b7280"
                  value={form[f.key] ?? ""}
                  onChangeText={(v) => setValue(f.key, v)}
                  autoCapitalize="none"
                  keyboardType={f.keyboardType ?? "default"}
                  secureTextEntry={f.secure}
                />
              </View>
            </View>
          ))}

          <TouchableOpacity
            style={styles.button}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#042f2c" />
            ) : (
              <Text style={styles.buttonText}>ثبت نام</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.backText}>
              حساب کاربری دارید؟ <Text style={styles.link}>وارد شوید</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingBottom: 100 },
  header: {
    backgroundColor: "#10b981",
    paddingTop: 60,
    paddingBottom: 30,
    alignItems: "center",
    borderBottomLeftRadius: 80,
    borderBottomRightRadius: 80,
    marginBottom: 24,
  },
  title: { fontSize: 22, fontWeight: "700", color: "#042f2c", marginBottom: 6 },
  subtitle: { fontSize: 15, color: "#042f2c" },
  form: { paddingHorizontal: 24 },
  inputBox: {
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: "#1f2937",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  inputContent: { flex: 1 },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1f2937",
    textAlign: "right",
  },
  input: { fontSize: 15, color: "#374151", textAlign: "right", padding: 0 },
  button: {
    height: 52,
    backgroundColor: "#10b981",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    marginBottom: 20,
  },
  buttonText: { fontSize: 18, fontWeight: "700", color: "#042f2c" },
  backText: {
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  link: { color: "#065f46" },
});
