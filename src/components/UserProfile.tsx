import { ArrowRight, Eye, EyeOff } from "lucide-react-native";
import { StatusBar } from "expo-status-bar";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { clearLogin, getToken, saveLogin } from "../auth";
import { API_URL } from "../config";

type Account = {
  first_name: string;
  last_name: string;
  username: string;
  email: string;
  phone_number: string;
};
const fields = [
  ["first_name", "نام"],
  ["last_name", "نام خانوادگی"],
  ["username", "نام کاربری"],
  ["email", "ایمیل"],
  ["phone_number", "شماره موبایل"],
] as const;
const empty: Account = {
  first_name: "",
  last_name: "",
  username: "",
  email: "",
  phone_number: "",
};

export default function UserProfile({
  onBack,
  mode = "info",
}: {
  onBack: () => void;
  mode?: "info" | "password";
}) {
  const router = useRouter();
  const [account, setAccount] = useState<Account>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const loadId = useRef(0);
  const [passwords, setPasswords] = useState(["", "", ""]);
  const [visible, setVisible] = useState([false, false, false]);

  async function request(path: string, method = "GET", body?: object) {
    const token = await getToken();
    if (!token) {
      router.replace("/login");
      throw new Error("ابتدا وارد حساب شوید.");
    }
    const res = await fetch(`${API_URL}/api/auth/${path}/`, {
      method,
      headers: {
        Authorization: `Token ${token}`,
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await res.json().catch(() => null);
    if (res.status === 401) {
      await clearLogin();
      router.replace("/login");
      throw new Error("نشست شما پایان یافته است.");
    }
    if (!res.ok) {
      const message =
        data && typeof data === "object"
          ? Object.values(data)
              .flat()
              .filter((v) => typeof v === "string")
              .join("\n")
          : "";
      throw new Error(message || "درخواست ناموفق بود.");
    }
    return data;
  }
  function apply(data: Account) {
    if (!data || typeof data.username !== "string")
      throw new Error("اطلاعات حساب نامعتبر است.");
    setAccount({
      first_name: data.first_name ?? "",
      last_name: data.last_name ?? "",
      username: data.username,
      email: data.email ?? "",
      phone_number: data.phone_number ?? "",
    });
  }
  async function load() {
    const id = ++loadId.current;
    setLoading(true);
    setError("");
    try {
      const data = await request("account");
      if (id === loadId.current) apply(data);
    } catch (e) {
      if (id === loadId.current)
        setError(e instanceof Error ? e.message : "خطای ارتباط");
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }
  useEffect(() => {
    void load();
    return () => {
      loadId.current += 1;
    };
  }, []);
  async function save() {
    setBusy(true);
    try {
      const { username, ...body } = account;
      apply(await request("account", "PATCH", body));
      Alert.alert("موفق", "اطلاعات ذخیره شد.");
    } catch (e) {
      Alert.alert("خطا", e instanceof Error ? e.message : "ذخیره ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }
  async function changePassword() {
    const [old_password, new_password, confirm_password] = passwords;
    if (!old_password || !new_password || !confirm_password) {
      Alert.alert("توجه", "همه فیلدهای رمز را تکمیل کنید.");
      return;
    }
    if (new_password !== confirm_password) {
      Alert.alert("توجه", "رمز جدید و تکرار آن یکسان نیستند.");
      return;
    }
    setBusy(true);
    try {
      const data = await request("change-password", "POST", {
        old_password,
        new_password,
        confirm_password,
      });
      try {
        if (typeof data?.token !== "string" || !data.token) throw new Error();
        await saveLogin(data.token, account.username);
      } catch {
        await clearLogin();
        Alert.alert("تغییر رمز", "رمز تغییر کرد؛ لطفاً دوباره وارد شوید.");
        router.replace("/login");
        return;
      }
      setPasswords(["", "", ""]);
      setVisible([false, false, false]);
      onBack();
      Alert.alert("موفق", "رمز عبور تغییر کرد.");
    } catch (e) {
      Alert.alert(
        "خطا",
        e instanceof Error ? e.message : "تغییر رمز ناموفق بود.",
      );
    } finally {
      setBusy(false);
    }
  }

  const closePage = useCallback(() => {
    loadId.current += 1;
    setLoading(false);
    setError("");
    setPasswords(["", "", ""]);
    setVisible([false, false, false]);
    onBack();
  }, [onBack]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (!busy) closePage();
          return true;
        },
      );
      return () => subscription.remove();
    }, [busy, closePage]),
  );

  return (
    <SafeAreaView style={s.root} edges={["top"]}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="profileTop" cx="0%" cy="7%" rx="78%" ry="42%">
              <Stop offset="0%" stopColor="#F2FFF6" stopOpacity={1} />
              <Stop offset="50%" stopColor="#F2FFF6" stopOpacity={1} />
              <Stop offset="75%" stopColor="#F2FFF6" stopOpacity={0.65} />
              <Stop offset="100%" stopColor="#F2FFF6" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient
              id="profileBottom"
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
          <Rect width="100%" height="100%" fill="url(#profileTop)" />
          <Rect width="100%" height="100%" fill="url(#profileBottom)" />
        </Svg>
      </View>
      <View style={s.header}>
        <View style={s.headerButton} />
        <Text style={s.title}>
          {mode === "password" ? "تغییر رمز عبور" : "حساب کاربری"}
        </Text>
        <TouchableOpacity
          style={s.headerButton}
          disabled={busy}
          onPress={closePage}
          accessibilityRole="button"
          accessibilityLabel="بازگشت"
        >
          <ArrowRight size={24} color="#343D38" strokeWidth={2.5} />
        </TouchableOpacity>
      </View>
      {loading ? (
        <ActivityIndicator
          style={{ marginTop: 40 }}
          size="large"
          color="#12B886"
        />
      ) : error ? (
        <View style={s.content}>
          <Text style={s.note}>{error}</Text>
          <TouchableOpacity style={s.save} onPress={load}>
            <Text style={s.buttonText}>تلاش مجدد</Text>
          </TouchableOpacity>
        </View>
      ) : mode === "password" ? (
        <KeyboardAwareScrollView
          key="password"
          enableOnAndroid
          extraScrollHeight={24}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.passwordContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={s.description}>
            برای امنیت حساب کاربری، رمز عبور خود را تغییر دهید.
          </Text>
          {["رمز عبور فعلی", "رمز جدید", "تکرار رمز جدید"].map((label, i) => {
            const VisibilityIcon = visible[i] ? EyeOff : Eye;
            return (
              <View key={label} style={s.passwordField}>
                <Text style={s.label}>{label}</Text>
                <View style={s.passwordBox}>
                  <TouchableOpacity
                    style={s.eye}
                    accessibilityLabel={
                      visible[i] ? "پنهان کردن رمز" : "نمایش رمز"
                    }
                    onPress={() =>
                      setVisible((p) => p.map((v, j) => (j === i ? !v : v)))
                    }
                  >
                    <VisibilityIcon size={22} color="#858D87" strokeWidth={2} />
                  </TouchableOpacity>
                  <TextInput
                    style={s.passwordInput}
                    value={passwords[i]}
                    editable={!busy}
                    secureTextEntry={!visible[i]}
                    autoCapitalize="none"
                    autoCorrect={false}
                    onChangeText={(value) =>
                      setPasswords((p) =>
                        p.map((v, j) => (j === i ? value : v)),
                      )
                    }
                    accessibilityLabel={label}
                  />
                </View>
              </View>
            );
          })}
          <TouchableOpacity
            disabled={busy}
            style={[s.save, s.passwordSave, busy && s.disabled]}
            onPress={changePassword}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={s.buttonText}>تغییر رمز</Text>
            )}
          </TouchableOpacity>
        </KeyboardAwareScrollView>
      ) : (
        <KeyboardAwareScrollView
          key="info"
          enableOnAndroid
          extraScrollHeight={24}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={s.formCard}>
            {fields.map(([key, label]) => (
              <View key={key} style={s.field}>
                <Text style={s.label}>{label}</Text>
                <TextInput
                  style={[
                    s.input,
                    key === "username" && s.readonly,
                    (key === "username" ||
                      key === "email" ||
                      key === "phone_number") &&
                      s.ltrInput,
                  ]}
                  value={account[key]}
                  editable={!busy && key !== "username"}
                  accessibilityLabel={label}
                  autoCapitalize="none"
                  keyboardType={
                    key === "email"
                      ? "email-address"
                      : key === "phone_number"
                        ? "phone-pad"
                        : "default"
                  }
                  onChangeText={(value) =>
                    setAccount((a) => ({ ...a, [key]: value }))
                  }
                />
                {key === "username" && (
                  <Text style={s.smallNote}>نام کاربری قابل تغییر نیست.</Text>
                )}
              </View>
            ))}
            <TouchableOpacity
              disabled={busy}
              style={[s.save, busy && s.disabled]}
              onPress={save}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={s.buttonText}>ذخیره اطلاعات</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAwareScrollView>
      )}
    </SafeAreaView>
  );
}

const regular = "Vazirmatn_400Regular";
const medium = "Vazirmatn_500Medium";
const semi = "Vazirmatn_600SemiBold";
const bold = "Vazirmatn_700Bold";

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FFFFFF" },
  header: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    direction: "ltr",
  },
  headerButton: {
    width: 40,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    fontFamily: bold,
    fontSize: 18,
    color: "#343D38",
    textAlign: "center",
  },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 12 },
  formCard: {
    padding: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderColor: "#E8EBE6",
    borderWidth: 1,
  },
  field: { marginBottom: 9 },
  label: {
    fontFamily: medium,
    fontSize: 12,
    color: "#626B65",
    textAlign: "right",
    marginBottom: 4,
  },
  input: {
    height: 40,
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontFamily: regular,
    fontSize: 13,
    textAlign: "right",
    color: "#343D38",
    backgroundColor: "#FFFFFF",
  },
  ltrInput: { textAlign: "left", writingDirection: "ltr" },
  readonly: { backgroundColor: "#F5F8F5" },
  smallNote: {
    fontFamily: regular,
    fontSize: 10,
    color: "#626B65",
    textAlign: "right",
    marginTop: 2,
  },
  note: {
    fontFamily: regular,
    fontSize: 12,
    color: "#626B65",
    textAlign: "right",
  },
  save: {
    minHeight: 44,
    backgroundColor: "#12B886",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    marginTop: 4,
  },
  buttonText: {
    fontFamily: semi,
    fontSize: 14,
    color: "#FFFFFF",
    textAlign: "center",
  },
  disabled: { opacity: 0.5 },
  passwordContent: { paddingHorizontal: 32, paddingTop: 22, paddingBottom: 32 },
  description: {
    fontFamily: regular,
    color: "#626B65",
    fontSize: 12,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 48,
  },
  passwordField: { marginBottom: 24 },
  passwordBox: {
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 12,
    minHeight: 48,
    backgroundColor: "#FFFFFF",
  },
  passwordInput: {
    flex: 1,
    minHeight: 48,
    fontFamily: regular,
    color: "#343D38",
    fontSize: 14,
    textAlign: "right",
    paddingRight: 12,
    paddingVertical: 0,
  },
  eye: {
    width: 44,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  passwordSave: { marginTop: 12, minHeight: 48 },
});
