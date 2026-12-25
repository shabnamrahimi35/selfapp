import {
  Vazirmatn_400Regular,
  Vazirmatn_500Medium,
  Vazirmatn_600SemiBold,
  Vazirmatn_700Bold,
} from "@expo-google-fonts/vazirmatn";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { Stack, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect } from "react";
import {
  ActivityIndicator,
  AppState,
  DeviceEventEmitter,
  Platform,
  View,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { getToken, getUsername } from "../auth";
import { API_URL } from "../config";

const CHANNEL_ID = "selfapp-alerts";
const INTERVAL_MS = 30_000;

type ServerNotification = {
  id: number;
  title: string;
  message: string;
  created_at: string;
  is_read: boolean;
};

function fingerprint(value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  }
  return (hash >>> 0).toString(16);
}

if (Platform.OS === "android" || Platform.OS === "ios") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

function NotificationWatcher() {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS !== "android" && Platform.OS !== "ios") return;

    let disposed = false;
    let busy = false;
    let askedPermission = false;
    let channelReady = false;
    const seenByAccount = new Map<string, Set<string>>();

    const isActive = () => !disposed && AppState.currentState === "active";

    async function poll() {
      if (busy || !isActive()) return;
      busy = true;
      try {
        const token = await getToken();
        const username = await getUsername();
        if (!token || !username || !isActive()) return;

        const belongsToCurrentAccount = async () =>
          isActive() && (await getToken()) === token && isActive();

        const result = await fetch(
          `${API_URL}/api/self/notifications/?unread=1`,
          {
            headers: {
              Accept: "application/json",
              Authorization: `Token ${token}`,
            },
          },
        );
        if (!result.ok || !(await belongsToCurrentAccount())) return;
        const data = await result.json();
        if (!(await belongsToCurrentAccount())) return;
        const items: ServerNotification[] = Array.isArray(data.results)
          ? data.results
          : [];
        DeviceEventEmitter.emit("selfapp:unread", {
          username,
          count: Number(data.unread_count) || 0,
        });

        if (Platform.OS === "android" && !channelReady) {
          await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
            name: "اعلان‌های رزرو غذا",
            importance: Notifications.AndroidImportance.HIGH,
            sound: "default",
          });
          channelReady = true;
        }

        let permission = await Notifications.getPermissionsAsync();
        if (
          !permission.granted &&
          permission.canAskAgain &&
          !askedPermission &&
          isActive()
        ) {
          askedPermission = true;
          permission = await Notifications.requestPermissionsAsync();
        }
        if (!permission.granted || !(await belongsToCurrentAccount())) return;

        // مستقل از وضعیت خوانده‌شدن در بک‌اند: نمایش تکراری روی همین گوشی ممنوع.
        const accountKey = "selfapp.shown." + fingerprint(username);
        let seen = seenByAccount.get(accountKey);
        if (!seen) {
          try {
            const saved = await SecureStore.getItemAsync(accountKey);
            const decoded = saved ? JSON.parse(saved) : [];
            seen = new Set<string>(
              Array.isArray(decoded)
                ? decoded.filter((v): v is string => typeof v === "string")
                : [],
            );
          } catch {
            seen = new Set<string>();
          }
          seenByAccount.set(accountKey, seen);
        }

        // جلوگیری از نمایش تعداد زیادی بنر همزمان.
        let shown = 0;
        for (const item of items) {
          if (shown >= 3 || !(await belongsToCurrentAccount())) break;
          if (
            !Number.isFinite(item.id) ||
            item.is_read ||
            typeof item.title !== "string" ||
            typeof item.message !== "string"
          )
            continue;
          const key = fingerprint(`${item.id}:${item.created_at}`);
          if (seen.has(key)) continue;

          await Notifications.scheduleNotificationAsync({
            content: {
              title: item.title,
              body: item.message,
              sound: "default",
              data: {
                source: "selfapp",
                account: accountKey,
                notificationId: item.id,
              },
            },
            trigger:
              Platform.OS === "android" ? { channelId: CHANNEL_ID } : null,
          });
          seen.add(key);
          shown += 1;
          // API حداکثر ۱۰۰ اعلان برمی‌گرداند؛ تاریخچه محلی محدود و کم‌حجم می‌ماند.
          while (seen.size > 120) {
            const oldest = seen.values().next().value;
            if (oldest === undefined) break;
            seen.delete(oldest);
          }
          try {
            await SecureStore.setItemAsync(
              accountKey,
              JSON.stringify([...seen]),
            );
          } catch {
            // در صورت خطای ذخیره‌سازی، جلوگیری از تکرار تا پایان این اجرا برقرار است.
          }
        }
      } catch (error) {
        if (__DEV__) console.log("Notification polling:", error);
      } finally {
        busy = false;
      }
    }

    const timer = setInterval(() => {
      void poll();
    }, INTERVAL_MS);
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") void poll();
    });
    const onResponse = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data;
        if (data?.source !== "selfapp") return;
        void (async () => {
          const username = await getUsername();
          const token = await getToken();
          if (
            !disposed &&
            username &&
            token &&
            data.account === "selfapp.shown." + fingerprint(username)
          ) {
            router.push("/(tabs)/notifications");
          }
        })().catch(() => {});
      },
    );
    void poll();

    return () => {
      disposed = true;
      clearInterval(timer);
      appState.remove();
      onResponse.remove();
    };
  }, [router]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Vazirmatn_400Regular,
    Vazirmatn_500Medium,
    Vazirmatn_600SemiBold,
    Vazirmatn_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#438A70" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }} />
      <NotificationWatcher />
    </GestureHandlerRootView>
  );
}
