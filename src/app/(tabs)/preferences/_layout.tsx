import { Stack } from "expo-router";

export default function PreferencesLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="food-preferences" />
      <Stack.Screen name="schedule" />
    </Stack>
  );
}
