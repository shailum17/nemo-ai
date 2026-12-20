import { Platform, View } from "react-native";
import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  useFonts,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { Provider } from "../src/store";
import { recoveryLink } from "../src/lib/api";
import ResetPassword from "../src/ResetPassword";
import { NotificationHandler } from "../src/lib/notifications";
import { C } from "../src/ui";
import Nemo from "../src/nemo/Nemo";
export default function Layout() {
  const [fonts, error] = useFonts({
    Medium: PlusJakartaSans_500Medium,
    Jakarta: PlusJakartaSans_400Regular,
    Bold: PlusJakartaSans_700Bold,
    ExtraBold: PlusJakartaSans_800ExtraBold,
  });
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: "#DCEBE5" }}>
        <View
          style={{
            width: "100%",
            maxWidth: Platform.OS === "web" ? 1120 : 540,
            flex: 1,
            alignSelf: "center",
            backgroundColor: C.bg,
          }}
        >
          {recoveryLink ? (
            <ResetPassword />
          ) : fonts || error ? (
            <Provider>
              <NotificationHandler />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: C.bg },
                  animation: "fade",
                }}
              />
            </Provider>
          ) : (
            <View
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Nemo size={180} expression="wave" />
            </View>
          )}
        </View>
      </View>
    </SafeAreaProvider>
  );
}
