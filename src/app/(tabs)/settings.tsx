import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Bell,
  ChevronLeft,
  Link2,
  LockKeyhole,
  LogOut,
  UserRound,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { clearLogin, getToken, getUsername } from "../../auth";

import UserProfile from "../../components/UserProfile";
import { API_URL } from "../../config";

export default function SettingsScreen() {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [connected, setConnected] = useState<boolean | null>(null);

  const [accountPage, setAccountPage] = useState<"info" | "password" | null>(
    null,
  );

  // دریافت اطلاعات واقعی کاربر از بک‌اند
  const loadUser = useCallback(async () => {
    try {
      const token = await getToken();
      const savedUsername = await getUsername();

      setUsername(savedUsername || "");
      setConnected(null);

      if (!token) {
        router.replace("/login");
        return;
      }

      const response = await fetch(`${API_URL}/api/auth/me/`, {
        headers: {
          Authorization: `Token ${token}`,
        },
      });

      if (response.status === 401) {
        await clearLogin();
        router.replace("/login");
        return;
      }

      if (!response.ok) {
        return;
      }

      const data = await response.json();

      setUsername(data.username || savedUsername || "");

      setConnected(
        typeof data.has_self_profile === "boolean"
          ? data.has_self_profile
          : null,
      );
    } catch (error) {
      setConnected(null);
    }
  }, [router]);

  // دریافت اطلاعات هنگام ورود به تنظیمات
  useFocusEffect(
    useCallback(() => {
      loadUser();
    }, [loadUser]),
  );

  // خروج از حساب کاربری
  const handleLogout = () => {
    Alert.alert(
      "خروج از حساب",
      "آیا مطمئن هستید که می‌خواهید از حساب خود خارج شوید؟",
      [
        {
          text: "انصراف",
          style: "cancel",
        },
        {
          text: "خروج",
          style: "destructive",
          onPress: async () => {
            try {
              await clearLogin();
              router.replace("/login");
            } catch {
              Alert.alert("خطا", "خروج از حساب انجام نشد.");
            }
          },
        },
      ],
    );
  };

  // نمایش صفحه حساب کاربری
  // بدون حذف نوار پایین برنامه
  if (accountPage) {
    return (
      <UserProfile
        key={accountPage}
        mode={accountPage}
        onBack={() => {
          setAccountPage(null);
          loadUser();
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="settingsTop" cx="0%" cy="7%" rx="78%" ry="42%">
              <Stop offset="0%" stopColor="#F2FFF6" stopOpacity={1} />
              <Stop offset="50%" stopColor="#F2FFF6" stopOpacity={1} />
              <Stop offset="75%" stopColor="#F2FFF6" stopOpacity={0.65} />
              <Stop offset="100%" stopColor="#F2FFF6" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient
              id="settingsBottom"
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
          <Rect width="100%" height="100%" fill="url(#settingsTop)" />
          <Rect width="100%" height="100%" fill="url(#settingsBottom)" />
        </Svg>
      </View>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>تنظیمات</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>حساب و دسترسی</Text>
        <View style={styles.group}>
          <TouchableOpacity
            style={[styles.row, styles.divider]}
            activeOpacity={0.8}
            accessibilityRole="button"
            onPress={() => setAccountPage("info")}
          >
            <UserRound size={24} color="#438A70" strokeWidth={2} />
            <View style={styles.cardDetails}>
              <Text style={styles.cardTitle}>حساب کاربری</Text>
              <Text style={styles.cardSubtitle}>
                {username || "اطلاعات و مشخصات شخصی"}
              </Text>
            </View>
            <ChevronLeft size={22} color="#858D87" strokeWidth={2} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.row, styles.divider]}
            activeOpacity={0.8}
            accessibilityRole="button"
            onPress={() => setAccountPage("password")}
          >
            <LockKeyhole size={24} color="#438A70" strokeWidth={2} />
            <View style={styles.cardDetails}>
              <Text style={styles.cardTitle}>تغییر رمز عبور</Text>
              <Text style={styles.cardSubtitle}>مدیریت امنیت حساب</Text>
            </View>
            <ChevronLeft size={22} color="#858D87" strokeWidth={2} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.row, styles.divider]}
            activeOpacity={0.8}
            accessibilityRole="button"
            onPress={() => router.push("/university-account")}
          >
            <Link2 size={24} color="#438A70" strokeWidth={2} />
            <View style={styles.cardDetails}>
              <Text style={styles.cardTitle}>اتصال به سامانه سلف</Text>
              <Text
                style={[
                  styles.cardSubtitle,
                  connected === true && styles.connected,
                  connected === false && styles.disconnected,
                ]}
              >
                {connected === true
                  ? "حساب سلف متصل است"
                  : connected === false
                    ? "حساب سلف متصل نیست"
                    : "مدیریت اتصال حساب دانشگاه"}
              </Text>
            </View>
            <ChevronLeft size={22} color="#858D87" strokeWidth={2} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.row}
            activeOpacity={0.8}
            accessibilityRole="button"
            onPress={() => router.push("/(tabs)/notifications")}
          >
            <Bell size={24} color="#438A70" strokeWidth={2} />
            <View style={styles.cardDetails}>
              <Text style={styles.cardTitle}>اعلان‌ها</Text>
              <Text style={styles.cardSubtitle}>مشاهده و مدیریت اعلان‌ها</Text>
            </View>
            <ChevronLeft size={22} color="#858D87" strokeWidth={2} />
          </TouchableOpacity>
        </View>

        <View style={styles.logoutArea}>
          <TouchableOpacity
            style={styles.logoutButton}
            activeOpacity={0.8}
            accessibilityRole="button"
            onPress={handleLogout}
          >
            <LogOut size={20} strokeWidth={2} color="#B42332" />
            <Text style={styles.logoutText}>خروج از حساب</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF", overflow: "hidden" },
  header: {
    height: 56,
    marginTop: 8,
    marginBottom: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Vazirmatn_700Bold",
    color: "#343D38",
    textAlign: "center",
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#626B65",
    textAlign: "right",
    marginTop: 12,
    marginBottom: 10,
  },
  group: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EBE6",
    borderRadius: 16,
    paddingHorizontal: 16,
    overflow: "hidden",
    marginBottom: 6,
  },
  row: {
    minHeight: 64,
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 2,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: "#E8EBE6" },
  cardDetails: { flex: 1, justifyContent: "center", gap: 4 },
  cardTitle: {
    fontSize: 14,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#343D38",
    textAlign: "right",
  },
  cardSubtitle: {
    fontSize: 12,
    fontFamily: "Vazirmatn_400Regular",
    color: "#858D87",
    textAlign: "right",
  },
  connected: { color: "#087F5B" },
  disconnected: { color: "#A65F63" },
  logoutArea: { marginTop: "auto", paddingTop: 24 },
  logoutButton: {
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: "#FDE8E7",
    paddingVertical: 12,
    paddingHorizontal: 16,
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  logoutText: {
    fontSize: 14,
    fontFamily: "Vazirmatn_600SemiBold",
    color: "#B42332",
  },
});
