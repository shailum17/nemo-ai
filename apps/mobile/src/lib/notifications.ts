import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { router } from "expo-router";
import * as N from "expo-notifications";
import { monthNow, shift, snapshot, type Preferences } from "@nemo/shared";
import { useApp } from "../store";
const native = Platform.OS !== "web";
if (native)
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
export async function schedule(p: Preferences) {
  if (!native) return;
  if (p.budget || p.savings || p.summary || p.limits) {
    if (Platform.OS === "android")
      await N.setNotificationChannelAsync("money", {
        name: "Money reminders",
        importance: N.AndroidImportance.DEFAULT,
      });
    const permission = await N.requestPermissionsAsync();
    if (!permission.granted)
      throw Error(
        "Notifications are off. Enable them in your phone settings or turn all reminders off.",
      );
  }
  await N.cancelAllScheduledNotificationsAsync();
  const [hour, minute] = p.time.split(":").map(Number);
  const clock = { hour, minute, channelId: "money" };
  async function remind(
    title: string,
    body: string,
    route: string,
    trigger: N.NotificationTriggerInput,
  ) {
    await N.scheduleNotificationAsync({
      content: { title, body, data: { route } },
      trigger,
    });
  }
  const weekly = {
    ...clock,
    type: N.SchedulableTriggerInputTypes.WEEKLY as const,
    weekday: p.weekday,
  };
  if (p.budget)
    await remind(
      "Weekly budget check",
      "See how much of your monthly budget remains.",
      "plan",
      weekly,
    );
  if (p.savings)
    await remind(
      "Check in on your goals",
      "Record any money you’ve set aside.",
      "plan",
      weekly,
    );
  if (p.summary)
    await remind(
      "Your monthly recap",
      "See last month’s income and spending with Nemo.",
      "summary",
      { ...clock, type: N.SchedulableTriggerInputTypes.MONTHLY, day: 1 },
    );
}
export function NotificationHandler() {
  const { data, signed, select } = useApp();
  const previous = useRef<Record<string, number>>({});
  const active = signed && data.complete;
  useEffect(() => {
    if (!native || !active) return;
    const handle = (event: N.NotificationResponse | null) => {
      if (!event) return;
      const route = event.notification.request.content.data?.route;
      if (route === "plan" || route === "summary") {
        select(route === "summary" ? shift(monthNow(), -1) : monthNow());
        router.navigate(route === "summary" ? "/" : "/plan");
      }
      N.clearLastNotificationResponse();
    };
    const sub = N.addNotificationResponseReceivedListener(handle);
    const timer = setTimeout(
      () => handle(N.getLastNotificationResponse()),
      500,
    );
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [active, select]);
  useEffect(() => {
    if (!active) {
      previous.current = {};
      return;
    }
    const p = data.prefs;
    const budgets = snapshot(data, monthNow()).budgets;
    for (const b of budgets) {
      const old = previous.current[b.id];
      if (
        native &&
        p.limits &&
        old !== undefined &&
        old * 100 < p.threshold &&
        b.ratio * 100 >= p.threshold
      ) {
        void N.scheduleNotificationAsync({
          content: {
            title: "Spending alert",
            body:
              "A budget reached " + p.threshold + "%. Tap to review your plan.",
            data: { route: "plan" },
          },
          trigger: null,
        }).catch(() => {});
      }
    }
    previous.current = Object.fromEntries(budgets.map((b) => [b.id, b.ratio]));
  }, [data, active]);
  const wasActive = useRef(false);
  useEffect(() => {
    if (native && wasActive.current && !signed)
      void N.cancelAllScheduledNotificationsAsync().catch(() => {});
    wasActive.current = active;
  }, [signed, active]);
  return null;
}
