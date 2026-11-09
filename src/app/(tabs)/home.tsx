import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { clearLogin, getUsername } from "../../auth";

export default function HomeScreen() {
  const router = useRouter();
  const [username, setUsername] = useState("");

  useEffect(() => {
    getUsername().then((u) => setUsername(u ?? ""));
  }, []);

  const handleLogout = async () => {
    await clearLogin();
    router.replace("/login");
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>خوش آمدی {username}</Text>

      <Text style={styles.subtitle}>منوی غذا به‌زودی اینجا می‌آید</Text>

      <TouchableOpacity style={styles.button} onPress={handleLogout}>
        <Text style={styles.buttonText}>خروج</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ecfdf5",
    padding: 24,
  },

  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#042f2c",
    marginBottom: 8,
    textAlign: "center",
  },

  subtitle: {
    fontSize: 15,
    color: "#374151",
    marginBottom: 32,
    textAlign: "center",
  },

  button: {
    height: 48,
    paddingHorizontal: 40,
    backgroundColor: "#10b981",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  buttonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#042f2c",
  },
});
