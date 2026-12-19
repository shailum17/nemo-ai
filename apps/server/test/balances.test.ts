import assert from "node:assert/strict";
import { test } from "node:test";
import { PDFDocument } from "pdf-lib";
import {
  emptyData,
  prompts,
  snapshot,
  stateSchema,
} from "../../../packages/shared/src/index.js";
import { reply } from "../src/services/chat.js";
import { extract, statement } from "../src/services/statement.js";

const month = "2026-04";
const lines = [
  "01 Apr '26 Interest Cr. 9000000000000001 0.90 1,000.90",
  "02 Apr '26 UPI-Credit-Example 9000000000000002 200 1,200.90",
  "03 Apr '26 UPI-Debit-Example 9000000000000003 -700 500.90",
  "04 Apr '26 Account Transfer-Debit-Example 9000000000000004 -300 200.90",
];
function workspace() {
  const data = emptyData("Alex");
  data.transactions = extract(lines.join("\n"));
  return data;
}

test("PDF suggests a monthly opening only for reconciled running balances from day one", async () => {
  async function preview(text: string[]) {
    const pdf = await PDFDocument.create();
    pdf.addPage().drawText(text.join("\n"), { x: 25, y: 500, size: 10 });
    return statement(Buffer.from(await pdf.save()));
  }
  const result = await preview(lines);
  assert.equal(result.rows.length, 4);
  assert.deepEqual(result.opening, { month, amount: 100000 });
  assert.equal((await preview(lines.slice(1))).opening, undefined);
  assert.equal((await preview([lines[0], lines[2]])).opening, undefined);
  assert.equal(
    (await preview([lines[0], lines[1].replace("Apr", "May")])).opening,
    undefined,
  );
});

test("chat separates cash flow from the balance, accounts for the budget and never counts opening as income", async () => {
  const data = workspace();
  const ask = async (question: string) =>
    (await reply(data, question, [], month)).text;
  assert.equal(snapshot(data, month).available, undefined);
  assert.match(await ask(prompts[0]), /decrease of ₹799\.10.*Opening balance/);
  assert.match(await ask(prompts[3]), /starting balance/);
  data.openingBalances = { [month]: 100000 };
  const saved = stateSchema.parse(data);
  const view = snapshot(saved, month, "2026-04-21");
  assert.equal(view.income, 20090);
  assert.equal(view.expenses, 100000);
  assert.equal(view.netChange, -79910);
  assert.equal(view.left, 20090);
  assert.equal(view.daily, 2009);
  assert.equal(snapshot(saved, "2026-05").opening, undefined);
  assert.match(
    await ask(prompts[0]),
    /recorded balance is ₹200\.90.*decrease of ₹799\.10/,
  );
  assert.match(await ask(prompts[3]), /₹200\.90 is available/);
  assert.match(await ask(prompts[7]), /exceeds income by ₹799\.10/);
  data.budgets.push({ id: "all", month, category: "all", limit: 105000 });
  assert.match(await ask(prompts[3]), /₹50 is available/);
  assert.match(await ask("Can I afford ₹60?"), /exceed.*₹10/);
});

test("zero opening is known and a savings transfer reduces cash only once", () => {
  const data = workspace();
  data.transactions = data.transactions.slice(-1);
  data.transactions[0].category = "savings";
  data.profile.income[0].amount = 900000;
  data.profile.expenses.housing = 200000;
  data.openingBalances = { [month]: 0 };
  const s = snapshot(data, month, "2026-04-05");
  assert.equal(s.needsOpening, false);
  assert.equal(s.left, -30000);
  assert.equal(s.transfers, 30000);
  assert.equal(s.expenses, 0);
  assert.equal(s.available, 0);
});

test("uncategorised payments are described by channel without assuming purchases", async () => {
  const data = workspace();
  const { text } = await reply(data, prompts[1], [], month);
  assert.match(text, /UPI payments total ₹700/);
  assert.match(text, /Bank transfers total ₹300/);
  assert.doesNotMatch(text, /Other leads|Example/);
  data.transactions[2].category = "groceries";
  assert.match(
    (await reply(data, prompts[1], [], month)).text,
    /Food & groceries leads at ₹700/,
  );
});

test("name questions use the current profile even with no transactions or a different previous speaker", async () => {
  const answer = await reply(emptyData("Alex"), "what is my name", []);
  assert.match(answer.text, /Alex/);
  const follow = await reply(
    emptyData("Sam"),
    "no no the owner of this account",
    [answer],
  );
  assert.match(follow.text, /Sam/);
  assert.doesNotMatch(follow.text, /Alex/);
  assert.match(
    (await reply(emptyData(), "who am I?", [])).text,
    /no name saved/,
  );
});
