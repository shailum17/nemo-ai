import { useState, useEffect, useRef } from "react";
import { View } from "react-native";
import {
  ArrowLeft,
  ArrowRight,
  Mic,
  Volume2,
  Keyboard,
  Plus,
  Pencil,
  LogOut,
} from "lucide-react-native";
import {
  frequencies,
  spending,
  names,
  monthNow,
  newId,
  snapshot,
  emptyData,
  type Profile,
  type Category,
} from "@nemo/shared";
import { useApp } from "./store";
import {
  S,
  C,
  T,
  Muted,
  Title,
  Head,
  Tap,
  Button,
  Chip,
  Card,
  Field,
  Amount,
  Bar,
  Page,
  Round,
  ErrorText,
  haptic,
} from "./ui";
import Nemo from "./nemo/Nemo";
import { Statement } from "./Statement";
import { spokenAmount, useVoice } from "./lib/voice";
const sections = [
  "How should we get started?",
  "Tell me about yourself",
  "What do you earn?",
  "What do you spend each month?",
  "What have you set aside?",
  "What are you working toward?",
  "What feels tricky right now?",
  "Have a bank statement?",
  "Here’s your money picture",
];
const age = ["Under 18", "18–24", "25–34", "35–44", "45–54", "55+"];
const work = [
  "Self-employed",
  "Employed",
  "Student",
  "Between jobs",
  "Retired",
];
const goals = [
  "Build savings",
  "Spend less",
  "Manage bills",
  "Pay off debt",
  "Save for a purchase",
  "Financial wellness",
];
const challenges = [
  "Saving regularly",
  "Sticking to a budget",
  "Splitting a paycheck",
  "Managing expenses",
  "Making a plan",
];
const includes = (list: string[], s: string) =>
  list.find((v) =>
    s
      .toLowerCase()
      .replaceAll("-", " ")
      .includes(v.toLowerCase().replaceAll("-", " ")),
  );
