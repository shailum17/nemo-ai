import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { createClient } from "@supabase/supabase-js";
const host =
  Platform.OS === "web"
    ? window.location.hostname
    : Constants.expoConfig?.hostUri?.split(":")[0] || "127.0.0.1";
export const base =
  process.env.EXPO_PUBLIC_API_URL || "http://" + host + ":8080";
const url = process.env.EXPO_PUBLIC_SUPABASE_URL,
  key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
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
export const cloud =
  url && key
    ? createClient(url, key, {
        auth: {
          storage,
          persistSession: true,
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
  const auth = await token();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, base + path);
    xhr.timeout = 45000;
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
    xhr.onerror = xhr.ontimeout = () =>
      reject(
        new Error("Can’t reach Nemo. Check your connection and API address."),
      );
    xhr.send(body instanceof FormData ? body : JSON.stringify(body));
  });
}
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Please try again.";
