import { z } from "zod";

export const categories = [
  "housing",
  "groceries",
  "transport",
  "utilities",
  "shopping",
  "entertainment",
  "subscriptions",
  "healthcare",
  "debt",
  "savings",
  "other",
  "income",
] as const;
export type Category = (typeof categories)[number];
export const spending = categories.filter(
  (c) => c !== "income" && c !== "savings",
);
export const names: Record<Category, string> = {
  housing: "Housing",
  groceries: "Food & groceries",
  transport: "Transport",
  utilities: "Bills & utilities",
  shopping: "Shopping",
  entertainment: "Entertainment",
  subscriptions: "Subscriptions",
  healthcare: "Healthcare",
  debt: "Debt payments",
  savings: "Savings",
  other: "Other",
  income: "Income",
};
export const colors: Record<Category, string> = {
  housing: "#387D71",
  groceries: "#F5B841",
  transport: "#8F8CE5",
  utilities: "#EE927D",
  shopping: "#64CBB5",
  entertainment: "#D580AB",
  subscriptions: "#5695CE",
  healthcare: "#DB727D",
  debt: "#BF845C",
  other: "#7E9A97",
  income: "#198571",
  savings: "#409A9D",
};
export const frequencies = [
  "Once",
  "Weekly",
  "Every two weeks",
  "Monthly",
  "Quarterly",
  "Yearly",
] as const;
const amount = z.number().int().min(0).max(1e12);
const id = z.string().min(1).max(100);
const label = z.string().trim().min(1).max(180);
const day = z.iso.date();
export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const incomeSchema = z.object({
  name: z.string().max(100),
  amount,
  frequency: z.enum(frequencies),
});
export const profileSchema = z.object({
  name: z.string().max(80),
  age: z.string().max(40),
  employment: z.string().max(80),
  occupation: z.string().max(100),
  currency: z.enum(["INR", "USD", "GBP", "EUR"]),
  locale: z.enum(["en-IN", "en-US", "en-GB"]),
  income: z.array(incomeSchema).min(1).max(25),
  annual: z.boolean(),
  expenses: z.partialRecord(z.enum(categories), amount),
  savings: amount,
  debt: amount,
  commitments: amount,
  goals: z.array(label),
  challenges: z.array(label),
  target: amount,
});
export const transactionSchema = z
  .object({
    id,
    date: day,
    description: label,
    amount: amount.positive(),
    category: z.enum(categories),
    type: z.enum(["income", "expense"]),
    source: z.enum(["manual", "statement", "onboarding"]),
    frequency: z.enum(frequencies).default("Once"),
    recurring: z.boolean().optional(),
  })
  .refine((t) => (t.type === "income") === (t.category === "income"), {
    message: "Choose a matching category.",
  });
