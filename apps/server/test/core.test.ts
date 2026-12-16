import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { buildApp } from "../src/app.js";
import { extract, statement } from "../src/services/statement.js";
import { reply } from "../src/services/chat.js";
import { demoData } from "../src/demo.js";
import {
  stateSchema,
  emptyData,
  monthNow,
  snapshot,
  shift,
  money,
  prompts,
  type Message,
} from "../../../packages/shared/src/index.js";

test("forecast is replaced by actuals without double counting", () => {
  const data = emptyData("Ravi");
  data.profile.income[0].amount = 12000000;
  data.profile.annual = true;
  data.profile.expenses.housing = 350000;
  const m = monthNow();
  assert.equal(snapshot(data, m).left, 650000);
  assert.equal(snapshot(data, shift(m, -1)).income, 0);
  data.transactions.push({
    id: "1",
    date: m + "-01",
    description: "Flat",
    amount: 420000,
    category: "housing",
    frequency: "Once",
    type: "expense",
    source: "statement",
  });
  const s = snapshot(data, m);
  assert.equal(s.left, 580000);
  assert.equal(s.flags.expenses, "Actual");
  assert.equal(s.flags.balance, "Estimated");
});
test("extract debit, credit, running balances and categories", () => {
  const rows = extract(
    "01/04/2026 NEFT Salary 0.00 84,000.00 90,000.00\n02/04/2026 Uber 302.20 0.00 89,697.80\n03/04/2026 Reversal 302.20 90,000.00",
  );
  assert.deepEqual(
    rows.map((r) => [r.date, r.category, r.amount]),
    [
      ["2026-04-01", "income", 8400000],
      ["2026-04-02", "transport", 30220],
      ["2026-04-03", "income", 30220],
    ],
  );
});
test("signed rows, debit markers and recurring payments", () => {
  const rows = extract(
    "01-Apr-26 Spotify 119.00 DR\n2026-05-01 Spotify -119.00\n2026-05-02 Transfer +525.50\n31/02/2026 Invalid 100.00",
  );
  assert.equal(rows.length, 3);
  assert.equal(rows[0].recurring, true);
  assert.equal(rows[1].category, "subscriptions");
  assert.equal(rows[2].type, "income");
});
test("real PDF yields a preview and review rows, with distinct error states", async () => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage();
  await assert.rejects(statement(Buffer.from("no pdf")), /choose a PDF/);
  await assert.rejects(statement(Buffer.from(await pdf.save())), /scan/);
  page.drawText("02/04/2026 Zomato 123.40 DR");
  const result = await statement(Buffer.from(await pdf.save()));
  assert.equal(result.pages, 1);
  assert.match(result.preview, /^data:image/);
  assert.equal(result.rows[0].amount, 12340);
});
test("all eight prompts plus contextual follow-up use saved figures", async () => {
  const data = stateSchema.parse(demoData()),
    history: Message[] = [];
  for (const q of prompts) {
    const answer = await reply(data, q, history);
    assert.notEqual(answer.intent, "unknown");
    assert.match(answer.text, /₹/);
    history.push(answer);
    if (answer.intent === "category") {
      const prev = await reply(data, "and last month?", history);
      assert.equal(prev.month, shift(monthNow(), -1));
      assert.equal(prev.category, "subscriptions");
      assert.match(prev.text, /768/);
    }
  }
  assert.match((await reply(emptyData(), prompts[0], [])).text, /don’t have/);
  const changed = demoData();
  changed.transactions[0].amount += 1000;
  assert.ok(
    (await reply(changed, prompts[0], [])).text.includes(
      money(snapshot(changed, monthNow()).left, changed.profile),
    ),
  );
});
test("local accounts are isolated, authenticated, versioned, and persistent across logins", async (t) => {
  const api = buildApp(":memory:");
  t.after(() => api.close());
  const auth = (token: string) => ({ authorization: "Bearer " + token });
  const credentials = {
    name: "Maya",
    email: "maya@example.com",
    password: "demo-pass-884",
  };
  const { token } = (
    await api.inject({ method: "POST", url: "/signup", payload: credentials })
  ).json();
  const headers = auth(token);
  assert.equal((await api.inject({ url: "/workspace" })).statusCode, 401);
  const workspace = (await api.inject({ url: "/workspace", headers })).json();
  assert.equal(workspace.data.profile.name, "Maya");
  workspace.data.profile.savings = 18200;
  const save = () =>
    api.inject({
      method: "PUT",
      url: "/workspace",
      headers,
      payload: workspace,
    });
  assert.equal((await save()).statusCode, 200);
  assert.equal((await save()).statusCode, 409);
  const demo = (await api.inject({ method: "POST", url: "/demo" })).json();
  assert.notEqual(
    (await api.inject({ url: "/workspace", headers: auth(demo.token) })).json()
      .data.profile.name,
    "Maya",
  );
  assert.equal(
    (await api.inject({ url: "/dashboard", headers })).json().savings,
    18200,
  );
  await api.inject({ method: "POST", url: "/logout", headers });
  assert.equal(
    (await api.inject({ url: "/workspace", headers })).statusCode,
    401,
  );
  const second = (
    await api.inject({ method: "POST", url: "/login", payload: credentials })
  ).json();
  assert.equal(
    (
      await api.inject({ url: "/workspace", headers: auth(second.token) })
    ).json().data.profile.savings,
    18200,
  );
  await api.inject({
    method: "DELETE",
    url: "/account",
    headers: auth(second.token),
  });
  assert.equal(
    (await api.inject({ method: "POST", url: "/login", payload: credentials }))
      .statusCode,
    401,
  );
});
