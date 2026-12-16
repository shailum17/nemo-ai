import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import {
  UserRound,
  Wallet,
  Bell,
  History,
  MessageCircle,
  ShieldCheck,
  Lock,
  LogOut,
  ChevronRight,
  type LucideIcon,
} from "lucide-react-native";
import { useApp } from "../src/store";
import { Guard, Tabs } from "../src/Navigation";
import {
  C,
  S,
  T,
  Muted,
  Head,
  Title,
  Page,
  Tap,
  Card,
  Button,
  Field,
  Sheet,
  ErrorText,
} from "../src/ui";
import { request, cloud, message, setToken } from "../src/lib/api";
import Setup from "../src/Setup";
import Nemo from "../src/nemo/Nemo";
export default function Me() {
  return (
    <Guard>
      <Settings />
    </Guard>
  );
}
function Settings() {
  const { data, logout, update } = useApp();
  const [edit, set] = useState<number>(),
    [sheet, open] = useState(""),
    [current, old] = useState(""),
    [password, change] = useState(""),
    [error, fail] = useState(""),
    [notice, notify] = useState(""),
    [busy, wait] = useState(false);
  if (edit !== undefined)
    return <Setup edit={edit} exit={() => set(undefined)} />;
  const action = (label: string, Icon: LucideIcon, run: () => void) => (
    <Tap style={{ ...S.between, minHeight: 42 }} onPress={run}>
      <Icon size={20} color={C.deep} />
      <View style={S.fill}>
        <T weight="bold">{label}</T>
      </View>
      <ChevronRight size={19} color={C.soft} />
    </Tap>
  );
  const close = () => {
    open("");
    old("");
    change("");
    fail("");
  };
  async function account(remove = false) {
    wait(true);
    fail("");
    try {
      if (remove || sheet === "Log out") {
        await logout(remove);
        router.replace("/");
        return;
      }
      if (password.length < 8) throw Error("Use at least 8 characters.");
      if (cloud) {
        const { error } = await cloud.auth.updateUser({ password });
        if (error) throw error;
      } else {
        const res = await request<{ token: string }>("/password", {
          current,
          password,
        });
        await setToken(res.token);
      }
      close();
      notify("Password updated.");
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <Page footer={<Tabs />}>
      <Title>Me</Title>
      <Card style={{ backgroundColor: C.pale }}>
        <View style={S.row}>
          <Nemo size={88} expression="wave" />
          <View style={S.fill}>
            <Head>{data.profile.name}</Head>
            <Muted>
              {data.profile.occupation ||
                data.profile.employment ||
                "Personal workspace"}{" "}
              · {data.profile.currency}
            </Muted>
          </View>
        </View>
      </Card>
      {!!notice && <T color={C.deep}>{notice}</T>}
      <Card>
        {action("Personal profile", UserRound, () => set(1))}
        {action("Financial information", Wallet, () => set(8))}
        {action("Reminders", Bell, () => router.push("/reminders"))}
      </Card>
      <Card>
        {action("New conversation", MessageCircle, () => router.push("/chat"))}
        {action("Conversation history", History, () =>
          router.push("/chat?history=1"),
        )}
      </Card>
      <Card>
        {action("Privacy and data", ShieldCheck, () =>
          open("Privacy and data"),
        )}
        {action("Account", Lock, () => open("Account"))}
      </Card>
      <Button
        kind="quiet"
        title="Log out"
        icon={LogOut}
        onPress={() => open("Log out")}
      />
      {!!sheet && (
        <Sheet close={close} title={sheet}>
          {sheet === "Privacy and data" ? (
            <>
              <T>
                We keep your profile, saved entries, goals, preferences and
                conversations in your account. PDFs are read on the API server
                and discarded after processing. Only confirmed rows are saved.
              </T>
              <T>
                Voice input uses your device’s speech service. If the server has
                a language model enabled, it sends your question and previous
                topic to that provider to identify what you’re asking. Your
                ledger stays on the API server.
              </T>
              <Muted>
                This prototype is for testing. Use fictional financial details.
              </Muted>
              <Button
                title="Restore dismissed insights"
                kind="light"
                onPress={() => {
                  update({ dismissed: [] });
                  close();
                }}
              />
              <Button
                title="Delete my data and account"
                kind="danger"
                onPress={() => open("Delete account")}
              />
            </>
          ) : sheet === "Account" ? (
            <>
              {!cloud && (
                <Field
                  label="Current password"
                  value={current}
                  onChangeText={old}
                  secureTextEntry
                />
              )}
              <Field
                label="New password"
                maxLength={128}
                value={password}
                onChangeText={change}
                secureTextEntry
              />
              <Button
                busy={busy}
                title="Change password"
                onPress={() => account()}
              />
              <Button
                title="Delete account"
                kind="danger"
                onPress={() => open("Delete account")}
              />
            </>
          ) : (
            <>
              <T>
                {sheet === "Log out"
                  ? "Return to the welcome screen? Demo sessions are erased on logout."
                  : "This permanently deletes your profile, transactions, goals and conversations. This cannot be undone."}
              </T>
              <Button
                title={
                  sheet === "Log out" ? "Log out" : "Permanently delete account"
                }
                kind="danger"
                busy={busy}
                onPress={() => account(sheet !== "Log out")}
              />
              <Button title="Cancel" kind="quiet" onPress={close} />
            </>
          )}
          <ErrorText text={error} />
        </Sheet>
      )}
    </Page>
  );
}
