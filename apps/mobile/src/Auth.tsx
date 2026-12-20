import { useEffect, useState } from "react";
import { Platform, View, ScrollView, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Sparkle,
} from "lucide-react-native";
import { z } from "zod";
import {
  Button,
  C,
  Field,
  Page,
  Round,
  S,
  T,
  Tap,
  ErrorText,
  Bar,
  Title,
} from "./ui";
import { cloud, configError, request, setToken, message } from "./lib/api";
import Nemo from "./nemo/Nemo";
import { useApp } from "./store";
const slides = [
  [
    "Meet Nemo",
    "See where your money goes and make a plan that fits your life.",
  ],
  [
    "Spend with clarity",
    "Track your spending, see what’s left and build a little room for your goals.",
  ],
  [
    "Just ask Nemo",
    "Get answers about your money, from this month’s bills to your next big trip.",
  ],
];
type Mode = "intro" | "signup" | "login" | "forgot";
const introWidth = Platform.OS === "web" ? 720 : 540;
const fields = ["name", "email", "password"] as const;
const emailFormat = z.email();
export default function Auth() {
  const [mode, set] = useState<Mode>("intro"),
    [i, slide] = useState(0),
    [email, mail] = useState(""),
    [password, pass] = useState(""),
    [name, rename] = useState(""),
    [busy, wait] = useState(""),
    [invalid, markInvalid] = useState<(typeof fields)[number]>(),
    [serverError, fail] = useState(""),
    [resetSentTo, setResetSentTo] = useState(""),
    [shown, show] = useState(false),
    [notice, tell] = useState("");
  const { load } = useApp();
  const clean = email.trim();
  const resetPending =
    mode === "forgot" && !!resetSentTo && clean.toLowerCase() === resetSentTo;
  useEffect(() => {
    if (!resetSentTo) return;
    const timer = setTimeout(() => setResetSentTo(""), 60000);
    return () => clearTimeout(timer);
  }, [resetSentTo]);
  const errors = {
    name: mode === "signup" && !name.trim() ? "What should I call you?" : "",
    email: emailFormat.safeParse(clean).success
      ? ""
      : "Enter a valid email address.",
    password:
      mode !== "forgot" && password.length < 8
        ? "Use at least 8 characters for your password."
        : "",
  };
  const error = invalid ? errors[invalid] : serverError;
  const edit = (setValue: (text: string) => void) => (text: string) => {
    setValue(text);
    fail("");
    tell("");
  };
  const go = (v: Mode) => {
    set(v);
    markInvalid(undefined);
    fail("");
    tell("");
    pass("");
    show(false);
  };
  const submit = async (demo = false) => {
    if (busy || configError || resetPending) return;
    fail("");
    tell("");
    const field = demo ? undefined : fields.find((key) => errors[key]);
    markInvalid(field);
    if (field) return;
    wait(demo ? "demo" : "auth");
    try {
      if (cloud) {
        if (mode === "forgot") {
          const { error } = await cloud.auth.resetPasswordForEmail(clean);
          if (
            error?.status === 429 ||
            error?.code === "over_email_send_rate_limit" ||
            error?.code === "over_request_rate_limit"
          ) {
            fail(
              "Reset emails are temporarily limited. Check your inbox and spam folder for a recent link, or try again later.",
            );
            return;
          }
          if (error) throw error;
          setResetSentTo(clean.toLowerCase());
          tell("Check your inbox for a reset link.");
          return;
        }
        const result =
          mode === "login"
            ? await cloud.auth.signInWithPassword({ email: clean, password })
            : await cloud.auth.signUp({
                email: clean,
                password,
                options: { data: { name: name.trim() } },
              });
        if (result.error) throw result.error;
        if (!result.data.session) {
          go("login");
          tell("Check your email to confirm your account first.");
          return;
        }
      } else {
        const result = await request<{ token: string }>(
          demo ? "/demo" : "/" + mode,
          demo ? {} : { email: clean, password, name: name.trim() },
        );
        await setToken(result.token);
      }
      await load();
    } catch (e) {
      fail(message(e));
    } finally {
      wait("");
    }
  };
  const { width, height } = useWindowDimensions(),
    w = Math.min(introWidth, width) - 40;
  const size = Math.min(w * 0.92, Math.max(185, height * 0.36));
  if (mode === "intro")
    return (
      <LinearGradient style={S.fill} colors={["#DEFAF0", "#FAFAF4", "#FAFAF4"]}>
        <Page
          maxWidth={introWidth}
          bg="transparent"
          footer={
            <View style={{ paddingHorizontal: 22, gap: 2 }}>
              <ErrorText text={configError || error} />
              <Button
                title="Get started"
                onPress={() => go("signup")}
                icon={ArrowRight}
                disabled={!!busy || !!configError}
              />
              <Button
                title="I have an account"
                kind="quiet"
                onPress={() => go("login")}
                disabled={!!busy || !!configError}
              />
            </View>
          }
        >
          <View style={S.between}>
            <View style={S.row}>
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  backgroundColor: C.deep,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Sparkle color={C.mint} fill={C.mint} size={14} />
              </View>
              <T weight="heavy" size={23}>
                nemo
              </T>
            </View>
            {!cloud && !configError && (
              <Tap
                disabled={!!busy}
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: 15,
                  borderRadius: 25,
                  backgroundColor: "#FFFFFFB3",
                }}
                onPress={() => submit(true)}
              >
                <T size={13} color={C.deep} weight="bold">
                  {busy ? "Opening…" : "Try demo  ↗"}
                </T>
              </Tap>
            )}
          </View>
          <View style={[S.fill, S.center]}>
            <View
              style={[
                S.center,
                {
                  width: size,
                  height: size,
                  borderRadius: size,
                  backgroundColor: "#C7F3E4",
                  borderWidth: 12,
                  borderColor: "#D8F8EB",
                },
              ]}
            >
              <Nemo
                size={size * 1.13}
                expression={i === 0 ? "wave" : i === 1 ? "happy" : "excited"}
                onPress={() => slide((i + 1) % 3)}
              />
            </View>
            <View style={{ width: w }}>
              <ScrollView
                key={w}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                contentOffset={{ x: i * w, y: 0 }}
                onMomentumScrollEnd={(e) =>
                  slide(
                    Math.min(
                      2,
                      Math.max(
                        0,
                        Math.round(e.nativeEvent.contentOffset.x / w),
                      ),
                    ),
                  )
                }
                ref={(r) => {
                  if (r) r.scrollTo({ x: w * i, animated: true });
                }}
              >
                {slides.map(([title, copy]) => (
                  <View
                    key={title}
                    style={{
                      width: w,
                      paddingHorizontal: 10,
                      paddingTop: 22,
                      gap: 12,
                      alignItems: "center",
                    }}
                  >
                    <T
                      weight="heavy"
                      size={Math.min(38, w * 0.095)}
                      style={{ textAlign: "center" }}
                    >
                      {title}
                    </T>
                    <T
                      size={16}
                      color={C.soft}
                      style={{ textAlign: "center", maxWidth: 330 }}
                    >
                      {copy}
                    </T>
                  </View>
                ))}
              </ScrollView>
            </View>
            <View style={S.row}>
              {slides.map(([title], index) => (
                <Tap
                  key={title}
                  label={title}
                  style={{ paddingVertical: 14 }}
                  onPress={() => slide(index)}
                >
                  <View
                    style={{
                      width: index === i ? 24 : 8,
                      height: 8,
                      borderRadius: 8,
                      backgroundColor: index === i ? C.deep : "#C4DBD4",
                    }}
                  />
                </Tap>
              ))}
            </View>
          </View>
        </Page>
      </LinearGradient>
    );
  const signup = mode === "signup",
    forgot = mode === "forgot";
  return (
    <Page maxWidth={640}>
      <View style={S.between}>
        <Round
          label="Back"
          icon={ArrowLeft}
          onPress={() => go(forgot ? "login" : "intro")}
        />
        <Nemo size={96} expression={error ? "concerned" : "wave"} />
      </View>
      <Title>
        {signup
          ? "Let’s get to know you"
          : forgot
            ? "Reset your password"
            : "Welcome back"}
      </Title>
      {signup && (
        <Field
          label="First name"
          autoComplete="given-name"
          value={name}
          maxLength={80}
          onChangeText={edit(rename)}
        />
      )}
      <Field
        label="Email address"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        value={email}
        onChangeText={edit(mail)}
      />
      {!forgot && (
        <View style={{ gap: 10 }}>
          <Field
            label="Password"
            autoCapitalize="none"
            autoComplete={signup ? "new-password" : "current-password"}
            autoCorrect={false}
            secureTextEntry={!shown}
            maxLength={128}
            placeholder="At least 8 characters"
            value={password}
            onChangeText={edit(pass)}
            onSubmitEditing={() => submit()}
            style={{ paddingRight: 56 }}
          />
          <View style={{ position: "absolute", top: 29, right: 6 }}>
            <Round
              icon={shown ? EyeOff : Eye}
              label="Toggle password"
              onPress={() => show(!shown)}
            />
          </View>
          {signup && (
            <Bar
              ratio={Math.min(1, password.length / 12)}
              color={password.length >= 8 ? C.deep : C.honey}
            />
          )}
        </View>
      )}
      {mode === "login" && cloud && (
        <Tap onPress={() => go("forgot")}>
          <T color={C.deep}>Forgot your password?</T>
        </Tap>
      )}
      <ErrorText text={configError || error} />
      {!!notice && <T color={C.deep}>{notice}</T>}
      <Button
        title={
          signup
            ? "Create account"
            : resetPending
              ? "Reset link requested"
              : forgot
                ? "Send reset link"
                : "Log in"
        }
        busy={!!busy}
        disabled={!!configError || resetPending}
        onPress={() => submit()}
      />
      {!forgot && (
        <Button
          title={signup ? "Already signed up? Log in" : "Create an account"}
          kind="quiet"
          onPress={() => go(signup ? "login" : "signup")}
        />
      )}
    </Page>
  );
}
