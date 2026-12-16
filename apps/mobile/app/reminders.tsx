import { View, Switch, Platform } from "react-native";
import { useState } from "react";
import { router } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { prefsSchema } from "@nemo/shared";
import { Guard } from "../src/Navigation";
import { schedule } from "../src/lib/notifications";
import { message } from "../src/lib/api";
import { useApp } from "../src/store";
import {
  S,
  C,
  Button,
  Page,
  Field,
  T,
  Chip,
  Round,
  Card,
  Head,
  Muted,
  ErrorText,
  haptic,
} from "../src/ui";
export default function Reminders() {
  return (
    <Guard>
      <Preferences />
    </Guard>
  );
}
function Preferences() {
  const { update, data, save } = useApp();
  const [p, set] = useState(data.prefs),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  async function submit() {
    if (!prefsSchema.safeParse(p).success) {
      fail("Enter a time like 09:00 in 24-hour format.");
      return;
    }
    wait(true);
    try {
      await schedule(p);
      update({ prefs: { ...p, asked: true } });
      await save();
      haptic();
      back();
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <Page>
      <View style={S.row}>
        <Round icon={ArrowLeft} label="Back" onPress={back} />
        <Head>Reminders</Head>
      </View>
      <Muted>
        {Platform.OS === "web"
          ? "Preferences save on the web. For alerts, open this screen and save them on your phone."
          : "Choose what Nemo should remind you about on this device. You can switch these off anytime."}
      </Muted>
      <Card>
        {(
          [
            ["budget", "Weekly budget check"],
            ["savings", "Weekly goal reminder"],
            ["limits", "Spending limit alerts"],
            ["summary", "Monthly recap on the 1st"],
          ] as const
        ).map(([key, label]) => (
          <View key={key} style={S.between}>
            <T>{label}</T>
            <Switch
              accessibilityLabel={label}
              value={p[key]}
              onValueChange={(v) => set({ ...p, [key]: v })}
              trackColor={{ true: C.deep }}
            />
          </View>
        ))}
      </Card>
      {p.limits && (
        <>
          <Head>Alert when spending reaches</Head>
          <View style={S.wrap}>
            {[75, 80, 90, 100].map((v) => (
              <Chip
                key={v}
                title={v + "%"}
                active={p.threshold === v}
                onPress={() => set({ ...p, threshold: v })}
              />
            ))}
          </View>
        </>
      )}
      {(p.budget || p.savings) && (
        <>
          <Head>Weekly check-in</Head>
          <View style={S.wrap}>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, i) => (
              <Chip
                key={day}
                title={day}
                active={i + 1 === p.weekday}
                onPress={() => set({ ...p, weekday: i + 1 })}
              />
            ))}
          </View>
        </>
      )}
      <Field
        label="Reminder time (HH:MM)"
        maxLength={5}
        value={p.time}
        onChangeText={(time) => set({ ...p, time })}
      />
      <ErrorText text={error} />
      <Button title="Save reminders" onPress={submit} busy={busy} />
    </Page>
  );
}
