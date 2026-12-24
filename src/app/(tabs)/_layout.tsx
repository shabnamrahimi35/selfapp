import { Tabs } from "expo-router";
import {
  CalendarDays,
  Heart,
  Home,
  Settings,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,

        tabBarActiveTintColor: "#438A70",
        tabBarInactiveTintColor: "#A0A7A1",

        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          height: 64 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
          borderTopWidth: 1,
          borderTopColor: "#E8EBE6",
          elevation: 0,
        },

        tabBarLabelStyle: {
          fontFamily: "Vazirmatn_500Medium",
          fontSize: 10,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "خانه",
          tabBarIcon: ({ color }) => (
            <Home
              size={24}
              color={color}
              strokeWidth={2}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="preferences"
        options={{
          title: "ترجیحات من",
          tabBarIcon: ({ color }) => (
            <Heart
              size={24}
              color={color}
              strokeWidth={2}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="reservations"
        options={{
          title: "رزروهای من",
          tabBarIcon: ({ color }) => (
            <CalendarDays
              size={24}
              color={color}
              strokeWidth={2}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: "تنظیمات",
          tabBarIcon: ({ color }) => (
            <Settings
              size={24}
              color={color}
              strokeWidth={2}
            />
          ),
        }}
      />

      {/* صفحه اعلان‌ها بدون نمایش تب جداگانه */}

      <Tabs.Screen
        name="notifications"
        options={{
        title: "اعلان‌ها",
        tabBarButton: () => null,
        tabBarItemStyle: {
       display: "none",
    },
  }}
/>
    </Tabs>
  );
}