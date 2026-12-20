import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { createClient } from "@supabase/supabase-js";
const host =
  Platform.OS === "web"
    ? window.location.hostname
    : Constants.expoConfig?.hostUri?.split(":")[0] || "127.0.0.1";
export const base = (
  process.env.EXPO_PUBLIC_API_URL?.trim() || "http://" + host + ":8080"
).replace(/\/+$/, "");
const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim(),
  key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
export const configError = key?.startsWith("sb_secret_")
  ? "Remove the private Supabase key from Expo and use the publishable key."
  : url && !key
    ? "Cloud sign-in needs EXPO_PUBLIC_SUPABASE_ANON_KEY. Set the Supabase publishable key and reload the app."
    : key && !url
      ? "Cloud sign-in needs EXPO_PUBLIC_SUPABASE_URL. Set the project URL and reload the app."
      : Platform.OS === "android" &&
          !__DEV__ &&
          /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(base)
        ? "This build points to the phone itself. Set EXPO_PUBLIC_API_URL in Expo and rebuild the app."
        : "";
const storage =
  Platform.OS === "web"
    ? {
        getItem: async (k: string) => localStorage.getItem(k),
        setItem: async (k: string, v: string) => localStorage.setItem(k, v),
        removeItem: async (k: string) => localStorage.removeItem(k),
      }
    : {
        getItem: SecureStore.getItemAsync,
        setItem: SecureStore.setItemAsync,
        removeItem: SecureStore.deleteItemAsync,
      };
// Supabase consumes the recovery fragment during client initialization, before
// React may have mounted. Keep that session separate from a normal sign-in.
export const recoveryLink =
  Platform.OS === "web" &&
  (new URLSearchParams(window.location.hash.slice(1)).get("type") ===
    "recovery" ||
    new URLSearchParams(window.location.search).get("type") === "recovery");
export const cloud =
  !configError && url && key
    ? createClient(url, key, {
        auth: {
          storage,
          persistSession: !recoveryLink,
          autoRefreshToken: true,
          detectSessionInUrl: Platform.OS === "web",
        },
      })
    : null;
export const token = async () =>
  cloud
    ? (await cloud.auth.getSession()).data.session?.access_token
    : storage.getItem("nemo.token");
export async function setToken(value?: string) {
  if (value) await storage.setItem("nemo.token", value);
  else if (cloud) await cloud.auth.signOut({ scope: "local" });
  else await storage.removeItem("nemo.token");
}
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
  progress?: (n: number) => void,
): Promise<T> {
  if (configError) throw new Error(configError);
  const auth = await token();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, base + path);
    // A sleeping Render instance can take about a minute to start.
    xhr.timeout = 90000;
    if (auth) xhr.setRequestHeader("Authorization", "Bearer " + auth);
    if (body && !(body instanceof FormData))
      xhr.setRequestHeader("Content-Type", "application/json");
    if (progress)
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) progress(e.loaded / e.total);
      };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 400) reject(new ApiError(data.message, xhr.status));
        else resolve(data);
      } catch {
        reject(new Error("Unexpected server response. Check the API address."));
      }
    };
    xhr.ontimeout = () =>
      reject(
        new Error(
          "Nemo took too long to respond. The server may be starting up. Please retry.",
        ),
      );
    xhr.onerror = () =>
      reject(
        new Error(
          "Can’t reach Nemo at " +
            base +
            ". Check your connection and try again.",
        ),
      );
    xhr.send(body instanceof FormData ? body : JSON.stringify(body));
  });
}
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Please try again.";
