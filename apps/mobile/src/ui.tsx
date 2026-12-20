import { type ReactNode, useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
  type TextInputProps,
  type ViewStyle,
  type TextStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  ChevronLeft,
  ChevronRight,
  X,
  type LucideIcon,
} from "lucide-react-native";
import { prettyMonth, shift, monthNow, minor } from "@nemo/shared";
import Nemo from "./nemo/Nemo";
export const C = {
  bg: "#F6F8F5",
  ink: "#102C28",
  soft: "#58716B",
  deep: "#11594C",
  mint: "#76E7CC",
  pale: "#E1F7EE",
  honey: "#FFC553",
  line: "#E0EAE4",
  red: "#B4423D",
  white: "#fff",
};
export const fonts = {
  normal: "Jakarta",
  medium: "Medium",
  bold: "Bold",
  heavy: "ExtraBold",
};
export const S = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  center: { alignItems: "center", justifyContent: "center", gap: 10 },
  group: { gap: 12 },
  line: { height: 1, backgroundColor: C.line },
  card: {
    padding: 18,
    borderRadius: 24,
    backgroundColor: C.white,
    gap: 14,
    borderWidth: 1,
    borderColor: "#E8EEE9",
  },
  field: {
    backgroundColor: C.white,
    borderWidth: 1.4,
    borderColor: "#DAE6E0",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 54,
    color: C.ink,
    fontSize: 16,
    fontFamily: fonts.medium,
  },
  button: {
    paddingHorizontal: 18,
    minHeight: 56,
    borderRadius: 19,
    gap: 9,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.white,
  },
  hero: { borderRadius: 28, padding: 21, gap: 15, overflow: "hidden" },
});
export function T({
  children,
  size = 15,
  color = C.ink,
  weight = "medium",
  style,
  lines,
}: {
  children: ReactNode;
  size?: number;
  color?: string;
  weight?: keyof typeof fonts;
  style?: TextStyle;
  lines?: number;
}) {
  return (
    <Text
      numberOfLines={lines}
      style={[
        {
          fontFamily: fonts[weight],
          fontSize: size,
          color,
          lineHeight: Math.ceil(size * (size > 24 ? 1.22 : 1.45)),
          letterSpacing: size > 24 ? -1.15 : -0.15,
          fontVariant: ["tabular-nums"],
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export const Muted = ({ children }: { children: ReactNode }) => (
  <T size={13} color={C.soft}>
    {children}
  </T>
);
export const Title = ({ children }: { children: ReactNode }) => (
  <T size={28} weight="heavy">
    {children}
  </T>
);
export const Head = ({ children }: { children: ReactNode }) => (
  <T size={18} weight="bold">
    {children}
  </T>
);
export function haptic(warn = false) {
  if (Platform.OS !== "web")
    void Haptics.notificationAsync(
      warn
        ? Haptics.NotificationFeedbackType.Warning
        : Haptics.NotificationFeedbackType.Success,
    ).catch(() => {});
}
type PressProps = {
  onPress: () => void;
  children: ReactNode;
  style?: ViewStyle;
  label?: string;
  disabled?: boolean;
};
export function Tap({ onPress, children, style, label, disabled }: PressProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        if (Platform.OS !== "web")
          void Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        style,
        {
          opacity: disabled ? 0.48 : pressed ? 0.76 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      {children}
    </Pressable>
  );
}
export function Button({
  title,
  onPress,
  kind = "primary",
  icon: Icon,
  busy,
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: "primary" | "quiet" | "light" | "danger" | "mint";
  icon?: LucideIcon;
  busy?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const color =
    kind === "primary" ? C.white : kind === "danger" ? C.red : C.deep;
  return (
    <Tap
      onPress={onPress}
      disabled={busy || disabled}
      style={{
        ...S.button,
        backgroundColor: {
          primary: C.deep,
          quiet: "transparent",
          light: C.pale,
          danger: "#FFF0ED",
          mint: C.mint,
        }[kind],
        ...style,
      }}
    >
      {busy ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {Icon && <Icon size={19} color={color} />}
          <T size={15} weight="bold" color={color}>
            {title}
          </T>
        </>
      )}
    </Tap>
  );
}
export function Round({
  icon: Icon,
  onPress,
  label,
  bg = C.white,
}: {
  icon: LucideIcon;
  onPress: () => void;
  label: string;
  bg?: string;
}) {
  return (
    <Tap
      label={label}
      onPress={onPress}
      style={{ ...S.circle, backgroundColor: bg }}
    >
      <Icon size={21} color={C.ink} />
    </Tap>
  );
}
export function Chip({
  active,
  title,
  onPress,
}: {
  active?: boolean;
  title: string;
  onPress: () => void;
}) {
  return (
    <Tap
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: active ? C.deep : C.line,
        backgroundColor: active ? C.deep : C.white,
      }}
    >
      <T size={13} weight="bold" color={active ? C.white : C.soft}>
        {title}
      </T>
    </Tap>
  );
}
export function Field({
  label,
  style,
  ...props
}: TextInputProps & { label?: string }) {
  const [focus, set] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label && (
        <T weight="bold" size={13}>
          {label}
        </T>
      )}
      <TextInput
        accessibilityLabel={label ?? props.placeholder}
        placeholderTextColor="#7A8C86"
        onFocus={() => set(true)}
        onBlur={() => set(false)}
        style={[S.field, focus && { borderColor: C.deep }, style]}
        {...props}
      />
    </View>
  );
}
export function Amount({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const [raw, set] = useState(value ? String(value / 100) : "");
  const last = useRef(value);
  useEffect(() => {
    if (last.current !== value) {
      set(value ? String(value / 100) : "");
      last.current = value;
    }
  }, [value]);
  return (
    <Field
      label={label}
      keyboardType="decimal-pad"
      placeholder="0.00"
      value={raw}
      onChangeText={(s) => {
        const v = s.replace(/,/g, "");
        if (/^\d{0,10}(\.\d{0,2})?$/.test(v) && minor(v) <= 1e12) {
          set(v);
          last.current = minor(v);
          onChange(last.current);
        }
      }}
    />
  );
}
export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[S.card, style]}>{children}</View>;
}
export function Bar({
  ratio,
  color = C.deep,
}: {
  ratio: number;
  color?: string;
}) {
  return (
    <View
      style={{
        height: 9,
        borderRadius: 9,
        backgroundColor: "#E8EFE9",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          height: 9,
          borderRadius: 9,
          width: (Math.min(1, Math.max(0, ratio)) * 100 + "%") as `${number}%`,
          backgroundColor: ratio > 1 ? C.red : color,
        }}
      />
    </View>
  );
}
export function Empty({ text }: { text: string }) {
  return (
    <View style={[S.center, { padding: 16 }]}>
      <Nemo size={90} expression="wave" />
      <T color={C.soft} style={{ textAlign: "center" }}>
        {text}
      </T>
    </View>
  );
}
export function ErrorText({ text }: { text?: string }) {
  return text ? (
    <T color={C.red} size={14}>
      {text}
    </T>
  ) : null;
}
export function Page({
  children,
  footer,
  top,
  maxWidth,
  onRefresh,
  refreshing = false,
  bg = C.bg,
}: {
  children: ReactNode;
  footer?: ReactNode;
  top?: ReactNode;
  maxWidth?: number;
  onRefresh?: () => void;
  refreshing?: boolean;
  bg?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{
        flex: 1,
        backgroundColor: bg,
        paddingTop: insets.top,
        width: "100%",
        maxWidth,
        alignSelf: "center",
      }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {top && (
        <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>{top}</View>
      )}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          padding: 20,
          gap: 18,
          paddingBottom: footer ? 24 : insets.bottom + 34,
        }}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
      {footer && (
        <View style={{ paddingBottom: Math.max(10, insets.bottom) }}>
          {footer}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
export function Sheet({
  children,
  title,
  close,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
}) {
  const ins = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 768;
  return (
    <Modal
      transparent
      visible
      animationType={desktop ? "fade" : "slide"}
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: desktop ? "center" : "flex-end",
          backgroundColor: "#09292366",
          paddingTop: ins.top + (desktop ? 0 : 16),
        }}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityLabel="Close"
        />
        <View
          style={{
            width: "100%",
            maxWidth: 540,
            alignSelf: "center",
            maxHeight: "94%",
            borderRadius: desktop ? 30 : 0,
            borderTopLeftRadius: 30,
            borderTopRightRadius: 30,
            backgroundColor: C.bg,
          }}
        >
          <View style={[S.between, { paddingHorizontal: 22, paddingTop: 18 }]}>
            <Head>{title}</Head>
            <Round icon={X} label="Close" onPress={close} />
          </View>
          <ScrollView
            style={{ flexShrink: 1, minHeight: 0 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              padding: 22,
              gap: 15,
              paddingBottom: ins.bottom + 24,
            }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Period({
  month,
  set,
}: {
  month: string;
  set: (v: string) => void;
}) {
  return (
    <View style={S.between}>
      <Round
        label="Previous month"
        onPress={() => set(shift(month, -1))}
        icon={ChevronLeft}
      />
      <Tap onPress={() => set(monthNow())}>
        <T weight="bold">{prettyMonth(month)}</T>
      </Tap>
      <Round
        label="Next month"
        onPress={() => set(shift(month, 1))}
        icon={ChevronRight}
      />
    </View>
  );
}
