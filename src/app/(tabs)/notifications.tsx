import Svg, {
  Defs,
  RadialGradient,
  Stop,
  Rect,
} from "react-native-svg";
import { router, useFocusEffect } from "expo-router";
import {
  ArrowRight,
  CircleCheck,
  TriangleAlert,
  CreditCard,
  Clock,
  Info,
} from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getToken } from "../../auth";
import { API_URL } from "../../config";

type NotificationItem = {
  id: number;
  title: string;
  message: string;
  type: "success" | "warning" | "error" | "info";
  created_at: string;
  is_read: boolean;
};

type NotificationsResponse = {
  count: number;
  unread_count: number;
  results: NotificationItem[];
};

const COLORS = {
  background: "#FFFFFF",
  primary: "#12B886",
  success: "#438A70",
  error: "#A65F63",
  wallet: "#827553",
  text: "#343D38",
  description: "#626B65",
  secondary: "#858D87",
  border: "#E8EBE6",
};

const FONTS = {
  regular: "Vazirmatn_400Regular",
  medium: "Vazirmatn_500Medium",
  semiBold: "Vazirmatn_600SemiBold",
  bold: "Vazirmatn_700Bold",
};

// تعیین رنگ و آیکون براساس نوع اعلان
function getNotificationStyle(item: NotificationItem) {
  const content = `${item.title} ${item.message}`;

  const isLowBalance =
    /موجودی.{0,30}کافی نیست|موجودی ناکافی|کمبود موجودی|موجودی.{0,20}کم است/.test(
      content
    );

  if (isLowBalance) {
    return {
      Icon: CreditCard,
      color: COLORS.wallet,
    };
  }

  switch (item.type) {
    case "success":
      return {
        Icon: CircleCheck,
        color: COLORS.success,
      };

    case "warning":
    case "error":
      return {
        Icon: TriangleAlert,
        color: COLORS.error,
      };

    case "info":
      return {
        Icon: content.includes("فردا") ? Clock : Info,
        color: COLORS.success,
      };

    default:
      return {
        Icon: Info,
        color: COLORS.secondary,
      };
  }
}

// نمایش تاریخ و ساعت به فارسی
function formatNotificationTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const today = new Date();
  const yesterday = new Date();

  yesterday.setDate(today.getDate() - 1);

  const time = date.toLocaleTimeString("fa-IR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  if (date.toDateString() === today.toDateString()) {
    return `امروز، ساعت ${time}`;
  }

  if (date.toDateString() === yesterday.toDateString()) {
    return `دیروز، ساعت ${time}`;
  }

  return `${date.toLocaleDateString("fa-IR")}، ${time}`;
}

