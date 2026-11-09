import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { saveLogin } from "../auth";
import AuthHeader from "../components/AuthHeader";
import { API_URL } from "../config";

export default function LoginScreen() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();

  const handleLogin = async () => {
    if (!username.trim() || !password) {
      Alert.alert("خطا", "نام کاربری و رمز عبور را وارد کنید");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/auth/login/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username.trim(),
          password: password,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        await saveLogin(data.token, data.user.username);
        router.replace("/home");
      } else {
        Alert.alert(
          "خطا",
          typeof data.detail === "string" ? data.detail : "ورود ناموفق بود",
        );
      }
    } catch (error) {
      console.error("Login error:", error);
      Alert.alert("خطا", "اتصال به سرور برقرار نشد");
    } finally {
      setLoading(false);
    }
  };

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
          <AuthHeader
            title="رزرو اتوماتیک غذای سلف"
            subtitle="به اپلیکیشن ما خوش آمدید"
            curve={44}
          />

          <View style={styles.form}>
            <View style={styles.inputBox}>
              <Ionicons name="person-outline" size={26} color="#111" />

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
              <Ionicons name="lock-closed-outline" size={26} color="#111" />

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

            <TouchableOpacity
              style={styles.pill}
              onPress={() => router.push("/forgot-password")}
            >
              <Text style={styles.pillText}>رمز عبور را فراموش کرده اید؟</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.button}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#000" />
              ) : (
                <Text style={styles.buttonText}>ورود</Text>
              )}
            </TouchableOpacity>

            <View style={[styles.pill, { marginTop: "auto", marginBottom: 0 }]}>
              <Text style={styles.pillText}>
                حساب کاربری ندارید؟{" "}
                <Text
                  style={styles.link}
                  onPress={() => router.push("/register")}
                >
                  ثبت نام کنید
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
  bg: {
    flex: 1,
  },

  scroll: {
    flexGrow: 1,
    paddingBottom: 80,
  },

  form: {
    flex: 1,
    paddingHorizontal: 26,
    paddingTop: 15,
    paddingBottom: 30,
  },

  inputBox: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 16,
    height: 76,
    paddingHorizontal: 22,
    marginBottom: 38,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 16,
  },

  inputContent: {
    flex: 1,
    justifyContent: "center",
  },

  label: {
    fontSize: 16,
    fontWeight: "500",
    color: "#111",
    textAlign: "right",
  },

  input: {
    fontSize: 15,
    color: "#374151",
    textAlign: "right",
    padding: 0,
  },

  pill: {
    alignSelf: "center",
    backgroundColor: "rgba(255,255,255,0.6)",
    borderRadius: 30,
    paddingVertical: 12,
    paddingHorizontal: 28,
    marginBottom: 26,
  },

  pillText: {
    fontSize: 17,
    fontWeight: "700",
    color: "#000",
  },

  link: {
    color: "#047857",
  },

  button: {
    height: 70,
    backgroundColor: "#10b981",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 4,
    marginBottom: 26,
  },

  buttonText: {
    fontSize: 22,
    fontWeight: "700",
    color: "#000",
  },
});
