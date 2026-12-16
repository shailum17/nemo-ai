import { View } from "react-native";
import { usePathname, router, Redirect } from "expo-router";
import {
  House,
  Wallet,
  ChartPie,
  UserRound,
  type LucideIcon,
} from "lucide-react-native";
import { C, S, T, Tap } from "./ui";
import Nemo from "./nemo/Nemo";
import { useApp } from "./store";
export function Guard({ children }: { children: React.ReactNode }) {
  const { signed, data } = useApp();
  return signed && data.complete ? <>{children}</> : <Redirect href="/" />;
}
export function Tabs() {
  const path = usePathname();
  function tab(to: string, Icon: LucideIcon, name: string) {
    const active = path === to;
    return (
      <Tap
        style={{ ...S.center, flex: 1, gap: 4, minHeight: 56 }}
        onPress={() => {
          if (!active) router.replace(to);
        }}
      >
        <Icon
          size={22}
          strokeWidth={active ? 2.6 : 1.8}
          color={active ? C.deep : "#758A83"}
        />
        <T size={11} weight="bold" color={active ? C.deep : "#647972"}>
          {name}
        </T>
      </Tap>
    );
  }
  return (
    <View
      style={{
        ...S.between,
        backgroundColor: C.white,
        borderTopWidth: 1,
        borderColor: C.line,
        paddingHorizontal: 12,
        paddingVertical: 7,
        gap: 1,
      }}
    >
      {tab("/", House, "Home")}
      {tab("/money", Wallet, "Money")}
      <View style={{ alignItems: "center", flex: 1 }}>
        <View
          style={{
            backgroundColor: C.pale,
            width: 62,
            height: 62,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 31,
            marginTop: -25,
            borderWidth: 4,
            borderColor: "white",
          }}
        >
          <Nemo size={68} onPress={() => router.push("/chat")} />
        </View>
        <Tap onPress={() => router.push("/chat")}>
          <T size={11} color={C.deep} weight="bold">
            Ask Nemo
          </T>
        </Tap>
      </View>
      {tab("/plan", ChartPie, "Plan")}
      {tab("/me", UserRound, "Me")}
    </View>
  );
}
