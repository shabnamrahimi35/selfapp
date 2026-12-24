
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

async function getItem(key: string) {
  if (Platform.OS === "web") {
    return localStorage.getItem(key);
  }

  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string) {
  if (Platform.OS === "web") {
    localStorage.setItem(key, value);
    return;
  }

  await SecureStore.setItemAsync(key, value);
}

async function removeItem(key: string) {
  if (Platform.OS === "web") {
    localStorage.removeItem(key);
    return;
  }

  await SecureStore.deleteItemAsync(key);
}

export async function saveLogin(token: string, username: string) {
  await setItem("token", token);
  await setItem("username", username);
}

export async function getToken() {
  return getItem("token");
}

export async function getUsername() {
  return getItem("username");
}

export async function clearLogin() {
  await removeItem("token");
  await removeItem("username");
}

export async function hasSeenWelcome() {
  return (await getItem("seenWelcome")) === "1";
}

export async function setSeenWelcome() {
  await setItem("seenWelcome", "1");
}

export async function resetWelcomeForTest() {
  await removeItem("seenWelcome");
}
