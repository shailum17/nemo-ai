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
  let [d, m, y] = s.replace(/['‘’]\s?/, "").split(/[-/ .]/);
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
const date =
  /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/. ](?:\d{1,2}|[a-z]{3})[-/. ](?:\d{4}|(?:['‘’] ?)?\d{2}))(?: |$)/i;
const referenceColumns =
  /(?:^| )\d{12,20} ([+-]?\d[\d,]*(?:\.\d{1,2})?) ([+-]?\d[\d,]*(?:\.\d{1,2})?)$/;
type Columns = {
  description: string;
  amount: string;
  balance?: string;
  creditAmount?: string;
  marker?: string;
};

// In Date / Details / Ref No. / Amount / Balance tables, PDF text order
// can put the last three cells after several lines of wrapped details.
function referenceRow(
  lines: string[],
  index: number,
  body: string,
): Columns | undefined {
  for (let i = index; i < Math.min(index + 8, lines.length); i++) {
    if (i > index) {
      if (!lines[i] || date.test(lines[i])) break;
      body = (body + " " + lines[i]).trim();
    }
    const columns = body.match(referenceColumns);
    if (columns)
      return {
        description: body.slice(0, columns.index),
        amount: columns[1],
        balance: columns[2],
      };
  }
}

function standardRow(body: string): Columns | undefined {
  const nums = Array.from(
    body.matchAll(
      /(?:^|\s)([+-]?[\d,]+(?:\.\d{1,2})?)(?:\s*(cr|dr)\b)?(?=\s|$)/gi,
    ),
  );
  if (!nums.length) return;
  // Without known columns, prefer decimal values over numeric references.
  const decimals = nums.filter((n) => n[1].includes("."));
  const values = (decimals.length ? decimals : nums).slice(-3);
  const first = values[0];
  return {
    description: body.slice(0, first.index),
    amount: first[1],
    marker: first[2]?.toLowerCase(),
    creditAmount: values.length === 3 ? values[1][1] : undefined,
    balance: values.length > 1 ? values.at(-1)![1] : undefined,
  };
}

export function extract(text: string) {
  return readStatement(text).rows;
}

// PDF text can list all summary headings first, then all their values.
// Only follow known summary labels so a transaction date or reference cannot
// become the starting amount when the opening cell is missing.
const openingLabel = /^opening\s+bal(?:ance)?\b\.?/i;
function printedOpening(lines: string[]) {
  for (const [index, line] of lines.entries()) {
    const content = line.replace(date, "");
    const label = content.match(openingLabel);
    if (!label) continue;
    let rest = content.slice(label[0].length).trim();
    for (let i = index; i < Math.min(index + 12, lines.length); i++) {
      if (i > index) rest = lines[i];
      if (/total credits?\b/i.test(rest)) {
        // Some exports put the complete header and its figures on one line.
        rest = rest.replace(/^\D*?\bclosing balance\b\s*/i, "");
      }
      if (date.test(rest)) break;
      const value = rest.match(
        /^(?:\(\s*\)\s*)?(?:[:=]\s*)?([+-]?\d+(?:,\d{2,3})*(?:\.\d{1,2})?)(?:\s*(cr|dr)\b)?(?=\s|$)/i,
      );
      if (value) {
        const amount = minor(value[1]);
        return value[2]?.toLowerCase() === "dr" ? -Math.abs(amount) : amount;
      }
      if (
        rest.replace(
          /total credits?|interest earned|total debits?|closing balance|[\s()+:=-]/gi,
          "",
        )
      )
        break;
    }
  }
}

function readStatement(text: string) {
  const rows: Transaction[] = [];
  let prior: number | undefined;
  let opening: number | undefined;
  let running: number | undefined;
  const lines = text.split(/\r\n?|\n/).map((raw) =>
    raw
      .replace(/[−﹣－]/g, "-")
      .replace(/(?:[₹$€£]|\bINR)\s*/gi, "")
      .replace(/(^|\s)([+-])\s+(?=\d)/g, "$1$2")
      .replace(/\s+/g, " ")
      .trim(),
  );
  const hasReferenceHeader =
    /\bdetails\s+ref\.?\s*no\.?\s+amount\s+balance\b/i.test(text);
  for (const [index, line] of lines.entries()) {
    const match = line.match(date);
    if (!match) continue;
    const body = line.slice(match[0].length).replace(date, "");
    // Don't treat a lone balance as the amount in an incomplete table row.
    const needsBoth =
      hasReferenceHeader ||
      (/['‘’]/.test(match[1]) && /(?:^| )\d{12,20}(?: |$)/.test(body));
    const fields =
      referenceRow(lines, index, body) ??
      (needsBoth ? undefined : standardRow(body));
    if (!fields) continue;
    const desc = fields.description.trim().slice(0, 180);
    if (!desc) continue;
    const balance = fields.balance ? minor(fields.balance) : undefined;
    const debitOrSigned = minor(fields.amount);
    const amount = Math.abs(debitOrSigned || minor(fields.creditAmount ?? "0"));
    let credit =
      fields.creditAmount !== undefined
        ? !debitOrSigned
        : /salary|refund|interest paid|deposit|credit|received|cashback|\bcr\b/i.test(
            desc,
          );
    if (
      prior !== undefined &&
      balance !== undefined &&
      Math.abs(balance - prior) === amount
    )
      credit = balance > prior;
    if (fields.amount.startsWith("+") || fields.marker === "cr") credit = true;
    if (
      fields.amount.startsWith("-") ||
      fields.marker === "dr" ||
      /\b(?:debit|dr)\b/i.test(desc)
    )
      credit = false;
    prior = balance;
    if (
      openingLabel.test(desc) ||
      /opening balance|closing balance|balance b\/f/i.test(desc)
    )
      continue;
    const result = transactionSchema.safeParse({
      id: newId(),
      date: parseDay(match[1]),
      description: desc,
      amount,
      type: credit ? "income" : "expense",
      category: credit ? "income" : categorise(desc),
      source: "statement",
    });
    if (!result.success) continue;
    const row = result.data;
    // Suggest a start only when the rows begin on day one and every running
    // balance reconciles in order. The user still confirms it during review.
    const change = credit ? amount : -amount;
    if (!rows.length) {
      if (balance !== undefined && row.date.endsWith("-01"))
        opening = balance - change;
    } else if (
      running === undefined ||
      balance !== running + change ||
      row.date < rows.at(-1)!.date ||
      row.date.slice(0, 7) !== rows[0].date.slice(0, 7)
    ) {
      opening = undefined;
    }
    running = balance;
    rows.push(row);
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
  // A labelled amount also works with a single transaction, a quiet first
  // day or a statement that lists the newest payments first.
  const month = rows[0]?.date.slice(0, 7);
  const printed =
    month && rows.every((r) => r.date.startsWith(month))
      ? printedOpening(lines)
      : undefined;
  const start = printed ?? (rows.length > 1 ? opening : undefined);
  return {
    rows,
    opening:
      start !== undefined && Math.abs(start) <= 1e12
        ? { month, amount: start }
        : undefined,
  };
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
    const { rows, opening } = readStatement(doc.text);
    if (!rows.length)
      fail(
        400,
        "No dated transactions found. Try a different statement or enter them manually.",
      );
    const cover = (await parser.getScreenshot({ first: 1, desiredWidth: 640 }))
      .pages[0];
    return { pages: doc.total, preview: cover.dataUrl, rows, opening };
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
