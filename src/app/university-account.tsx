import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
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

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* هدر صفحه بدون فلش بازگشت */}

      <View style={styles.header}>
        <Text style={styles.headerTitle}>اتصال به حساب سلف</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* حالت اول: دریافت وضعیت اتصال */}

          {checking ? (
            <View style={styles.checkingBox}>
              <ActivityIndicator size="large" color="#07966c" />

              <Text style={styles.checkingText}>
                در حال بررسی وضعیت حساب...
              </Text>
            </View>
          ) : statusError ? (
            /* حالت دوم: خطای دریافت اطلاعات */

            <>
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{statusError}</Text>

                <Ionicons
                  name="alert-circle-outline"
                  size={24}
                  color="#ad1818"
                />
              </View>

              <TouchableOpacity
                style={styles.editButton}
                onPress={fetchSelfProfile}
              >
                <Text style={styles.editButtonText}>تلاش مجدد</Text>

                <Ionicons name="refresh-outline" size={24} color="#111111" />
              </TouchableOpacity>
            </>
          ) : connected && !editing ? (
            /* حالت سوم: حساب سلف متصل است */

            <>
              {/* کادر سبز وضعیت اتصال */}

              <View style={styles.connectedBox}>
                <Ionicons name="checkmark-circle" size={48} color="#07966c" />

                <Text style={styles.connectedText}>حساب سلف متصل است</Text>
              </View>

              {/* نمایش نام کاربری سلف */}

              <View style={styles.accountBox}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.accountLabel}>نام کاربری سلف</Text>

                  <Text style={styles.accountUsername}>{selfUsername}</Text>
                </View>

                <Ionicons name="person-outline" size={32} color="#111111" />
              </View>

              {/* نمایش خطا */}

              {error !== "" && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>

                  <Ionicons
                    name="alert-circle-outline"
                    size={24}
                    color="#ad1818"
                  />
                </View>
              )}

              {/* دکمه تغییر اطلاعات */}

              <TouchableOpacity
                style={[styles.editButton, loading && styles.disabledButton]}
                onPress={handleEdit}
                disabled={loading}
                activeOpacity={0.8}
              >
                <Text style={styles.editButtonText}>تغییر اطلاعات حساب</Text>

                <Ionicons name="create-outline" size={25} color="#111111" />
              </TouchableOpacity>

              {/* دکمه قطع اتصال */}

              <TouchableOpacity
                style={[
                  styles.disconnectButton,
                  loading && styles.disabledButton,
                ]}
                onPress={confirmDisconnect}
                disabled={loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <View style={styles.loadingContent}>
                    <ActivityIndicator color="#ad1818" />

                    <Text style={styles.disconnectLoadingText}>
                      در حال قطع اتصال...
                    </Text>
                  </View>
                ) : (
                  <>
                    <Text style={styles.disconnectText}>قطع اتصال</Text>

                    <Ionicons name="unlink-outline" size={25} color="#ad1818" />
                  </>
                )}
              </TouchableOpacity>
            </>
          ) : (
            /* حالت چهارم: فرم اتصال یا ویرایش */

            <>
              {/* توضیحات بالای فرم */}

              <Text style={styles.description}>
                {editing
                  ? "برای تغییر اطلاعات حساب سلف، نام کاربری و رمز عبور جدید را وارد کنید."
                  : "برای استفاده از امکانات رزرو خودکار غذا، ابتدا حساب کاربری خود در سامانه سلف دانشگاه را به اپلیکیشن متصل کنید."}
              </Text>

              {/* نمایش پیام خطا */}

              {error !== "" && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>

                  <Ionicons
                    name="alert-circle-outline"
                    size={24}
                    color="#ad1818"
                  />
                </View>
              )}

              {/* فیلد نام کاربری */}

              <View style={styles.inputBox}>
                <View style={styles.inputContent}>
                  <Text style={styles.inputLabel}>نام کاربری</Text>

                  <TextInput
                    style={styles.input}
                    placeholder="نام کاربری سامانه سلف"
                    placeholderTextColor="#9ca3af"
                    value={username}
                    onChangeText={(text) => {
                      setUsername(text);
                      setError("");
                    }}
                    maxLength={100}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!loading}
                  />
                </View>

                <Ionicons name="person-outline" size={28} color="#111111" />
              </View>

              {/* فیلد رمز عبور */}

              <View style={styles.inputBox}>
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeButton}
                  disabled={loading}
                  accessibilityLabel={
                    showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"
                  }
                >
                  <Ionicons
                    name={showPassword ? "eye-outline" : "eye-off-outline"}
                    size={23}
                    color="#6b7280"
                  />
                </TouchableOpacity>

                <View style={styles.inputContent}>
                  <Text style={styles.inputLabel}>رمز عبور</Text>

                  <TextInput
                    style={styles.input}
                    placeholder="رمز عبور سامانه سلف"
                    placeholderTextColor="#9ca3af"
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      setError("");
                    }}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!loading}
                  />
                </View>

                <Ionicons
                  name="lock-closed-outline"
                  size={28}
                  color="#111111"
                />
              </View>

              {/* توضیحات پایین فرم */}

              <Text style={styles.note}>
                توجه داشته باشید که نام کاربری و رمز عبور وارد شده باید مربوط به
                سامانه سلف دانشگاه باشد، نه حساب کاربری شما در این اپلیکیشن.
              </Text>

              {/* دکمه اتصال یا ذخیره تغییرات */}

              <TouchableOpacity
                style={[styles.connectButton, loading && styles.disabledButton]}
                onPress={handleConnect}
                disabled={loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <View style={styles.loadingContent}>
                    <ActivityIndicator color="#111111" />

                    <Text style={styles.loadingText}>
                      در حال بررسی اطلاعات...
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.connectButtonText}>
                    {editing ? "ذخیره تغییرات" : "اتصال به حساب سلف"}
                  </Text>
                )}
              </TouchableOpacity>

              {/* دکمه انصراف فقط در حالت ویرایش */}

              {editing && (
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={cancelEdit}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  <Text style={styles.cancelButtonText}>انصراف</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// استایل‌های صفحه

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#faf7ed",
  },

  header: {
    height: 85,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111111",
  },

  content: {
    flexGrow: 1,
    paddingHorizontal: 26,
    paddingTop: 40,
    paddingBottom: 35,
  },

  description: {
    fontSize: 16,
    lineHeight: 28,
    textAlign: "right",
    color: "#111111",
    marginBottom: 28,
  },

  checkingBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 50,
    gap: 18,
  },

  checkingText: {
    fontSize: 15,
    color: "#6b7280",
  },

  errorBox: {
    backgroundColor: "#fce7e7",
    borderRadius: 12,
    padding: 15,
    marginBottom: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  errorText: {
    flex: 1,
    fontSize: 14,
    color: "#ad1818",
    textAlign: "right",
    lineHeight: 23,
  },

  inputBox: {
    minHeight: 80,
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#d5a51c",
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
    marginBottom: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },

  inputContent: {
    flex: 1,
    justifyContent: "center",
  },

  inputLabel: {
    fontSize: 16,
    fontWeight: "600",
    textAlign: "right",
    color: "#111111",
    marginBottom: 7,
  },

  input: {
    fontSize: 15,
    color: "#111111",
    textAlign: "right",
    padding: 0,
  },

  eyeButton: {
    padding: 5,
  },

  note: {
    fontSize: 14,
    lineHeight: 25,
    color: "#374151",
    textAlign: "right",
    marginTop: 5,
    marginBottom: 32,
  },

  connectButton: {
    minHeight: 68,
    backgroundColor: "#10b981",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },

  connectButtonText: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111111",
  },

  disabledButton: {
    opacity: 0.65,
  },

  loadingContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },

  loadingText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111111",
  },

  connectedBox: {
    backgroundColor: "#dcfce7",
    borderRadius: 16,
    paddingVertical: 28,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    marginBottom: 24,
  },

  connectedText: {
    fontSize: 20,
    fontWeight: "700",
    color: "#07966c",
  },

  accountBox: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    marginBottom: 35,
    elevation: 3,
  },

  accountLabel: {
    fontSize: 15,
    color: "#6b7280",
    textAlign: "right",
    marginBottom: 10,
  },

  accountUsername: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111111",
    textAlign: "right",
  },

  editButton: {
    minHeight: 65,
    borderWidth: 1.5,
    borderColor: "#172126",
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    marginBottom: 18,
  },

  editButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111111",
  },

  disconnectButton: {
    minHeight: 65,
    backgroundColor: "#fce7e7",
    borderWidth: 1.5,
    borderColor: "#ad1818",
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },

  disconnectText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#ad1818",
  },

  disconnectLoadingText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#ad1818",
  },

  cancelButton: {
    minHeight: 65,
    borderWidth: 1.5,
    borderColor: "#07966c",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },

  cancelButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#07966c",
  },
});
