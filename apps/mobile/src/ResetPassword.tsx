import { useEffect, useState } from "react";
import { cloud, message } from "./lib/api";
import { Button, ErrorText, Field, Muted, Page, Title } from "./ui";

// This screen owns the web callback until the temporary recovery session ends.
export default function ResetPassword() {
  const [state, setState] = useState<"checking" | "ready" | "invalid" | "done">(
    "checking",
  );
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function checkLink() {
      try {
        const result = await cloud?.auth.getSession();
        if (active) setState(result?.data.session ? "ready" : "invalid");
      } catch {
        if (active) setState("invalid");
      } finally {
        // The router can restore the original fragment while booting.
        // Drop callback parameters after Supabase finishes consuming them.
        if (active)
          window.history.replaceState(
            window.history.state,
            "",
            window.location.pathname,
          );
      }
    }
    void checkLink();
    return () => {
      active = false;
    };
  }, []);

  async function submit() {
    if (!cloud || state !== "ready" || busy) return;
    if (password.length < 8)
      return setError("Use at least 8 characters for your password.");
    if (password !== confirmation)
      return setError("The passwords don’t match.");
    setBusy(true);
    try {
      const result = await cloud.auth.updateUser({ password });
      if (result.error) throw result.error;
      setPassword("");
      setConfirmation("");
      setState("done");
      await cloud.auth.signOut({ scope: "local" });
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page maxWidth={640}>
      <Title>{state === "done" ? "Password updated" : "Reset password"}</Title>
      {state === "checking" ? (
        <Muted>Checking your reset link…</Muted>
      ) : state === "ready" ? (
        <>
          <Muted>Choose a new password with at least 8 characters.</Muted>
          <Field
            label="New password"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            autoCorrect={false}
            maxLength={128}
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              setError("");
            }}
          />
          <Field
            label="Confirm new password"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            autoCorrect={false}
            maxLength={128}
            value={confirmation}
            onChangeText={(value) => {
              setConfirmation(value);
              setError("");
            }}
            onSubmitEditing={submit}
          />
          <ErrorText text={error} />
          <Button title="Save new password" busy={busy} onPress={submit} />
        </>
      ) : (
        <>
          <Muted>
            {state === "done"
              ? "You can now sign in with your new password."
              : "This reset link is invalid or has expired. Request a new link from Forgot your password."}
          </Muted>
          <Button
            title="Return to Nemo"
            onPress={() => window.location.replace("/")}
          />
        </>
      )}
    </Page>
  );
}
