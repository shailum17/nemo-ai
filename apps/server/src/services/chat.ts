import { z } from "zod";
import {
  categories,
  monthNow,
  shift,
  prettyMonth,
  money,
  names,
  minor,
  total,
  type Data,
  type Message,
  type Category,
} from "../../../../packages/shared/src/index.js";
import { finance } from "./finance.js";

const intents = [
  "balance",
  "largest",
  "save",
  "afford",
  "category",
  "reduce",
  "commitments",
  "net",
  "budget",
  "goals",
  "income",
  "expenses",
  "compare",
  "unknown",
] as const;
type Intent = (typeof intents)[number];
const matches: [Intent, RegExp][] = [
  ["compare", /compar|versus|\bvs\b|difference/],
  ["net", /more than|overspend|outspend|less than i spend/],
  ["reduce", /cut|reduc|lower|trim|spend less|save more/],
  ["commitments", /commit|fixed|obligation|recurr|debt/],
  ["largest", /largest|biggest|most|where.*(?:money|spend)|breakdown/],
  ["goals", /goal|progress/],
  ["afford", /afford|can i (?:spend|buy)|what if|extra|per day|daily/],
  ["budget", /budget|limit/],
  ["save", /sav|paycheck/],
  ["balance", /left|remain|balance|available/],
  ["income", /income|earn|salary|paid/],
  ["expenses", /expens|spend|spent/],
];
const tool = z.object({
  intent: z.enum(intents),
  category: z.enum(categories).nullable().optional(),
  previous: z.boolean().optional(),
});
// A model can select an operation. All monetary results and final wording come from validated local data.
async function classify(question: string, previous?: string) {
  if (!process.env.AI_API_KEY) return;
  try {
    const response = await fetch(
      process.env.AI_ENDPOINT || "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + process.env.AI_API_KEY,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(7000),
        body: JSON.stringify({
          model: process.env.AI_MODEL || "gpt-4.1-mini",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "Select one finance tool. Output JSON {intent,category,previous}. Allowed intent values " +
                intents.join(", ") +
                ". Category is null or one of " +
                categories.join(", ") +
                ". previous is true for last month. Previous intent was " +
                (previous ?? "unknown") +
                ". Use unknown if unclear or outside personal budgeting.",
            },
            { role: "user", content: question },
          ],
        }),
      },
    );
    if (response.ok)
      return tool.parse(
        JSON.parse((await response.json()).choices[0].message.content),
      );
  } catch {
    return;
  }
}
export async function reply(
  data: Data,
  question: string,
  history: Message[],
  current = monthNow(),
): Promise<Message> {
  const q = question.trim().toLowerCase(),
    last = history.filter((m) => m.role === "assistant").at(-1);
  // Only the authenticated workspace can supply a profile name.
  if (
    /\b(?:my (?:profile |account |full |first )?name|who am i|account (?:owner|holder)|owner of (?:this|my|the) (?:nemo |bank )?account|who owns (?:this|my|the) account)\b/.test(
      q,
    )
  ) {
    const name = data.profile.name.trim();
    const profile = name
      ? "The name on your Nemo profile is " + name + "."
      : "Your Nemo profile has no name saved. Add one in Me.";
    return {
      role: "assistant",
      intent: "profile",
      text: /bank|holder|owner|owns/.test(q)
        ? profile + " I can’t verify bank account ownership."
        : profile,
    };
  }
  const selection = await classify(question, last?.intent);
  const previous =
    /last month|previous month|month before/.test(q) || selection?.previous;
  const follow =
    /^(?:and |how about |what about |then |also )|^(last|this|previous) month/.test(
      q,
    );
  const month = previous
    ? shift(current, -1)
    : follow && last?.month && !/this month/.test(q)
      ? last.month
      : current;
  const s = finance(data, month),
    fmt = (n: number) => money(n, data.profile),
    when = prettyMonth(month);
  const catMap: [RegExp, Category][] = [
    [/subscription|netflix|spotify/, "subscriptions"],
    [/food|grocer|dining/, "groceries"],
    [/rent|housing/, "housing"],
    [/shopping/, "shopping"],
    [/transport|travel/, "transport"],
    [/utilit|bills/, "utilities"],
    [/health/, "healthcare"],
    [/entertainment/, "entertainment"],
  ];
  const specific =
    catMap.find(([test]) => test.test(q))?.[1] ??
    selection?.category ??
    undefined;
  let intent: Intent = matches.find(([, re]) => re.test(q))?.[0] ?? "unknown";
  if (selection && selection.intent !== "unknown") intent = selection.intent;
  if (specific && ["expenses", "unknown", "category"].includes(intent))
    intent = "category";
  if (
    intent === "unknown" &&
    (previous || follow || /this month/.test(q)) &&
    last?.intent &&
    intents.includes(last.intent as Intent)
  )
    intent = last.intent as Intent;
  const category =
    specific ?? (intent === "category" || follow ? last?.category : undefined);
  const answer = (text: string, mood: Message["mood"] = "idle"): Message => ({
    role: "assistant",
    text,
    intent,
    month,
    category,
    mood,
  });
  if (intent === "unknown")
    return answer(
      "Do you mean your balance, a spending category, a budget, or a savings goal?",
    );
  if (intent === "goals")
    return answer(
      data.goals.length
        ? data.goals
            .slice(0, 5)
            .map(
              (g) =>
                g.name +
                " • " +
                fmt(g.saved) +
                " of " +
                fmt(g.target) +
                " saved.",
            )
            .join("\n")
        : "What would you like to save for? Add your first goal in Plan.",
    );
  if (intent === "budget") {
    const b = s.budgets.find((b) => b.category === (category ?? "all"));
    return b
      ? answer(
          when +
            " • " +
            fmt(b.used) +
            " recorded against " +
            fmt(b.limit) +
            ". " +
            fmt(Math.abs(b.remaining)) +
            (b.remaining < 0 ? " over budget." : " left."),
          b.remaining < 0 ? "concerned" : "happy",
        )
      : answer("There’s no matching budget for " + when + ". Set one in Plan.");
  }
  const basis = when + " • " + s.flags.expenses.toLowerCase() + " expenses. ";
  if (intent === "income")
    return answer(
      s.inc.length
        ? when + " • " + s.flags.income + " income is " + fmt(s.income) + "."
        : "Add your income for " + when + " in Money.",
    );
  const balanceQuestion =
    intent === "balance" || intent === "afford" || intent === "save";
  const net =
    s.netChange < 0
      ? "a decrease of " + fmt(-s.netChange)
      : s.netChange > 0
        ? "an increase of " + fmt(s.netChange)
        : "no net change";
  if (balanceQuestion && s.needsOpening)
    return answer(
      when +
        " shows " +
        net +
        (s.flags.income === "Estimated" || s.flags.expenses === "Estimated"
          ? " including estimates"
          : " from recorded transactions") +
        ". I don’t have your starting balance, so I can’t tell how much is available. Set Opening balance in Money for " +
        when +
        ".",
    );
  if (!s.out.length && !(balanceQuestion && s.opening !== undefined))
    return answer(
      "I don’t have expenses for " +
        when +
        ". Add a transaction or import a statement in Money.",
    );
  const top = s.breakdown[0];
  if (
    (intent === "largest" || intent === "reduce") &&
    top?.category === "other" &&
    s.flags.expenses === "Actual"
  ) {
    const unclassified = s.out.filter((t) => t.category === "other");
    const upi = total(
      unclassified.filter((t) => /\bupi\b/i.test(t.description)),
    );
    const bank = total(
      unclassified.filter(
        (t) =>
          !/\bupi\b/i.test(t.description) &&
          /\b(?:account transfer|imps|neft|rtgs)\b/i.test(t.description),
      ),
    );
    const known = s.breakdown[1];
    const biggest = unclassified.reduce((a, b) =>
      a.amount >= b.amount ? a : b,
    );
    return answer(
      basis +
        fmt(top.amount) +
        " of " +
        fmt(s.expenses) +
        " is under Other. I can’t tell what those payments were for. " +
        (upi ? "UPI payments total " + fmt(upi) + " within Other. " : "") +
        (bank ? "Bank transfers total " + fmt(bank) + " within Other. " : "") +
        (known
          ? "The largest named category is " +
            names[known.category] +
            " at " +
            fmt(known.amount) +
            ". "
          : "") +
        "The largest entry in Other was " +
        fmt(biggest.amount) +
        " on " +
        biggest.date +
        ". " +
        "In Money, filter by Other and tap a payment to set its category.",
    );
  }
  if (intent === "largest")
    return answer(
      basis +
        names[top.category] +
        " leads at " +
        fmt(top.amount) +
        " of " +
        fmt(s.expenses) +
        ". " +
        s.breakdown
          .slice(1, 3)
          .map((v) => names[v.category] + " " + fmt(v.amount))
          .join(" • "),
    );
  if (intent === "expenses")
    return answer(
      basis +
        "You have " +
        fmt(s.expenses) +
        " in spending, excluding transfers to savings.",
    );
  if (intent === "category") {
    const rows = s.out.filter((t) => t.category === category);
    return answer(
      rows.length && category
        ? basis +
            names[category] +
            " totals " +
            fmt(total(rows)) +
            ". " +
            rows
              .slice(0, 4)
              .map((r) => r.description + " " + fmt(r.amount))
              .join(" • ")
        : "I can’t find matching expenses in " +
            when +
            ". Which category should I check?",
    );
  }
  if (intent === "reduce") {
    const item =
      s.breakdown.find((v) =>
        ["shopping", "entertainment", "subscriptions"].includes(v.category),
      ) ?? top;
    return answer(
      basis +
        "Review " +
        names[item.category].toLowerCase() +
        " first. A 10% reduction from " +
        fmt(item.amount) +
        " would free up about " +
        fmt(Math.round(item.amount / 10)) +
        ".",
    );
  }
  if (intent === "commitments") {
    const fixed = s.breakdown.filter((v) =>
      ["housing", "debt", "subscriptions", "utilities"].includes(v.category),
    );
    return answer(
      fixed.length
        ? basis +
            "Likely fixed costs total " +
            fmt(total(fixed)) +
            ". " +
            fixed
              .map((v) => names[v.category] + " " + fmt(v.amount))
              .join(" • ")
        : "I don’t see fixed payments for " +
            when +
            ". Do you pay rent or have debt repayments?",
    );
  }
  if (intent === "compare") {
    const before = finance(data, shift(month, -1));
    if (!before.out.length)
      return answer(
        "I need expenses from " + prettyMonth(before.month) + " to compare.",
      );
    return answer(
      basis +
        fmt(s.expenses) +
        " compared with " +
        fmt(before.expenses) +
        " in " +
        prettyMonth(before.month) +
        " (" +
        before.flags.expenses.toLowerCase() +
        ").",
    );
  }
  if (!s.inc.length && !(balanceQuestion && s.opening !== undefined))
    return answer(
      "What is your income for " +
        when +
        "? Add it in Money so I can work out your balance.",
    );
  const head =
    s.opening !== undefined && balanceQuestion
      ? when +
        " • " +
        fmt(s.opening) +
        " opening balance, " +
        fmt(s.income) +
        " in, " +
        fmt(s.expenses) +
        " spent" +
        (s.transfers
          ? ", " + fmt(s.transfers) + " transferred to savings"
          : "") +
        ". Your recorded balance is " +
        fmt(s.left) +
        ". "
      : when +
        " • " +
        s.flags.income.toLowerCase() +
        " income and " +
        s.flags.expenses.toLowerCase() +
        " expenses. ";
  if (intent === "net")
    return answer(
      head +
        (s.expenses > s.income
          ? "Yes. Spending exceeds income by "
          : "No. Income covers spending with a difference of ") +
        fmt(Math.abs(s.income - s.expenses)) +
        ".",
      s.expenses > s.income ? "concerned" : "happy",
    );
  if (intent === "save") {
    const goal = data.goals.find((g) => g.saved < g.target);
    return answer(
      head +
        (s.netChange <= 0
          ? "There’s no surplus in these figures. Review fixed costs first."
          : "You have " +
            fmt(s.netChange) +
            " in monthly surplus before unrecorded bills. " +
            (goal
              ? "Your " +
                goal.name +
                " goal needs " +
                fmt(goal.target - goal.saved) +
                " more. "
              : "") +
            "How much do you need to keep for upcoming bills?"),
    );
  }
  if (intent === "afford") {
    const available = s.available ?? 0;
    const number = q.match(/\d[\d,]*(?:\.\d+)?\s*k?/)?.[0].trim();
    const amount = number
      ? minor(number.replace("k", "")) * (number.endsWith("k") ? 1000 : 1)
      : 0;
    return answer(
      head +
        (amount > available
          ? fmt(amount) +
            " would exceed the available amount by " +
            fmt(amount - available) +
            "."
          : !available
            ? "There’s no room for extra spending within your recorded funds and budget."
            : amount
              ? fmt(amount) +
                " extra would leave " +
                fmt(available - amount) +
                " within your available funds and budget."
              : fmt(available) +
                " is available before any unrecorded bills, within your budget if set. " +
                (s.days ? "That’s about " + fmt(s.daily) + " a day. " : "") +
                "What purchase are you considering?"),
      !available || available < amount ? "concerned" : "happy",
    );
  }
  if (s.opening !== undefined)
    return answer(
      head + "That’s " + net + " this month.",
      s.left < 0 ? "concerned" : "happy",
    );
  return answer(
    head +
      fmt(s.income) +
      " in, " +
      fmt(s.expenses) +
      " spent" +
      (s.transfers ? ", " + fmt(s.transfers) + " saved" : "") +
      ". That leaves " +
      fmt(s.left) +
      ".",
    s.left < 0 ? "concerned" : "happy",
  );
}
