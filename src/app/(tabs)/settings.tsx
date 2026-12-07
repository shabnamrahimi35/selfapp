import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { clearLogin, getToken, getUsername } from "../../auth";
import { API_URL } from "../../config";

export default function SettingsScreen() {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  // دریافت اطلاعات واقعی کاربر از بک‌اند

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const fetchUserData = async () => {
        setLoading(true);
        setIsConnected(null);
        setUsername("");

        try {
          const token = await getToken();
          const savedUsername = await getUsername();

          if (!active) return;

          setUsername(savedUsername ?? "");

          if (!token) {
            router.replace("/login");
            return;
          }

          const response = await fetch(`${API_URL}/api/auth/me/`, {
            method: "GET",
            headers: {
              Authorization: `Token ${token}`,
              Accept: "application/json",
            },
          });

          if (response.status === 401) {
            if (active) {
              await clearLogin();
              router.replace("/login");
            }
            return;
          }

          if (!response.ok) {
            throw new Error("Failed to fetch user data");
          }

          const data = await response.json();

          if (!active) return;

          // نام کاربری واقعی فرد
          setUsername(data.username ?? savedUsername ?? "");

          // وضعیت اتصال به سامانه سلف
          setIsConnected(
            typeof data.has_self_profile === "boolean"
              ? data.has_self_profile
              : null,
          );
        } catch (error) {
          console.error("Settings error:", error);

          if (active) {
            setIsConnected(null);
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      };

      fetchUserData();

      return () => {
        active = false;
      };
    }, [router]),
  );

  // بخش‌هایی که هنوز تکمیل نشده‌اند

  const comingSoon = () => {
    Alert.alert("در حال تکمیل", "این بخش به‌زودی فعال می‌شود.");
  };

  // خروج از حساب کاربری

  const handleLogout = () => {
    Alert.alert("خروج از حساب", "آیا می‌خواهید از حساب خود خارج شوید؟", [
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
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* هدر صفحه */}

      <View style={styles.header}>
        <Text style={styles.headerTitle}>تنظیمات</Text>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.replace("/(tabs)/home")}
        >
          <Ionicons name="arrow-forward-outline" size={28} color="#111111" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* حساب کاربری */}

        <TouchableOpacity
          style={styles.card}
          onPress={comingSoon}
          activeOpacity={0.8}
        >
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>حساب کاربری</Text>

            <Text style={styles.cardSubtitle}>
              {username ||
                (loading
                  ? "در حال دریافت اطلاعات..."
                  : "نام کاربری در دسترس نیست")}
            </Text>
          </View>

          <Ionicons name="person-outline" size={30} color="#111111" />
        </TouchableOpacity>

        {/* اتصال به حساب سلف */}

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/university-account")}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#07966c" />
          ) : (
            <View
              style={[
                styles.statusBadge,

                isConnected === true
                  ? styles.connectedBadge
                  : isConnected === false
                    ? styles.disconnectedBadge
                    : styles.unknownBadge,
              ]}
            >
              <Text
                style={[
                  styles.statusText,

                  isConnected === true
                    ? styles.connectedText
                    : isConnected === false
                      ? styles.disconnectedText
                      : styles.unknownText,
                ]}
              >
                {isConnected === true
                  ? "متصل است"
                  : isConnected === false
                    ? "نیاز به اتصال"
                    : "وضعیت نامشخص"}
              </Text>
            </View>
          )}

          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>اتصال به حساب سلف</Text>

            <Text style={styles.cardSubtitle}>
              {loading
                ? "در حال بررسی اتصال..."
                : isConnected === true
                  ? "حساب سلف متصل شده است"
                  : isConnected === false
                    ? "هنوز متصل نشده است"
                    : "امکان بررسی وضعیت اتصال وجود ندارد"}
            </Text>
          </View>

          <Ionicons name="link-outline" size={30} color="#111111" />
        </TouchableOpacity>

        {/* اعلان‌ها */}

        <TouchableOpacity
          style={styles.card}
          onPress={comingSoon}
          activeOpacity={0.8}
        >
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>اعلان ها</Text>

            <Text style={styles.cardSubtitle}>
              گزارش هفته، مشکل رزرو، اعتبار
            </Text>
          </View>

          <Ionicons name="notifications-outline" size={32} color="#111111" />
        </TouchableOpacity>

        {/* تنظیمات رزرو */}

        <TouchableOpacity
          style={styles.card}
          onPress={comingSoon}
          activeOpacity={0.8}
        >
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>تنظیمات رزرو</Text>

            <Text style={styles.cardSubtitle}>غذا، روز، وعده و قوانین</Text>
          </View>

          <View style={{ width: 30 }} />
        </TouchableOpacity>

        {/* خروج از حساب */}

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Text style={styles.logoutText}>خروج از حساب</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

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
    fontSize: 24,
    fontWeight: "800",
    color: "#111111",
  },

  backButton: {
    position: "absolute",
    right: 24,
    padding: 8,
  },

  content: {
    paddingHorizontal: 26,
    paddingTop: 48,
    paddingBottom: 35,
  },

  card: {
    minHeight: 105,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 20,
    marginBottom: 14,

    flexDirection: "row",
    alignItems: "center",
    gap: 10,

    borderWidth: 1,
    borderColor: "#eeeeee",

    elevation: 3,

    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.13,
    shadowRadius: 3,
  },

  cardContent: {
    flex: 1,
    alignItems: "flex-end",
  },

  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111111",
    textAlign: "right",
  },

  cardSubtitle: {
    fontSize: 13,
    color: "#111111",
    textAlign: "right",
    marginTop: 10,
  },

  statusBadge: {
    borderRadius: 30,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },

  statusText: {
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
  },

  // حالت متصل

  connectedBadge: {
    backgroundColor: "#dcfce7",
  },

  connectedText: {
    color: "#07966c",
  },

  // حالت متصل نشده

  disconnectedBadge: {
    backgroundColor: "#fce7e7",
  },

  disconnectedText: {
    color: "#ad1818",
  },

  // حالت خطا در دریافت اطلاعات

  unknownBadge: {
    backgroundColor: "#eeeeee",
  },

  unknownText: {
    color: "#6b7280",
  },

  logoutButton: {
    minHeight: 68,
    backgroundColor: "#fce7e7",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 28,

    elevation: 3,

    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.12,
    shadowRadius: 3,
  },

  logoutText: {
    fontSize: 22,
    fontWeight: "800",
    color: "#a91919",
  },
});