export default function NotificationsScreen() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const readingIds = useRef(new Set<number>());

  // دریافت اعلان‌ها از بک‌اند
  const loadNotifications = useCallback(async () => {
    try {
      setError("");

      const token = await getToken();

      if (!token) {
        setError("ابتدا وارد حساب کاربری شوید.");
        return;
      }

      const response = await fetch(
        `${API_URL}/api/self/notifications/`,
        {
          headers: {
            Accept: "application/json",
            Authorization: `Token ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "دریافت اعلان‌ها ناموفق بود."
        );
      }

      const result = data as NotificationsResponse;

      setItems(result.results);
      setUnreadCount(result.unread_count);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "ارتباط با سرور برقرار نشد."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // به‌روزرسانی هنگام ورود به صفحه
  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications])
  );

  // تغییر وضعیت اعلان به خوانده‌شده
  const markAsRead = async (item: NotificationItem) => {
    if (item.is_read || readingIds.current.has(item.id)) {
      return;
    }

    readingIds.current.add(item.id);

    try {
      setError("");

      const token = await getToken();

      if (!token) {
        setError("ابتدا وارد حساب کاربری شوید.");
        return;
      }

      const response = await fetch(
        `${API_URL}/api/self/notifications/${item.id}/read/`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            Authorization: `Token ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "تغییر وضعیت اعلان ناموفق بود."
        );
      }

      setItems((previous) =>
        previous.map((notification) =>
          notification.id === item.id
            ? { ...notification, is_read: true }
            : notification
        )
      );

      setUnreadCount((count) => Math.max(0, count - 1));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "تغییر وضعیت اعلان ناموفق بود."
      );
    } finally {
      readingIds.current.delete(item.id);
    }
  };

  // طراحی هر کارت اعلان
  const renderNotification = ({
    item,
  }: {
    item: NotificationItem;
  }) => {
    const { Icon, color } = getNotificationStyle(item);

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => markAsRead(item)}
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}، ${
          item.is_read ? "خوانده شده" : "خوانده نشده"
        }`}
      >
        <View style={styles.cardHeader}>
          <View style={styles.timeContainer}>
            {!item.is_read && <View style={styles.unreadDot} />}

            <Text style={styles.time}>
              {formatNotificationTime(item.created_at)}
            </Text>
          </View>

          <Text style={styles.cardTitle}>
            {item.title}
          </Text>

          <Icon
            size={24}
            color={color}
            strokeWidth={1.8}
          />
        </View>

        <Text style={styles.message}>
          {item.message}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top"]}
    >
      <View style={styles.container}>

        {/* دایره‌های پس‌زمینه */}

        {/* پس‌زمینه صفحه */}

        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
        <Defs>
        {/* دایره سبز بالا سمت چپ */}

        <RadialGradient
          id="topGradient"
          cx="0%"
          cy="7%"
          rx="78%"
          ry="42%"
        >
        <Stop
          offset="0%"
          stopColor="#F2FFF6"
          stopOpacity={1}
        />

        <Stop
          offset="50%"
          stopColor="#F2FFF6"
          stopOpacity={1}
        />

        <Stop
          offset="75%"
          stopColor="#F2FFF6"
          stopOpacity={0.65}
        />

        <Stop
          offset="100%"
          stopColor="#F2FFF6"
          stopOpacity={0}
        />
      </RadialGradient>

      {/* دایره کرم پایین سمت راست */}

      <RadialGradient
        id="bottomGradient"
        cx="90%"
        cy="90%"
        rx="120%"
        ry="42%"
      >
      
        <Stop
          offset="0%"
          stopColor="#F8F2E9"
          stopOpacity={1}
        />

        <Stop
          offset="50%"
          stopColor="#F8F2E9"
          stopOpacity={1}
        />

        <Stop
          offset="75%"
          stopColor="#F8F2E9"
          stopOpacity={0.65}
        />

        <Stop
          offset="100%"
          stopColor="#F8F2E9"
          stopOpacity={0}
        />
      </RadialGradient>
    </Defs>

    <Rect
      width="100%"
      height="100%"
      fill="url(#topGradient)"
    />

    <Rect
      width="100%"
      height="100%"
      fill="url(#bottomGradient)"
    />
  </Svg>
</View>

      

        {/* هدر صفحه */}

        <View style={styles.header}>
          <View style={styles.headerPlaceholder} />

          <Text style={styles.title}>
            اعلان‌ها
          </Text>

          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            accessibilityLabel="بازگشت"
          >
            <ArrowRight
              size={24}
              color={COLORS.text}
              strokeWidth={2.2}
            />
          </TouchableOpacity>
        </View>

        {/* تعداد اعلان‌های خوانده‌نشده */}

        {unreadCount > 0 && (
          <Text style={styles.unreadCount}>
            {unreadCount.toLocaleString("fa-IR")} اعلان خوانده‌نشده
          </Text>
        )}

        {/* مدیریت خطا */}

        {!!error && (
          <Text style={styles.error}>
            {error}
          </Text>
        )}

        {/* بارگذاری و لیست اعلان‌ها */}

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator
              size="large"
              color={COLORS.primary}
            />
          </View>
        ) : (
          <FlatList
            style={styles.list}
            contentContainerStyle={styles.listContent}
            data={items}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderNotification}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                colors={[COLORS.primary]}
                tintColor={COLORS.primary}
                onRefresh={() => {
                  setRefreshing(true);
                  loadNotifications();
                }}
              />
            }
            ListEmptyComponent={
              !error ? (
                <View style={styles.emptyContainer}>
                  <Info
                    size={32}
                    color={COLORS.secondary}
                    strokeWidth={1.5}
                  />

                  <Text style={styles.emptyText}>
                    هنوز اعلانی وجود ندارد.
                  </Text>
                </View>
              ) : null
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    overflow: "hidden",
  },

  topCircle: {
    position: "absolute",
    top: -150,
    left: -150,
    width: 400,
    height: 400,
    borderRadius: 200,
    backgroundColor: "#F2FFF6",
  },

  bottomCircle: {
    position: "absolute",
    bottom: -180,
    right: -160,
    width: 440,
    height: 440,
    borderRadius: 220,
    backgroundColor: "#F8F2E9",
  },

  header: {
    direction: "ltr",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginTop: 16,
    marginBottom: 24,
    height: 40,
  },

  headerPlaceholder: {
    width: 40,
  },

  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },

  title: {
    flex: 1,
    fontSize: 18,
    fontFamily: FONTS.bold,
    color: COLORS.text,
    textAlign: "center",
  },

  unreadCount: {
    fontSize: 11,
    fontFamily: FONTS.regular,
    color: COLORS.secondary,
    textAlign: "right",
    paddingHorizontal: 16,
    marginBottom: 10,
  },

  list: {
    flex: 1,
  },

  listContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },

  card: {
    width: "100%",
    minHeight: 112,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    justifyContent: "center",
  },

  cardHeader: {
    direction: "ltr",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },

  cardTitle: {
    flex: 1,
    fontSize: 14,
    fontFamily: FONTS.semiBold,
    color: COLORS.text,
    textAlign: "right",
    writingDirection: "rtl",
  },

  timeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: "35%",
  },

  time: {
    flexShrink: 1,
    fontSize: 10,
    fontFamily: FONTS.regular,
    color: COLORS.secondary,
    textAlign: "left",
  },

  message: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.description,
    lineHeight: 20,
    textAlign: "right",
    writingDirection: "rtl",
    paddingRight: 32,
    marginTop: 4,
  },

  unreadDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyContainer: {
    alignItems: "center",
    marginTop: 80,
    gap: 12,
  },

  emptyText: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.secondary,
    textAlign: "center",
  },

  error: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.error,
    textAlign: "right",
    marginHorizontal: 16,
    marginBottom: 12,
  },
});