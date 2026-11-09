import * as SecureStore from "expo-secure-store";

export async function saveLogin(token: string, username: string) {
  await SecureStore.setItemAsync("token", token);
  await SecureStore.setItemAsync("username", username);
}

export async function getToken() {
  return SecureStore.getItemAsync("token");
}

export async function getUsername() {
  return SecureStore.getItemAsync("username");
}

export async function clearLogin() {
  await SecureStore.deleteItemAsync("token");
  await SecureStore.deleteItemAsync("username");
}

export async function hasSeenWelcome() {
  return (await SecureStore.getItemAsync("seenWelcome")) === "1";
}

export async function setSeenWelcome() {
  await SecureStore.setItemAsync("seenWelcome", "1");
}
export async function resetWelcomeForTest() {
  await SecureStore.deleteItemAsync("seenWelcome");
}
