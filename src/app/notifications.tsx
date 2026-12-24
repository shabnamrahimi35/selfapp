
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { getToken } from "../auth";
import { API_URL } from "../config";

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

export default function NotificationsScreen() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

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

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markAsRead = async (item: NotificationItem) => {
    if (item.is_read) return;

    try {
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
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>اعلان‌ها</Text>
      <Text style={styles.subtitle}>
        {`اعلان‌های خوانده‌نشده: ${unreadCount}`}
      </Text>

      {loading ? (
        <ActivityIndicator size="large" color="#059669" />
      ) : (
        <>
          {!!error && (
            <Text style={styles.error}>{error}</Text>
          )}

          <FlatList
            style={styles.list}
            data={items}
            keyExtractor={(item) => String(item.id)}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadNotifications();
                }}
              />
            }
            ListEmptyComponent={
              <Text style={styles.empty}>
                هنوز اعلانی وجود ندارد.
              </Text>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => markAsRead(item)}
                style={[
                  styles.card,
                  !item.is_read && styles.unreadCard,
                ]}
              >
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>
                    {item.title}
                  </Text>
                  {!item.is_read && (
                    <View style={styles.dot} />
                  )}
                </View>

                <Text style={styles.message}>
                  {item.message}
                </Text>

                <Text style={styles.meta}>
                  {new Date(item.created_at).toLocaleString(
                    "fa-IR"
                  )}
                </Text>

                <Text style={styles.action}>
                  {item.is_read
                    ? "خوانده شده"
                    : "برای علامت‌گذاری، لمس کنید"}
                </Text>
              </TouchableOpacity>
            )}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f0fdf4",
    paddingTop: 56,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: "#064e3b",
    textAlign: "right",
  },
  subtitle: {
    fontSize: 14,
    color: "#047857",
    textAlign: "right",
    marginTop: 8,
    marginBottom: 20,
  },
  list: {
    flex: 1,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#d1fae5",
  },
  unreadCard: {
    borderColor: "#10b981",
    borderWidth: 2,
  },
  cardHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: "#064e3b",
    textAlign: "right",
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#059669",
  },
  message: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 24,
    textAlign: "right",
  },
  meta: {
    fontSize: 11,
    color: "#6b7280",
    marginTop: 12,
    textAlign: "right",
  },
  action: {
    fontSize: 12,
    color: "#047857",
    marginTop: 8,
    textAlign: "right",
  },
  empty: {
    textAlign: "center",
    color: "#6b7280",
    marginTop: 40,
  },
  error: {
    color: "#b91c1c",
    textAlign: "right",
    marginBottom: 12,
  },
});