export default function Setup({
  edit,
  exit,
}: {
  edit?: number;
  exit?: () => void;
}) {
  const { data, update, logout, fmt } = useApp();
  const [editing, set] = useState(edit ?? 0),
    [reviewing, review] = useState(false),
    [focus, choose] = useState(""),
    [error, fail] = useState("");
  const step = exit ? editing : data.step,
    p = data.profile;
  const patch = (v: Partial<Profile>) =>
    update((d) => ({ ...d, profile: { ...d.profile, ...v } }));
  // Keep the original total when a monthly preview rounds to the nearest paise.
  const exactAnnual = useRef<number | undefined>(undefined);
  const setIncome = (i: number, v: Partial<Profile["income"][0]>) => {
    if (i === 0 && v.amount !== undefined) {
      exactAnnual.current = undefined;
      fail("");
    }
    patch({ income: p.income.map((a, j) => (i === j ? { ...a, ...v } : a)) });
  };
  const switchIncomePeriod = (annual: boolean) => {
    if (annual === p.annual) return;
    const [main, ...additional] = p.income;
    if (!annual) exactAnnual.current = main.amount;
    const amount = annual
      ? (exactAnnual.current ?? main.amount * 12)
      : Math.round(main.amount / 12);
    if (amount > 1e12) {
      fail(
        "The annual amount exceeds the supported range. Check the monthly amount.",
      );
      return;
    }
    fail("");
    patch({ annual, income: [{ ...main, amount }, ...additional] });
  };
  const expense = (c: Category, v: number) =>
    patch({ expenses: { ...p.expenses, [c]: v } });
  const multi = (key: "goals" | "challenges", item: string) =>
    patch({
      [key]: p[key].includes(item)
        ? p[key].filter((v) => v !== item)
        : [...p[key], item],
    });
  const voice = useVoice((t) => {
    const amt = spokenAmount(t);
    if (!Number.isSafeInteger(amt) || amt > 1e12) {
      fail("Check the amount and try again.");
      return;
    }
    fail("");
    if (focus.startsWith("extra")) {
      setIncome(Number(focus.slice(5)), { name: t.slice(0, 100) });
      return;
    }
    if (focus.startsWith("amount")) {
      setIncome(Number(focus.slice(6)), { amount: amt });
      return;
    }
    if (focus === "income") {
      setIncome(0, { amount: amt });
      return;
    }
    if (focus === "name" || focus === "occupation") {
      patch({ [focus]: t.slice(0, 80) });
      return;
    }
    if (focus === "source") {
      setIncome(0, { name: t.slice(0, 90) });
      return;
    }
    if (focus.startsWith("expense:")) {
      expense(focus.slice(8) as Category, amt);
      return;
    }
    if (
      focus === "debt" ||
      focus === "savings" ||
      focus === "target" ||
      focus === "commitments"
    ) {
      patch({ [focus]: amt });
      return;
    }
    if (step === 1) {
      const years = Number(t.match(/\d+/)?.[0]);
      const employment = includes(work, t);
      const name = t.match(/(?:name is|call me)\s+([a-z]+)/i)?.[1];
      patch({
        name: name || p.name,
        age: years
          ? age[
              years < 18
                ? 0
                : years < 25
                  ? 1
                  : years < 35
                    ? 2
                    : years < 45
                      ? 3
                      : years < 55
                        ? 4
                        : 5
            ]
          : p.age,
        employment: employment || p.employment,
      });
    }
    if (step === 2) {
      const frequency = includes([...frequencies], t) as
        Profile["income"][0]["frequency"] | undefined;
      setIncome(0, {
        amount: amt || p.income[0].amount,
        frequency: frequency || p.income[0].frequency,
      });
    }
    if (step === 3 || step === 4) {
      const mapped: Record<string, Category> = {
        rent: "housing",
        housing: "housing",
        groceries: "groceries",
        food: "groceries",
        travel: "transport",
        transport: "transport",
        shopping: "shopping",
        bills: "utilities",
        entertainment: "entertainment",
        subscriptions: "subscriptions",
        healthcare: "healthcare",
        other: "other",
        repayment: "debt",
      };
      const key = Object.keys(mapped).find((k) => t.toLowerCase().includes(k));
      if (key) expense(mapped[key], amt);
      else if (step === 4)
        patch(/debt/i.test(t) ? { debt: amt } : { savings: amt });
    }
    if (step === 5 || step === 6) {
      const list = step === 5 ? goals : challenges;
      const selected = list.filter(
        (v, i) =>
          t.toLowerCase().includes(v.toLowerCase()) ||
          t.toLowerCase().includes("option " + (i + 1)),
      );
      if (selected.length)
        patch({ [step === 5 ? "goals" : "challenges"]: selected });
      if (step === 5 && amt && !t.includes("option")) patch({ target: amt });
    }
  });
  const question =
    sections[step] +
    [
      "",
      " Say your age and employment status.",
      " Say your income amount.",
      " Say a category and amount, like rent twenty thousand.",
      " Say your savings amount.",
      " Say one of " + goals.join(", "),
      " Say one of " + challenges.join(", "),
      "",
      "",
    ][step];
  useEffect(() => {
    if (data.voice && step > 0 && step < 7) voice.ask(question);
    return () => voice.stop();
  }, [step, data.voice]);
  const go = (next: number) => {
    if (next === 8) review(false);
    fail("");
    voice.stop();
    choose("");
    if (exit) set(next);
    else update({ step: next });
  };
  const next = () => {
    if (step === 1 && !p.name.trim()) {
      fail("Enter your name to continue.");
      return;
    }
    if ((exit || reviewing) && step !== 8) {
      review(false);
      go(8);
      return;
    }
    if (step < 8) {
      go(step + 1);
      return;
    }
    if (!p.name.trim()) {
      go(1);
      return;
    }
    const goal =
      p.target && !data.complete
        ? [
            {
              id: newId(),
              name: p.goals[0] || "My savings",
              target: p.target,
              saved: 0,
              date: "",
            },
          ]
        : [];
    update({ complete: true, step: 8, goals: [...data.goals, ...goal] });
    haptic();
    exit?.();
  };
  const stats = snapshot(data, monthNow());
  function voiceField(key: string, child: React.ReactNode) {
    return (
      <View style={[S.row, { alignItems: "flex-end" }]}>
        <View style={S.fill}>{child}</View>
        {data.voice && (
          <Round
            icon={Mic}
            label={"Speak " + key}
            onPress={() => {
              choose(key);
              if (voice.talking) voice.stop();
              void voice.start();
            }}
          />
        )}
      </View>
    );
  }
  const choices = (
    list: string[],
    value: string[],
    fn: (s: string) => void,
  ) => (
    <View style={S.wrap}>
      {list.map((x) => (
        <Chip
          key={x}
          title={x}
          active={value.includes(x)}
          onPress={() => fn(x)}
        />
      ))}
    </View>
  );
  return (
    <Page
      key={step}
      maxWidth={760}
      top={
        <View style={S.group}>
          <View style={S.between}>
            <Round
              label="Go back"
              icon={step || exit ? ArrowLeft : LogOut}
              onPress={() =>
                reviewing
                  ? go(8)
                  : exit
                    ? exit()
                    : step
                      ? go(step - 1)
                      : logout().catch(() =>
                          fail("Unable to sign out. Please retry."),
                        )
              }
            />
            <Muted>{step > 0 ? step + " of 8" : "Meet your guide"}</Muted>
            <Round
              icon={data.voice ? Keyboard : Volume2}
              label="Switch input mode"
              onPress={() => update({ voice: !data.voice })}
            />
          </View>
          <Bar ratio={step / 8} color="#41C0A0" />
        </View>
      }
      footer={
        step > 0 ? (
          <View style={{ paddingHorizontal: 20, gap: 6 }}>
            <ErrorText text={error} />
            <Button
              title={
                step === 8
                  ? exit
                    ? "Save changes"
                    : "See my dashboard"
                  : step === 7
                    ? "Continue without importing"
                    : exit || reviewing
                      ? "Review changes"
                      : "Continue"
              }
              icon={ArrowRight}
              onPress={next}
            />
          </View>
        ) : undefined
      }
    >
      <View style={S.row}>
        <Nemo
          size={86}
          expression={
            voice.talking
              ? "talking"
              : voice.listening
                ? "listening"
                : step === 8
                  ? "celebrating"
                  : "wave"
          }
        />
        <View style={S.fill}>
          <Title>{sections[step]}</Title>
        </View>
      </View>
      {step === 0 && (
        <>
          <Muted>
            You can change modes at any time. Your answers save as you go.
          </Muted>
          <Card>
            <Head>Talk to Nemo</Head>
            <Muted>
              I’ll read each question aloud. Check the words I hear and edit any
              answer before continuing.
            </Muted>
            <Button
              icon={Mic}
              title="Use my voice"
              onPress={() => {
                update({ voice: true });
                go(1);
              }}
            />
          </Card>
          <Card>
            <Head>Go at your pace</Head>
            <Muted>
              Type your answers and choose from a few options. Skip any amounts
              you don’t know yet.
            </Muted>
            <Button
              icon={Keyboard}
              kind="light"
              title="Tap through"
              onPress={() => {
                update({ voice: false });
                go(1);
              }}
            />
          </Card>
        </>
      )}
      {data.voice && step > 0 && step < 7 && (
        <Card style={{ backgroundColor: C.pale }}>
          <View style={S.between}>
            <T weight="bold">
              {voice.talking
                ? "Speaking…"
                : voice.listening
                  ? "Listening…"
                  : "Voice mode"}
            </T>
            <Round
              icon={Mic}
              label="Speak your answer"
              onPress={() => {
                choose("");
                voice.stop();
                void voice.start();
              }}
            />
          </View>
          {voice.listening && (
            <View style={S.row}>
              {[9, 20, 12, 24, 15, 8, 21, 10, 16].map((h, i) => (
                <View
                  key={i}
                  style={{
                    height: h + ((voice.transcript.length + i) % 8),
                    width: 5,
                    borderRadius: 3,
                    backgroundColor: C.deep,
                  }}
                />
              ))}
            </View>
          )}
          <ErrorText text={voice.error} />
          <Muted>
            {voice.transcript ||
              "Use the mic beside a field to dictate a correction."}
          </Muted>
        </Card>
      )}
      {step === 1 && (
        <>
          {voiceField(
            "name",
            <Field
              label="First name"
              value={p.name}
              onChangeText={(name) => patch({ name })}
              maxLength={80}
            />,
          )}
          <Head>Age range</Head>
          {choices(age, [p.age], (v) => patch({ age: v }))}
          <Head>Employment</Head>
          {choices(work, [p.employment], (employment) => patch({ employment }))}
          {voiceField(
            "occupation",
            <Field
              label="Occupation (optional)"
              value={p.occupation}
              maxLength={100}
              onChangeText={(occupation) => patch({ occupation })}
            />,
          )}
          <Head>Currency</Head>
          {choices(["INR", "USD", "GBP", "EUR"], [p.currency], (v) =>
            patch({
              currency: v as Profile["currency"],
              locale: v === "INR" ? "en-IN" : v === "USD" ? "en-US" : "en-GB",
            }),
          )}
          <Muted>
            Currency changes relabel amounts without converting them.
          </Muted>
        </>
      )}
      {step === 2 && (
        <>
          {choices(
            ["Monthly", "Annual"],
            [p.annual ? "Annual" : "Monthly"],
            (v) => switchIncomePeriod(v === "Annual"),
          )}
          {p.income.map((item, i) => (
            <Card key={i}>
              {voiceField(
                i ? "extra" + i : "source",
                <Field
                  label={i ? "Additional source" : "Main source"}
                  value={item.name}
                  onChangeText={(name) => setIncome(i, { name })}
                  maxLength={100}
                />,
              )}
              {voiceField(
                i ? "amount" + i : "income",
                <Amount
                  label={
                    (p.annual && !i ? "Annual" : "Monthly") +
                    " income · " +
                    p.currency
                  }
                  value={item.amount}
                  onChange={(amount) => setIncome(i, { amount })}
                />,
              )}
              <Muted>How often are you paid?</Muted>
              {choices([...frequencies], [item.frequency], (frequency) =>
                setIncome(i, { frequency: frequency as typeof item.frequency }),
              )}
              {i > 0 && (
                <Button
                  kind="quiet"
                  title="Remove source"
                  onPress={() =>
                    patch({ income: p.income.filter((_, j) => j !== i) })
                  }
                />
              )}
            </Card>
          ))}
          {p.income.length < 25 && (
            <Button
              kind="light"
              title="Add income source"
              icon={Plus}
              onPress={() =>
                patch({
                  income: [
                    ...p.income,
                    { ...emptyData().profile.income[0], name: "" },
                  ],
                })
              }
            />
          )}
        </>
      )}
      {step === 3 && (
        <>
          <Muted>
            Rough estimates are fine. Leave categories blank to skip them.
          </Muted>
          {spending
            .filter((c) => c !== "debt")
            .map((c) => (
              <View key={c}>
                {voiceField(
                  "expense:" + c,
                  <Amount
                    label={names[c]}
                    value={p.expenses[c] || 0}
                    onChange={(v) => expense(c, v)}
                  />,
                )}
              </View>
            ))}
        </>
      )}
      {step === 4 && (
        <>
          {voiceField(
            "savings",
            <Amount
              label="Starting savings"
              value={p.savings}
              onChange={(savings) => patch({ savings })}
            />,
          )}
          {voiceField(
            "debt",
            <Amount
              label="Outstanding debt"
              value={p.debt}
              onChange={(debt) => patch({ debt })}
            />,
          )}
          {voiceField(
            "expense:debt",
            <Amount
              label="Monthly debt payments"
              value={p.expenses.debt || 0}
              onChange={(v) => expense("debt", v)}
            />,
          )}
          {voiceField(
            "commitments",
            <Amount
              label="Other monthly commitments"
              value={p.commitments}
              onChange={(commitments) => patch({ commitments })}
            />,
          )}
        </>
      )}
      {step === 5 && (
        <>
          {choices(goals, p.goals, (v) => multi("goals", v))}
          {!exit &&
            voiceField(
              "target",
              <Amount
                label="Optional savings target"
                value={p.target}
                onChange={(target) => patch({ target })}
              />,
            )}
        </>
      )}
      {step === 6 &&
        choices(challenges, p.challenges, (v) => multi("challenges", v))}
      {step === 7 && <Statement done={() => go(8)} />}
      {step === 8 && (
        <>
          <Card style={{ backgroundColor: C.pale }}>
            <Muted>
              {stats.needsOpening
                ? "Monthly change · Opening balance missing"
                : stats.flags.balance + " · Left this month"}
            </Muted>
            <Title>{fmt(stats.left)}</Title>
            <T>
              {stats.flags.income} income · {fmt(stats.income)}
            </T>
            <T>
              {stats.flags.expenses} expenses · {fmt(stats.expenses)}
            </T>
            <T>Savings · {fmt(stats.savings)}</T>
            <Muted>
              Recorded income and spending replace their respective monthly
              estimates. Budgets track recorded expenses only.
            </Muted>
          </Card>
          {sections.slice(1, 8).map((_, i) => (
            <Tap
              key={i}
              style={S.between}
              onPress={() => {
                review(true);
                go(i + 1);
              }}
            >
              <T weight="bold">
                {
                  [
                    "Your profile",
                    "Income",
                    "Expenses",
                    "Savings & debt",
                    "Goals",
                    "Challenges",
                    "Bank statement",
                  ][i]
                }
              </T>
              <Pencil size={17} color={C.deep} />
            </Tap>
          ))}
        </>
      )}
    </Page>
  );
}
