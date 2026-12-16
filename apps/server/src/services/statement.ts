import { PDFParse } from "pdf-parse";
import {
  minor,
  newId,
  transactionSchema,
  type Category,
  type Transaction,
} from "../../../../packages/shared/src/index.js";
import { fail } from "../store.js";
const rules: [RegExp, Category][] = [
  [/rent|mortgage|housing/i, "housing"],
  [
    /spotify|netflix|prime video|hotstar|subscription|youtube premium/i,
    "subscriptions",
  ],
  [
    /swiggy|zomato|bigbasket|blinkit|zepto|grocery|groceries|restaurant|cafe|market/i,
    "groceries",
  ],
  [/uber|ola\b|metro|fuel|irctc|petrol|rapido/i, "transport"],
  [/amazon|flipkart|myntra|shopping|uniqlo/i, "shopping"],
  [/cinema|bookmyshow|movie/i, "entertainment"],
  [/medical|pharm|hospital|doctor/i, "healthcare"],
  [/electric|water bill|recharge|broadband|jio|airtel/i, "utilities"],
  [/loan|\bemi\b/i, "debt"],
];
export const categorise = (s: string) =>
  rules.find(([r]) => r.test(s))?.[1] ?? "other";
function parseDay(s: string) {
  let [d, m, y] = s.split(/[-/ .]/);
  if (d.length === 4) [y, d] = [d, y];
  if (isNaN(+m))
    m = String(
      [
        "jan",
        "feb",
        "mar",
        "apr",
        "may",
        "jun",
        "jul",
        "aug",
        "sep",
        "oct",
        "nov",
        "dec",
      ].indexOf(m.toLowerCase().slice(0, 3)) + 1,
    );
  return [
    y.length === 2 ? "20" + y : y,
    m.padStart(2, "0"),
    d.padStart(2, "0"),
  ].join("-");
}
export function extract(text: string) {
  const rows: Transaction[] = [];
  let prior: number | undefined;
  const date =
    /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/. ](?:\d{1,2}|[a-z]{3})[-/. ](?:\d{4}|\d{2}))\s+/i;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw
      .trim()
      .replace(/[₹$€£]/g, "")
      .replace(/\bINR\s*/gi, "");
    const match = line.match(date);
    if (!match) continue;
    const body = line.slice(match[0].length).replace(date, "");
    const nums = Array.from(
      body.matchAll(
        /(?:^|\s)([+-]?[\d,]+(?:\.\d{1,2})?)(?:\s*(cr|dr)\b)?(?=\s|$)/gi,
      ),
    );
    if (!nums.length) continue;
    // Account references can be numeric, so prefer decimal-formatted bank columns.
    const decimals = nums.filter((n) => n[1].includes("."));
    const values = (decimals.length ? decimals : nums).slice(-3);
    const first = values[0],
      last = values.at(-1)!;
    const desc = body
      .slice(0, first.index)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 180);
    if (!desc) continue;
    const balance = values.length > 1 ? minor(last[1]) : undefined;
    const amount = Math.abs(
      minor(first[1]) || (values.length === 3 ? minor(values[1][1]) : 0),
    );
    let credit =
      /salary|refund|interest paid|deposit|credit|received|cashback|\bcr\b/i.test(
        desc,
      );
    if (values.length === 3) credit = !minor(first[1]);
    if (
      prior !== undefined &&
      balance !== undefined &&
      Math.abs(balance - prior) === amount
    )
      credit = balance > prior;
    if (first[1].startsWith("+") || first[2]?.toLowerCase() === "cr")
      credit = true;
    if (
      first[1].startsWith("-") ||
      first[2]?.toLowerCase() === "dr" ||
      /\b(?:debit|dr)\b/i.test(desc)
    )
      credit = false;
    prior = balance;
    if (/opening balance|closing balance|balance b\/f/i.test(desc)) continue;
    const result = transactionSchema.safeParse({
      id: newId(),
      date: parseDay(match[1]),
      description: desc,
      amount,
      type: credit ? "income" : "expense",
      category: credit ? "income" : categorise(desc),
      source: "statement",
    });
    if (result.success) rows.push(result.data);
  }
  const seen = new Map<string, Transaction>();
  for (const t of rows) {
    const key = t.description.trim().toLowerCase();
    const other = seen.get(key);
    if (
      other &&
      other.date.slice(0, 7) !== t.date.slice(0, 7) &&
      Math.abs(other.amount - t.amount) <= t.amount * 0.05
    )
      other.recurring = t.recurring = true;
    seen.set(key, t);
  }
  return rows;
}
export async function statement(input: Buffer) {
  if (!input.subarray(0, 5).equals(Buffer.from("%PDF-")))
    fail(400, "Please choose a PDF bank statement.");
  const parser = new PDFParse({
    data: new Uint8Array(input),
    maxImageSize: 8000000,
  });
  try {
    const info = await parser.getInfo();
    if (info.total > 40)
      fail(400, "Choose a statement with 40 pages or fewer.");
    const doc = await parser.getText({ cellSeparator: "\t", pageJoiner: "" });
    if (!doc.pages.some((p) => p.text.trim().length > 5))
      fail(400, "This looks like a scan. Try a PDF with selectable text.");
    const rows = extract(doc.text);
    if (!rows.length)
      fail(
        400,
        "No dated transactions found. Try a different statement or enter them manually.",
      );
    const cover = (await parser.getScreenshot({ first: 1, desiredWidth: 640 }))
      .pages[0];
    return { pages: doc.total, preview: cover.dataUrl, rows };
  } catch (e) {
    if (e instanceof Error && "statusCode" in e) throw e;
    fail(
      400,
      e instanceof Error && /password|encrypted/i.test(e.name + e.message)
        ? "This PDF is locked. Choose an unlocked copy."
        : "Unable to read this PDF. Try another bank export.",
    );
  } finally {
    await parser.destroy();
  }
}
