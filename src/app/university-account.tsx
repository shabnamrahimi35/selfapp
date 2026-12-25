import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  Link2,
  LockKeyhole,
  Pencil,
  RefreshCw,
  Unlink,
  UserRound,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaView } from "react-native-safe-area-context";
import { clearLogin, getToken } from "../auth";
import { API_URL } from "../config";

export default function UniversityAccountScreen() {
  const router = useRouter();

  // اطلاعات فرم اتصال

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // وضعیت عملیات و خطاها

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(true);
  const [statusError, setStatusError] = useState("");

  // وضعیت حساب سلف

  const [connected, setConnected] = useState(false);
  const [selfUsername, setSelfUsername] = useState("");
  const [editing, setEditing] = useState(false);

  // بازگشت به صفحه ورود در صورت نامعتبر بودن توکن

  const handleUnauthorized = async () => {
    await clearLogin();
    router.replace("/login");
  };

  // دریافت وضعیت اتصال از بک‌اند

  const fetchSelfProfile = async () => {
    setChecking(true);
    setStatusError("");

    try {
      const token = await getToken();

      if (!token) {
        await handleUnauthorized();
        return;
      }

      const response = await fetch(`${API_URL}/api/self/profile/`, {
        method: "GET",
        headers: {
          Authorization: `Token ${token}`,
        },
      });

      if (response.status === 401) {
        await handleUnauthorized();
        return;
      }

      if (!response.ok) {
        setStatusError("دریافت وضعیت حساب ناموفق بود.");
        return;
      }

      const data = await response.json();

      setConnected(data.connected === true);
      setSelfUsername(data.self_username || "");
    } catch {
      setStatusError("ارتباط با سرور برقرار نشد.");
    } finally {
      setChecking(false);
    }
  };

  // بررسی وضعیت اتصال هنگام باز شدن صفحه

  useEffect(() => {
    fetchSelfProfile();
  }, []);

  // اتصال به سلف یا تغییر اطلاعات حساب

  const handleConnect = async () => {
    setError("");

    if (!username.trim() || !password.trim()) {
      setError("نام کاربری و رمز عبور را وارد کنید.");
      return;
    }

    Keyboard.dismiss();
    setLoading(true);

    try {
      const token = await getToken();

      if (!token) {
        await handleUnauthorized();
        return;
      }

      const response = await fetch(`${API_URL}/api/self/profile/`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          Authorization: `Token ${token}`,
        },

        body: JSON.stringify({
          self_username: username.trim(),
          self_password: password,
        }),
      });

      if (response.status === 401) {
        await handleUnauthorized();
        return;
      }

      const data = await response.json().catch(() => null);

      if (response.ok && data?.connected === true) {
        const wasEditing = editing;

        setConnected(true);
        setSelfUsername(data.self_username || username.trim());
        setPassword("");
        setShowPassword(false);
        setEditing(false);
        setError("");

        if (wasEditing) {
          Alert.alert("ذخیره موفق", "اطلاعات حساب سلف با موفقیت تغییر کرد.");
        } else {
          Alert.alert(
            "اتصال موفق",
            "حساب شما با موفقیت به سامانه سلف متصل شد.",
            [
              {
                text: "تأیید",
                onPress: () => router.replace("/(tabs)/settings"),
              },
            ],
            { cancelable: false },
          );
        }
      } else {
        setError(
          typeof data?.detail === "string"
            ? data.detail
            : "اتصال به سامانه سلف ناموفق بود. اطلاعات را بررسی کنید.",
        );
      }
    } catch {
      setError("ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید.");
    } finally {
      setLoading(false);
    }
  };

  // ورود به حالت ویرایش اطلاعات

  const handleEdit = () => {
    setUsername(selfUsername);
    setPassword("");
    setShowPassword(false);
    setError("");
    setEditing(true);
  };

  // انصراف از ویرایش

  const cancelEdit = () => {
    setEditing(false);
    setUsername(selfUsername);
    setPassword("");
    setShowPassword(false);
    setError("");
  };

  // قطع اتصال به حساب سلف

  const handleDisconnect = async () => {
    setLoading(true);
    setError("");

    let scheduleDisabled = false;

    try {
      const token = await getToken();

      if (!token) {
        await handleUnauthorized();
        return;
      }

      // ابتدا غیرفعال کردن رزرو خودکار

      const scheduleResponse = await fetch(`${API_URL}/api/self/schedule/`, {
        method: "PUT",

        headers: {
          "Content-Type": "application/json",
          Authorization: `Token ${token}`,
        },

        body: JSON.stringify({
          is_active: false,
        }),
      });

      if (scheduleResponse.status === 401) {
        await handleUnauthorized();
        return;
      }

      if (!scheduleResponse.ok) {
        setError("غیرفعال کردن رزرو خودکار ناموفق بود. اتصال قطع نشد.");
        return;
      }

      scheduleDisabled = true;

      // سپس حذف اطلاعات اتصال به سلف

      const response = await fetch(`${API_URL}/api/self/profile/`, {
        method: "DELETE",

        headers: {
          Authorization: `Token ${token}`,
        },
      });

      if (response.status === 401) {
        await handleUnauthorized();
        return;
      }

      if (response.status === 204) {
        setConnected(false);
        setSelfUsername("");
        setUsername("");
        setPassword("");
        setShowPassword(false);
        setEditing(false);
        setError("");

        Alert.alert(
          "قطع اتصال موفق",
          "اتصال به حساب سلف قطع شد و رزرو خودکار غیرفعال گردید.",
        );
      } else {
        setError("رزرو خودکار غیرفعال شد، اما قطع اتصال ناموفق بود.");
      }
    } catch {
      await fetchSelfProfile();

      setError(
        scheduleDisabled
          ? "رزرو خودکار غیرفعال شد، اما نتیجه قطع اتصال مشخص نبود."
          : "نتیجه عملیات مشخص نیست. وضعیت حساب را دوباره بررسی کنید.",
      );
    } finally {
      setLoading(false);
    }
  };

  // دریافت تأیید کاربر قبل از قطع اتصال

  const confirmDisconnect = () => {
    Alert.alert(
      "قطع اتصال به حساب سلف",
      "با قطع اتصال، رزرو خودکار غذا نیز غیرفعال می‌شود. آیا مطمئن هستید؟",
      [
        {
          text: "انصراف",
          style: "cancel",
        },
        {
          text: "قطع اتصال",
          style: "destructive",
          onPress: handleDisconnect,
        },
      ],
    );
  };

  const goBack = () => {
    if (loading) return;
    if (editing) {
      cancelEdit();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/settings");
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="selfTop" cx="0%" cy="7%" rx="78%" ry="42%">
              <Stop offset="0%" stopColor="#F2FFF6" stopOpacity={1} />
              <Stop offset="50%" stopColor="#F2FFF6" stopOpacity={1} />
              <Stop offset="75%" stopColor="#F2FFF6" stopOpacity={0.65} />
              <Stop offset="100%" stopColor="#F2FFF6" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient
              id="selfBottom"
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
          <Rect width="100%" height="100%" fill="url(#selfTop)" />
          <Rect width="100%" height="100%" fill="url(#selfBottom)" />
        </Svg>
      </View>
      <View style={styles.header}>
        <View style={styles.headerButton} />
        <Text style={styles.headerTitle}>
          {editing ? "تغییر اطلاعات حساب سلف" : "اتصال به سامانه سلف"}
        </Text>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={goBack}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="بازگشت"
        >
          <ArrowRight size={24} color="#343D38" strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        enableOnAndroid
        enableAutomaticScroll
        extraScrollHeight={24}
        keyboardDismissMode="none"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {checking ? (
          <View style={styles.checkingBox}>
            <ActivityIndicator size="large" color="#12B886" />
            <Text style={styles.checkingText}>در حال بررسی وضعیت حساب...</Text>
          </View>
        ) : statusError ? (
          <>
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{statusError}</Text>
              <CircleAlert size={22} color="#A65F63" />
            </View>
            <TouchableOpacity
              style={styles.editButton}
              onPress={fetchSelfProfile}
              accessibilityRole="button"
            >
              <RefreshCw size={20} color="#087F5B" />
              <Text style={styles.editButtonText}>تلاش مجدد</Text>
            </TouchableOpacity>
          </>
        ) : connected && !editing ? (
          <>
            <View style={styles.connectedBox}>
              <View style={styles.statusDetails}>
                <Text style={styles.connectedText}>حساب سلف متصل است</Text>
                <Text style={styles.statusSubtext}>
                  امکان استفاده از رزرو خودکار غذا فراهم است.
                </Text>
              </View>
              <CircleCheck size={30} color="#438A70" strokeWidth={1.8} />
            </View>
            <View style={styles.accountBox}>
              <View style={styles.statusDetails}>
                <Text style={styles.accountLabel}>نام کاربری سامانه سلف</Text>
                <Text style={styles.accountUsername}>{selfUsername}</Text>
              </View>
              <UserRound size={24} color="#438A70" strokeWidth={1.8} />
            </View>
            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
                <CircleAlert size={22} color="#A65F63" />
              </View>
            )}
            <TouchableOpacity
              style={[styles.editButton, loading && styles.disabledButton]}
              onPress={handleEdit}
              disabled={loading}
              activeOpacity={0.8}
              accessibilityRole="button"
            >
              <Pencil size={20} color="#087F5B" strokeWidth={1.8} />
              <Text style={styles.editButtonText}>تغییر اطلاعات حساب</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.disconnectButton,
                loading && styles.disabledButton,
              ]}
              onPress={confirmDisconnect}
              disabled={loading}
              activeOpacity={0.8}
              accessibilityRole="button"
            >
              {loading ? (
                <ActivityIndicator color="#B42332" />
              ) : (
                <Unlink size={20} color="#B42332" strokeWidth={1.8} />
              )}
              <Text style={styles.disconnectText}>
                {loading ? "در حال قطع اتصال..." : "قطع اتصال"}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            {!editing ? (
              <View style={styles.disconnectedBox}>
                <View style={styles.statusDetails}>
                  <Text style={styles.disconnectedText}>
                    حساب سلف متصل نیست
                  </Text>
                  <Text style={styles.statusSubtext}>
                    بدون اتصال، رزرو خودکار غذا انجام نمی‌شود.
                  </Text>
                </View>
                <Link2 size={26} color="#A65F63" strokeWidth={1.8} />
              </View>
            ) : (
              <Text style={styles.description}>
                نام کاربری و رمز عبور جدید سامانه سلف را وارد کنید.
              </Text>
            )}
            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
                <CircleAlert size={22} color="#A65F63" />
              </View>
            )}
            <View style={styles.formCard}>
              <Text style={styles.inputLabel}>نام کاربری</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  placeholder="نام کاربری سامانه سلف"
                  placeholderTextColor="#858D87"
                  value={username}
                  onChangeText={(text) => {
                    setUsername(text);
                    setError("");
                  }}
                  maxLength={100}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                  accessibilityLabel="نام کاربری سامانه سلف"
                />
                <UserRound size={21} color="#858D87" strokeWidth={1.8} />
              </View>
              <Text style={styles.inputLabel}>رمز عبور</Text>
              <View style={styles.inputBox}>
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeButton}
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"
                  }
                >
                  {showPassword ? (
                    <EyeOff size={21} color="#858D87" />
                  ) : (
                    <Eye size={21} color="#858D87" />
                  )}
                </TouchableOpacity>
                <TextInput
                  style={styles.input}
                  placeholder="رمز عبور سامانه سلف"
                  placeholderTextColor="#858D87"
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    setError("");
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                  accessibilityLabel="رمز عبور سامانه سلف"
                />
                <LockKeyhole size={21} color="#858D87" strokeWidth={1.8} />
              </View>
              <Text style={styles.note}>
                اطلاعات ورود به سامانه سلف دانشگاه را وارد کنید، نه حساب کاربری
                این اپلیکیشن.
              </Text>
              <TouchableOpacity
                style={[styles.connectButton, loading && styles.disabledButton]}
                onPress={handleConnect}
                disabled={loading}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.connectButtonText}>
                    {editing ? "ذخیره تغییرات" : "اتصال به حساب سلف"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
            {editing && (
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={cancelEdit}
                disabled={loading}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                <Text style={styles.editButtonText}>انصراف</Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const regular = "Vazirmatn_400Regular";
const medium = "Vazirmatn_500Medium";
const semi = "Vazirmatn_600SemiBold";
const bold = "Vazirmatn_700Bold";

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF", overflow: "hidden" },
  header: {
    height: 64,
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  headerButton: {
    width: 40,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontFamily: bold,
    color: "#343D38",
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 36,
    paddingBottom: 32,
    gap: 24,
  },
  checkingBox: { alignItems: "center", paddingVertical: 48, gap: 12 },
  checkingText: { fontFamily: regular, fontSize: 12, color: "#626B65" },
  connectedBox: {
    backgroundColor: "#E7F0EA",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#DCE8DF",
    padding: 20,
    minHeight: 116,
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    gap: 12,
  },
  disconnectedBox: {
    backgroundColor: "#FCEBED",
    borderRadius: 16,
    padding: 20,
    minHeight: 116,
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    gap: 12,
  },
  statusDetails: { flex: 1, gap: 8 },
  connectedText: {
    fontFamily: semi,
    fontSize: 16,
    color: "#087F5B",
    textAlign: "right",
  },
  disconnectedText: {
    fontFamily: semi,
    fontSize: 16,
    color: "#A65F63",
    textAlign: "right",
  },
  statusSubtext: {
    fontFamily: regular,
    fontSize: 12,
    lineHeight: 20,
    color: "#626B65",
    textAlign: "right",
  },
  accountBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8EBE6",
    padding: 20,
    minHeight: 100,
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    gap: 12,
  },
  accountLabel: {
    fontFamily: regular,
    fontSize: 12,
    color: "#626B65",
    textAlign: "right",
  },
  accountUsername: {
    fontFamily: semi,
    fontSize: 16,
    color: "#343D38",
    textAlign: "right",
    writingDirection: "ltr",
  },
  description: {
    fontFamily: regular,
    fontSize: 13,
    lineHeight: 22,
    color: "#626B65",
    textAlign: "right",
  },
  errorBox: {
    backgroundColor: "#F8EEEE",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    gap: 10,
  },
  errorText: {
    flex: 1,
    fontFamily: regular,
    fontSize: 12,
    lineHeight: 20,
    color: "#A65F63",
    textAlign: "right",
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8EBE6",
    padding: 20,
  },
  inputLabel: {
    fontFamily: medium,
    fontSize: 12,
    textAlign: "right",
    color: "#626B65",
    marginBottom: 8,
  },
  inputBox: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 12,
    flexDirection: "row",
    direction: "ltr",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 10,
    marginBottom: 24,
  },
  input: {
    flex: 1,
    minHeight: 54,
    fontFamily: regular,
    fontSize: 13,
    paddingVertical: 0,
    textAlign: "right",
    color: "#343D38",
  },
  eyeButton: {
    width: 32,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  note: {
    fontFamily: regular,
    fontSize: 12,
    lineHeight: 21,
    color: "#626B65",
    textAlign: "right",
    marginBottom: 22,
  },
  connectButton: {
    backgroundColor: "#12B886",
    minHeight: 52,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  connectButtonText: { fontFamily: semi, fontSize: 14, color: "#FFFFFF" },
  editButton: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: "#087F5B",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  editButtonText: { fontFamily: semi, fontSize: 14, color: "#087F5B" },
  disconnectButton: {
    minHeight: 52,
    borderRadius: 24,
    backgroundColor: "#FDE8E7",
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  disconnectText: { fontFamily: semi, fontSize: 14, color: "#B42332" },
  cancelButton: {
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E8EBE6",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  disabledButton: { opacity: 0.6 },
});
