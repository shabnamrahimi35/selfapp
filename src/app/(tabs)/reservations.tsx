import { StyleSheet, Text, View } from "react-native";

export default function ReservationsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>رزروهای من</Text>
      <Text style={styles.subtitle}>
        لیست رزروهای شما به‌زودی اینجا نمایش داده می‌شود.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f9fafb",
    padding: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#042f2c",
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 15,
    color: "#6b7280",
    textAlign: "center",
  },
});
