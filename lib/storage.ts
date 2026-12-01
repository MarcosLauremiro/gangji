import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const PREFIX = "vira:";

/** Cache local em JSON (catálogo, cartas, baralhos próprios). */
export async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function writeJson(key: string, value: unknown) {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Cache é só conveniência: se falhar, o app segue
  }
}

const TOKEN_KEY = "vira.session";

/** Token de sessão: guardado no cofre do aparelho (no navegador, no armazenamento comum). */
export async function readToken(): Promise<string | null> {
  try {
    return Platform.OS === "web"
      ? await AsyncStorage.getItem(PREFIX + TOKEN_KEY)
      : await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function writeToken(token: string | null) {
  try {
    if (Platform.OS === "web") {
      if (token) await AsyncStorage.setItem(PREFIX + TOKEN_KEY, token);
      else await AsyncStorage.removeItem(PREFIX + TOKEN_KEY);
    } else if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // ignora
  }
}

/** Apaga tudo o que o app guardou no aparelho (só usado pelo botão de desenvolvimento). */
export async function clearAll() {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
    if (keys.length) await AsyncStorage.multiRemove(keys);
  } catch {
    // ignora
  }
  await writeToken(null);
}

/**
 * Troque este valor pra zerar o app UMA vez na próxima abertura em
 * desenvolvimento (Expo Go), como se fosse o primeiro acesso.
 * Na versão da loja isto não faz nada.
 */
export const DEV_RESET_ID = "2026-12-01";
const DEV_RESET_KEY = "dev-reset"; // fora do prefixo: sobrevive ao clearAll

export async function runDevResetOnce() {
  if (!__DEV__) return;
  try {
    if ((await AsyncStorage.getItem(DEV_RESET_KEY)) === DEV_RESET_ID) return;
    await clearAll();
    await AsyncStorage.setItem(DEV_RESET_KEY, DEV_RESET_ID);
  } catch {
    // ignora
  }
}
