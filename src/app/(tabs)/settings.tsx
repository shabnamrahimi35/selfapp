import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  Alert,
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { clearLogin, getToken, getUsername } from "../../auth";

import UserProfile from "../../components/UserProfile";
import { API_URL } from "../../config";

export default function SettingsScreen() {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [connected, setConnected] = useState<boolean | null>(null);

  const [showProfile, setShowProfile] = useState(false);
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (showProfile) {
            setShowProfile(false);
            return true;
          }

          return false;
        },
      );

      return () => subscription.remove();
    }, [showProfile]),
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

  // بخش‌هایی که هنوز پیاده‌سازی نشده‌اند
  const comingSoon = (title: string) => {
    Alert.alert(title, "این بخش به‌زودی فعال خواهد شد.");
  };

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
  if (showProfile) {
    return (
      <UserProfile
        onBack={() => {
          setShowProfile(false);
          loadUser();
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* هدر صفحه */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>تنظیمات</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* حساب کاربری */}
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.8}
          onPress={() => setShowProfile(true)}
        >
          <Ionicons name="person-circle-outline" size={32} color="#172126" />

          <View style={styles.cardDetails}>
            <Text style={styles.cardTitle}>حساب کاربری</Text>

            <Text style={styles.cardSubtitle}>{username || "کاربر"}</Text>
          </View>

          <Ionicons name="chevron-back" size={22} color="#858585" />
        </TouchableOpacity>

        {/* اتصال به حساب سلف */}
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.8}
          onPress={() => router.push("/university-account")}
        >
          <Ionicons name="link-outline" size={32} color="#172126" />

          <View style={styles.cardDetails}>
            <Text style={styles.cardTitle}>اتصال به حساب سلف</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              connected === true
                ? styles.connectedBadge
                : connected === false
                  ? styles.disconnectedBadge
                  : styles.unknownBadge,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                connected === true
                  ? styles.connectedText
                  : connected === false
                    ? styles.disconnectedText
                    : styles.unknownText,
              ]}
            >
              {connected === true
                ? "متصل"
                : connected === false
                  ? "متصل نیست"
                  : "نامشخص"}
            </Text>
          </View>
        </TouchableOpacity>

        {/* اعلان‌ها */}
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.8}
          onPress={() => comingSoon("اعلان‌ها")}
        >
          <Ionicons name="notifications-outline" size={32} color="#172126" />

          <View style={styles.cardDetails}>
            <Text style={styles.cardTitle}>اعلان‌ها</Text>
          </View>

          <Ionicons name="chevron-back" size={22} color="#858585" />
        </TouchableOpacity>

        {/* تنظیمات رزرو */}
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.8}
          onPress={() => router.push("/(tabs)/preferences/schedule")}
        >
          <Ionicons name="calendar-outline" size={32} color="#172126" />

          <View style={styles.cardDetails}>
            <Text style={styles.cardTitle}>تنظیمات رزرو</Text>
          </View>

          <Ionicons name="chevron-back" size={22} color="#858585" />
        </TouchableOpacity>

        {/* خروج از حساب */}
        <TouchableOpacity
          style={styles.logoutButton}
          activeOpacity={0.8}
          onPress={handleLogout}
        >
          <Ionicons name="log-out-outline" size={27} color="#ad1818" />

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
    fontSize: 22,
    fontWeight: "700",
    color: "#172126",
  },

  content: {
    flexGrow: 1,
    paddingHorizontal: 26,
    paddingTop: 48,
    paddingBottom: 35,
  },

  card: {
    minHeight: 105,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginBottom: 14,

    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 14,

    borderWidth: 1,
    borderColor: "#eeeeee",

    elevation: 3,
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: {
      width: 0,
      height: 2,
    },
  },

  cardDetails: {
    flex: 1,
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 7,
  },

  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#172126",
    textAlign: "right",
  },

  cardSubtitle: {
    fontSize: 13,
    color: "#858585",
    textAlign: "right",
  },

  statusBadge: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },

  connectedBadge: {
    backgroundColor: "#dcfce7",
  },

  disconnectedBadge: {
    backgroundColor: "#fce7e7",
  },

  unknownBadge: {
    backgroundColor: "#eeeeee",
  },

  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },

  connectedText: {
    color: "#07966c",
  },

  disconnectedText: {
    color: "#ad1818",
  },

  unknownText: {
    color: "#777777",
  },

  logoutButton: {
    minHeight: 68,
    backgroundColor: "#fce7e7",
    borderRadius: 16,
    marginTop: 24,

    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,

    elevation: 2,
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: {
      width: 0,
      height: 2,
    },
  },

  logoutText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#ad1818",
  },
});