export const budgetSchema = z.object({
  id,
  month: monthSchema,
  category: z.enum([...categories, "all"]),
  limit: amount.positive(),
});
export const goalSchema = z.object({
  id,
  name: label,
  target: amount.positive(),
  saved: amount,
  date: day.or(z.literal("")),
});
export const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().min(1).max(2500),
  intent: z.string().optional(),
  month: monthSchema.optional(),
  category: z.enum(categories).optional(),
  mood: z.enum(["happy", "concerned", "celebrating", "idle"]).optional(),
});
export const conversationSchema = z.object({
  id,
  title: label,
  updated: z.string(),
  messages: z.array(messageSchema),
});
export const prefsSchema = z.object({
  budget: z.boolean(),
  savings: z.boolean(),
  limits: z.boolean(),
  summary: z.boolean(),
  threshold: z.number().min(1).max(100),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  weekday: z.number().int().min(1).max(7),
  asked: z.boolean(),
});
export const stateSchema = z.object({
  profile: profileSchema,
  openingBalances: z
    .record(monthSchema, z.number().int().min(-1e12).max(1e12))
    .optional(),
  step: z.number().int().min(0).max(8),
  complete: z.boolean(),
  voice: z.boolean(),
  transactions: z.array(transactionSchema).max(20000),
  budgets: z.array(budgetSchema),
  goals: z.array(goalSchema),
  chats: z.array(conversationSchema),
  prefs: prefsSchema,
  dismissed: z.array(z.string()),
});
export type Profile = z.infer<typeof profileSchema>;
export type Transaction = z.infer<typeof transactionSchema>;
export type Budget = z.infer<typeof budgetSchema>;
export type Goal = z.infer<typeof goalSchema>;
export type Chat = z.infer<typeof conversationSchema>;
export type Message = z.infer<typeof messageSchema>;
export type Preferences = z.infer<typeof prefsSchema>;
export type Data = z.infer<typeof stateSchema>;
export type Versioned = { data: Data; version: number };
export const newId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2);
export const emptyData = (name = ""): Data => ({
  profile: {
    name,
    age: "",
    employment: "",
    occupation: "",
    currency: "INR",
    locale: "en-IN",
    income: [{ name: "Salary", amount: 0, frequency: "Monthly" }],
    annual: false,
    expenses: {},
    savings: 0,
    debt: 0,
    commitments: 0,
    goals: [],
    challenges: [],
    target: 0,
  },
  step: 0,
  complete: false,
  voice: false,
  transactions: [],
  budgets: [],
  goals: [],
  chats: [],
  dismissed: [],
  prefs: {
    budget: false,
    savings: false,
    limits: false,
    summary: false,
    threshold: 90,
    time: "09:00",
    weekday: 2,
    asked: false,
  },
});
export function iso(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export const monthNow = () => iso().slice(0, 7);
export function shift(month: string, by: number) {
  const [y, m] = month.split("-").map(Number);
  return iso(new Date(y, m - 1 + by, 1)).slice(0, 7);
}
export const prettyMonth = (m: string) =>
  new Date(m + "-01T12:00:00").toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
export function money(value: number, p: Pick<Profile, "currency" | "locale">) {
  return new Intl.NumberFormat(p.locale, {
    style: "currency",
    currency: p.currency,
    minimumFractionDigits: value % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value / 100);
}
export const minor = (s: string) =>
  Math.round((Number(s.replace(/[ ,]/g, "")) || 0) * 100);
export const total = (rows: { amount: number }[]) =>
  rows.reduce((a, t) => a + t.amount, 0);
export function estimates(p: Profile, month: string): Transaction[] {
  const rows: Transaction[] = [];
  const add = (
    id: string,
    amount: number,
    description: string,
    category: Category,
    frequency: Transaction["frequency"] = "Monthly",
  ) => {
    if (amount > 0)
      rows.push({
        id: "plan-" + id,
        description,
        amount,
        category,
        frequency,
        date: month + "-01",
        type: category === "income" ? "income" : "expense",
        source: "onboarding",
      });
  };
  p.income.forEach((v, i) =>
    add(
      "income" + i,
      p.annual && i === 0 ? Math.round(v.amount / 12) : v.amount,
      v.name.trim() || "Income",
      "income",
      v.frequency,
    ),
  );
  for (const c of spending) add(c, p.expenses[c] ?? 0, names[c], c);
  add("commitments", p.commitments, "Other commitments", "other");
  return rows;
}
export function snapshot(data: Data, month: string, today = iso()) {
  const { profile: p, goals } = data;
  const actual = data.transactions
    .filter((t) => t.date.startsWith(month) && t.source !== "onboarding")
    .sort((a, b) => b.date.localeCompare(a.date));
  const plan = estimates(p, month);
  const credits = actual.filter((t) => t.type === "income");
  const debits = actual.filter(
    (t) => t.type === "expense" && t.category !== "savings",
  );
  const transfers = total(actual.filter((t) => t.category === "savings"));
  const forecast = month >= today.slice(0, 7);
  const opening = data.openingBalances?.[month];
  const needsOpening =
    opening === undefined && actual.some((t) => t.source === "statement");
  // A confirmed starting balance tracks recorded activity, without projected pay or bills.
  const usePlan = forecast && opening === undefined;
  const inc =
    credits.length || !usePlan
      ? credits
      : plan.filter((t) => t.type === "income");
  const out =
    debits.length || !usePlan
      ? debits
      : plan.filter((t) => t.type === "expense");
  const income = total(inc),
    expenses = total(out),
    netChange = income - expenses - transfers,
    left = (opening ?? 0) + netChange;
  const breakdown = spending
    .map((category) => ({
      category,
      amount: total(out.filter((t) => t.category === category)),
    }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const budgets = data.budgets
    .filter((b) => b.month === month)
    .map((b) => {
      const used = total(
        debits.filter((t) => b.category === "all" || t.category === b.category),
      );
      return { ...b, used, remaining: b.limit - used, ratio: used / b.limit };
    });
  const overall = budgets.find((b) => b.category === "all");
  const lastDay = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
  const days =
    month === today.slice(0, 7)
      ? lastDay - Number(today.slice(-2)) + 1
      : forecast
        ? lastDay
        : 0;
  const available = needsOpening
    ? undefined
    : Math.max(0, Math.min(left, overall?.remaining ?? Infinity));
  const daily =
    days && available !== undefined ? Math.floor(available / days) : 0;
  const incEstimate = inc.length > 0 && !credits.length,
    outEstimate = out.length > 0 && !debits.length;
  const flags = {
    income: incEstimate ? "Estimated" : inc.length ? "Actual" : "Missing",
    expenses: outEstimate ? "Estimated" : out.length ? "Actual" : "Missing",
    balance:
      opening !== undefined
        ? "Calculated"
        : !inc.length || !out.length
          ? "Partial"
          : incEstimate || outEstimate
            ? "Estimated"
            : needsOpening
              ? "Net change"
              : "Calculated",
  };
  const savings =
    p.savings +
    data.transactions
      .filter((t) => t.category === "savings" && t.date.slice(0, 7) <= month)
      .reduce((a, t) => a + t.amount, 0);
  const insights: string[] = [];
  const fmt = (n: number) => money(n, p);
  for (const b of budgets.filter((b) => b.remaining < 0))
    insights.push(
      (b.category === "all" ? "Monthly spending" : names[b.category]) +
        " is " +
        fmt(-b.remaining) +
        " above budget.",
    );
  if (!outEstimate && breakdown[0]?.category === "other")
    insights.push(
      fmt(breakdown[0].amount) +
        " is under Other. Categorise those payments in Money to see where you spend most.",
    );
  else if (breakdown[0])
    insights.push(
      names[breakdown[0].category] +
        " is your largest " +
        (outEstimate ? "planned " : "") +
        "expense at " +
        fmt(breakdown[0].amount) +
        ".",
    );
  if (debits.filter((t) => t.category === "subscriptions").length >= 2)
    insights.push(
      "Review your subscription payments of " +
        fmt(breakdown.find((b) => b.category === "subscriptions")!.amount) +
        " this month.",
    );
  if (needsOpening)
    insights.push(
      "Add the opening balance for " +
        prettyMonth(month) +
        " in Money to calculate your balance.",
    );
  else if (inc.length && out.length)
    insights.push(
      left >= 0
        ? fmt(left) +
            " remains after " +
            (incEstimate || outEstimate
              ? "planned costs"
              : "recorded outflows") +
            "."
        : "The calculated shortfall is " + fmt(-left) + ".",
    );
  return {
    month,
    actual,
    inc,
    out,
    income,
    expenses,
    opening,
    needsOpening,
    netChange,
    available,
    left,
    transfers,
    breakdown,
    budgets,
    overall,
    days,
    daily,
    flags,
    savings,
    insights,
    goals: goals.map((g) => ({ ...g, ratio: g.saved / g.target })),
  };
}
export type Snapshot = ReturnType<typeof snapshot>;
export const prompts = [
  "How much money do I have left this month?",
  "Where am I spending most of my money?",
  "How much should I save from my paycheck?",
  "Can I afford to spend more this month?",
  "How much am I spending on subscriptions?",
  "How can I reduce my monthly expenses?",
  "What are my biggest financial commitments?",
  "Am I spending more than I earn?",
];
