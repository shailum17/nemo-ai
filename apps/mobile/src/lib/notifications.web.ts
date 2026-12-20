import type { Preferences } from "@nemo/shared";

// The reminders screen saves preferences on every platform. Only phones
// schedule alerts, so web must never load the native notification listeners.
export async function schedule(_preferences: Preferences) {}

export function NotificationHandler() {
  return null;
}
