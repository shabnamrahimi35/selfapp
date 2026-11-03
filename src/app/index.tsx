import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { getToken, saveLogin } from "../auth";
import { API_URL } from "../config";

export default function LoginScreen() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    getToken().then((token) => {
      if (token) {
        router.replace("/home");
      } else {
        setChecking(false);
      }
    });
  }, []);

  const handleLogin = async () => {
    if (!username || !password) {
      Alert.alert("خطا", "نام کاربری و رمز عبور را وارد کنید");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/accounts/api/login/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.ok) {
        await saveLogin(data.token, data.username);
        router.replace("/home");
      } else {
        Alert.alert("خطا", data.error || "ورود ناموفق بود");
      }
    } catch (e) {
      Alert.alert("خطا", "اتصال به سرور برقرار نشد");
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return <View style={{ flex: 1, backgroundColor: "#10b981" }} />;
  }

  return (
    <ImageBackground
      source={require("../../assets/images/campus.png")}
      style={styles.bg}
      resizeMode="cover"
    >
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerWrap}>
            <View style={styles.halo} />
            <View style={styles.header}>
              <View style={styles.logoCircle}>
                <Image
                  source={require("../../assets/images/logo.png")}
                  style={styles.logo}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.title}>رزرو اتوماتیک غذای سلف</Text>
              <Text style={styles.title}>به اپلیکیشن ما خوش آمدید</Text>
            </View>
          </View>

          <View style={styles.form}>
            <View style={styles.inputBox}>
              <Ionicons name="person-outline" size={24} color="#1f2937" />
              <View style={styles.inputContent}>
                <Text style={styles.label}>نام کاربری</Text>
                <TextInput
                  style={styles.input}
                  placeholder="نام کاربری را وارد کنید"
                  placeholderTextColor="#6b7280"
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                />
              </View>
            </View>

            <View style={styles.inputBox}>
              <Ionicons name="lock-closed-outline" size={24} color="#1f2937" />
              <View style={styles.inputContent}>
                <Text style={styles.label}>رمز عبور</Text>
                <TextInput
                  style={styles.input}
                  placeholder="رمز را وارد کنید"
                  placeholderTextColor="#6b7280"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                />
              </View>
            </View>

            <View style={styles.pill}>
              <Text style={styles.pillText}>رمز عبور را فراموش کرده اید؟</Text>
            </View>

            <TouchableOpacity
              style={styles.button}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#042f2c" />
              ) : (
                <Text style={styles.buttonText}>ورود</Text>
              )}
            </TouchableOpacity>

            <View style={[styles.pill, { marginTop: "auto" }]}>
              <Text style={styles.pillText}>
                حساب کاربری ندارید؟{" "}
                <Text
                  style={styles.link}
                  onPress={() => router.push("/register")}
                >
                  {" "}
                  ثبت نام کنید{" "}
                </Text>
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  scroll: { flexGrow: 1 },
  headerWrap: { marginBottom: 28 },
  halo: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "100%",
    marginBottom: -25,
    paddingBottom: 25,
    backgroundColor: "rgba(220,238,253,0.92)",
    borderBottomLeftRadius: 140,
    borderBottomRightRadius: 140,
    transform: [{ translateY: 22 }],
  },
  header: {
    backgroundColor: "#10b981",
    paddingTop: 60,
    paddingBottom: 36,
    alignItems: "center",
    borderBottomLeftRadius: 140,
    borderBottomRightRadius: 140,
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
    overflow: "hidden",
  },
  logo: { width: "80%", height: "80%" },
  title: { fontSize: 19, fontWeight: "700", color: "#042f2c", marginBottom: 6 },
  form: { flex: 1, paddingHorizontal: 24, paddingBottom: 30 },
  inputBox: {
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: "#1f2937",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 20,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  inputContent: { flex: 1 },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1f2937",
    textAlign: "right",
  },
  input: { fontSize: 15, color: "#374151", textAlign: "right", padding: 0 },
  pill: {
    alignSelf: "center",
    backgroundColor: "rgba(255,255,255,0.6)",
    borderRadius: 30,
    paddingVertical: 12,
    paddingHorizontal: 28,
    marginBottom: 20,
  },
  pillText: { fontSize: 14, fontWeight: "700", color: "#111827" },
  link: { color: "#065f46" },
  button: {
    height: 52,
    backgroundColor: "#10b981",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  buttonText: { fontSize: 18, fontWeight: "700", color: "#042f2c" },
});
