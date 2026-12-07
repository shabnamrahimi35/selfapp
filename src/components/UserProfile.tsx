import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaView } from "react-native-safe-area-context";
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

export default function UserProfile({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const [account, setAccount] = useState<Account>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [passwords, setPasswords] = useState(["", "", ""]);
  const [visible, setVisible] = useState([false, false, false]);
  const scroll = useRef<KeyboardAwareScrollView>(null);
  const passwordY = useRef(0);
  const deleteY = useRef(0);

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
    setLoading(true);
    setError("");
    try {
      apply(await request("account"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطای ارتباط");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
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
  function jump(i: number) {
    setSection(i);
    scroll.current?.scrollToPosition(
      0,
      i === 0 ? 0 : i === 1 ? passwordY.current : deleteY.current,
      true,
    );
    if (i === 2) setSheet(true);
  }
  return (
    <SafeAreaView style={s.root} edges={["top"]}>
      <View style={s.header}>
        <View style={{ width: 32 }} />
        <Text style={s.title}>حساب کاربری</Text>
        <TouchableOpacity
          onPress={onBack}
          disabled={busy}
          accessibilityLabel="بازگشت"
        ></TouchableOpacity>
      </View>
      {loading ? (
        <ActivityIndicator
          style={{ marginTop: 40 }}
          size="large"
          color="#07966c"
        />
      ) : error ? (
        <View style={s.content}>
          <Text style={s.note}>{error}</Text>
          <TouchableOpacity style={s.save} onPress={load}>
            <Text style={s.buttonText}>تلاش مجدد</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={s.tabs}>
            {["اطلاعات هویتی", "تغییر رمز", "حذف حساب"].map((label, i) => (
              <TouchableOpacity
                key={label}
                disabled={busy}
                onPress={() => jump(i)}
                style={[s.tab, section === i && s.selected]}
              >
                <Text style={s.tabText}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <KeyboardAwareScrollView
            ref={scroll}
            enableOnAndroid
            extraScrollHeight={90}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.content}
            showsVerticalScrollIndicator={false}
          >
            <View style={s.avatarCard}>
              <View style={s.avatar}>
                <Ionicons name="person-outline" size={44} color="#07966c" />
              </View>
              <View style={{ flex: 1, alignItems: "center" }}>
                <TouchableOpacity
                  style={s.photoButton}
                  onPress={() =>
                    Alert.alert(
                      "تغییر عکس",
                      "این قابلیت هنوز در سرور فعال نیست.",
                    )
                  }
                >
                  <Text style={s.greenText}>تغییر عکس</Text>
                </TouchableOpacity>
                <Text style={s.note}>هنوز فعال نیست</Text>
              </View>
            </View>
            {fields.map(([key, label]) => (
              <View key={key} style={s.field}>
                <Text style={s.label}>{label}</Text>
                <TextInput
                  style={[
                    s.input,
                    key === "username" && s.readonly,
                    (key === "email" || key === "phone_number") && {
                      textAlign: "left",
                    },
                  ]}
                  value={account[key]}
                  editable={!busy && key !== "username"}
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
                  <Text style={s.note}>نام کاربری قابل تغییر نیست.</Text>
                )}
              </View>
            ))}
            <TouchableOpacity
              disabled={busy}
              style={[s.save, busy && s.disabled]}
              onPress={save}
            >
              <Text style={s.buttonText}>
                {busy ? "لطفاً صبر کنید..." : "ذخیره اطلاعات"}
              </Text>
            </TouchableOpacity>
            <View
              style={s.passwordSection}
              onLayout={(e) => {
                passwordY.current = e.nativeEvent.layout.y;
              }}
            >
              <Text style={s.heading}>تغییر رمز عبور اپ</Text>
              {["رمز فعلی", "رمز جدید", "تکرار رمز جدید"].map((label, i) => (
                <View key={label} style={s.passwordBox}>
                  <TextInput
                    style={s.passwordInput}
                    placeholder={label}
                    placeholderTextColor="#858585"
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
                  />
                  <TouchableOpacity
                    onPress={() =>
                      setVisible((p) => p.map((v, j) => (j === i ? !v : v)))
                    }
                  >
                    <Ionicons
                      name={visible[i] ? "eye-off-outline" : "eye-outline"}
                      size={22}
                      color="#777"
                    />
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity
                disabled={busy}
                style={[s.outline, busy && s.disabled]}
                onPress={changePassword}
              >
                <Text style={s.greenText}>تغییر رمز</Text>
              </TouchableOpacity>
            </View>
            <View
              onLayout={(e) => {
                deleteY.current = e.nativeEvent.layout.y;
              }}
            >
              <TouchableOpacity
                disabled={busy}
                style={s.delete}
                onPress={() => {
                  setSection(2);
                  setSheet(true);
                }}
              >
                <Text style={s.redText}>حذف حساب</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAwareScrollView>
        </>
      )}
      <Modal
        visible={sheet}
        transparent
        animationType="slide"
        onRequestClose={() => setSheet(false)}
      >
        <View style={s.overlay}>
          <View style={s.sheet}>
            <View style={s.handle} />
            <View style={s.warning}>
              <Ionicons name="warning-outline" size={34} color="#ad1818" />
            </View>
            <Text style={s.title}>حذف حساب؟</Text>
            <Text style={s.message}>
              حذف حساب کاربری هنوز در سرور فعال نشده است. در حال حاضر هیچ
              اطلاعاتی حذف نمی‌شود.
            </Text>
            <TouchableOpacity disabled style={[s.redButton, s.disabled]}>
              <Text style={s.whiteText}>حذف حساب</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.outline} onPress={() => setSheet(false)}>
              <Text style={s.greenText}>انصراف</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#faf7ed" },
  header: {
    height: 85,
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  title: { fontSize: 22, fontWeight: "700", color: "#172126" },
  tabs: {
    flexDirection: "row-reverse",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  tab: {
    flex: 1,
    minHeight: 50,
    backgroundColor: "#fff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#eee",
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },
  selected: { borderColor: "#c7a338", backgroundColor: "#faf5e5" },
  tabText: { fontSize: 13, color: "#172126" },
  content: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 36 },
  avatarCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    elevation: 3,
    flexDirection: "row-reverse",
    alignItems: "center",
    padding: 20,
    minHeight: 165,
    marginBottom: 30,
    gap: 12,
  },
  avatar: {
    width: 94,
    height: 94,
    borderRadius: 47,
    borderWidth: 1,
    borderColor: "#c7a338",
    backgroundColor: "#e5f4e9",
    alignItems: "center",
    justifyContent: "center",
  },
  photoButton: {
    borderWidth: 2,
    borderColor: "#07966c",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  field: { marginBottom: 18 },
  label: { fontSize: 16, color: "#777", textAlign: "right", marginBottom: 10 },
  input: {
    height: 65,
    borderWidth: 1,
    borderColor: "#c7a338",
    backgroundColor: "#fff",
    borderRadius: 10,
    paddingHorizontal: 20,
    fontSize: 18,
    color: "#172126",
    textAlign: "right",
  },
  readonly: { backgroundColor: "#f5f5f5" },
  note: { fontSize: 12, color: "#777", textAlign: "right", marginTop: 8 },
  save: {
    backgroundColor: "#10b981",
    borderRadius: 12,
    minHeight: 65,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 15,
  },
  buttonText: { fontSize: 20, fontWeight: "600", color: "#172126" },
  passwordSection: { marginTop: 50 },
  heading: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "right",
    marginBottom: 20,
    color: "#172126",
  },
  passwordBox: {
    flexDirection: "row-reverse",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#c7a338",
    borderRadius: 10,
    paddingHorizontal: 16,
    minHeight: 65,
    marginBottom: 16,
  },
  passwordInput: {
    flex: 1,
    textAlign: "right",
    fontSize: 16,
    color: "#172126",
    paddingVertical: 16,
    paddingHorizontal: 8,
  },
  outline: {
    borderWidth: 2,
    borderColor: "#07966c",
    borderRadius: 12,
    backgroundColor: "#fff",
    minHeight: 62,
    alignItems: "center",
    justifyContent: "center",
  },
  greenText: { color: "#07966c", fontWeight: "700", fontSize: 18 },
  delete: {
    marginTop: 48,
    minHeight: 65,
    backgroundColor: "#fce7e7",
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },
  redText: { color: "#ad1818", fontSize: 20, fontWeight: "700" },
  disabled: { opacity: 0.45 },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.25)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 30,
    paddingBottom: 45,
    gap: 24,
    alignItems: "stretch",
  },
  handle: {
    width: 48,
    height: 6,
    borderRadius: 4,
    backgroundColor: "#ddd",
    alignSelf: "center",
  },
  warning: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#fce7e7",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  message: {
    textAlign: "center",
    fontSize: 16,
    lineHeight: 28,
    color: "#172126",
  },
  redButton: {
    backgroundColor: "#c9000b",
    borderRadius: 15,
    minHeight: 65,
    alignItems: "center",
    justifyContent: "center",
  },
  whiteText: { color: "#fff", fontSize: 20, fontWeight: "700" },
});
