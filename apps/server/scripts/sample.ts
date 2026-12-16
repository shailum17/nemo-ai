import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { mkdir, writeFile } from "node:fs/promises";
import {
  iso,
  monthNow,
  prettyMonth,
} from "../../../packages/shared/src/index.js";
import { statement } from "../src/services/statement.js";
import assert from "node:assert/strict";

// A synthetic, current-month fixture for demos and parser checks.
const records: [number, string, number][] = [
  [1, "Studio North salary", 84000],
  [2, "Apartment rent", -25000],
  [2, "Netflix", -649],
  [3, "BigBasket", -3460],
  [4, "Electricity bill", -2150],
  [5, "Metro pass", -1600],
  [6, "Spotify", -119],
  [7, "Freelance design", 8000],
  [8, "Myntra", -3850],
  [9, "BookMyShow", -850],
  [10, "Zomato", -680],
  [12, "Uniqlo", -1400],
  [13, "Uber", -420],
  [15, "Fresh Market", -2180],
];
const format = (n: number) =>
  n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const pdf = await PDFDocument.create();
pdf.setTitle("Nemo demo | Fictional monthly activity");
const page = pdf.addPage([595, 842]);
const normal = await pdf.embedFont(StandardFonts.Helvetica),
  bold = await pdf.embedFont(StandardFonts.HelveticaBold);
const ink = rgb(0.05, 0.17, 0.15),
  green = rgb(0.04, 0.38, 0.31),
  soft = rgb(0.32, 0.43, 0.4),
  mint = rgb(0.9, 0.98, 0.95),
  white = rgb(1, 1, 1);
function label(
  value: string,
  x: number,
  y: number,
  size = 11,
  strong = false,
  color = ink,
  right = false,
) {
  const font = strong ? bold : normal;
  page.drawText(value, {
    x: x - (right ? font.widthOfTextAtSize(value, size) : 0),
    y,
    font,
    size,
    color,
  });
}
page.drawRectangle({ x: 0, y: 712, width: 595, height: 130, color: ink });
label("nemo", 36, 793, 22, true, mint);
label("SAMPLE DATA  /  FOR TESTING ONLY", 559, 796, 9, true, mint, true);
label("Monthly activity", 36, 743, 28, true, white);
label(prettyMonth(monthNow()), 559, 744, 14, true, white, true);
const income = records.reduce((a, r) => a + Math.max(0, r[2]), 0);
const out = records.reduce((a, r) => a + Math.max(0, -r[2]), 0);
for (const [i, caption] of ["MONEY IN", "MONEY OUT", "NET CHANGE"].entries()) {
  label(caption, 36 + i * 180, 674, 9, true, soft);
  label(
    format([income, out, income - out][i]),
    36 + i * 180,
    647,
    19,
    true,
    green,
  );
}
page.drawRectangle({ x: 36, y: 587, width: 523, height: 33, color: mint });
label("DATE", 46, 599, 9, true, green);
label("DESCRIPTION", 145, 599, 9, true, green);
label("AMOUNT (INR)", 435, 599, 9, true, green, true);
label("BALANCE", 548, 599, 9, true, green, true);
let balance = 0;
const expected = records.map(([day, desc, delta], index) => {
  const date =
    monthNow() +
    "-" +
    String(Math.min(day, Number(iso().slice(-2)))).padStart(2, "0");
  const y = 563 - index * 31;
  balance += delta;
  label(date, 46, y, 10, false, soft);
  label(desc, 145, y, 11);
  label(
    format(Math.abs(delta)) + (delta < 0 ? " DR" : " CR"),
    435,
    y,
    10,
    true,
    delta < 0 ? ink : green,
    true,
  );
  label(format(balance), 548, y, 10, false, soft, true);
  page.drawLine({
    start: { x: 36, y: y - 10 },
    end: { x: 559, y: y - 10 },
    color: rgb(0.87, 0.92, 0.9),
    thickness: 0.65,
  });
  return [date, desc, delta * 100];
});
label("Fictional transactions", 36, 100, 13, true);
label(
  "Use this sample to test import and review in Nemo. All amounts are in Indian rupees.",
  36,
  78,
  10,
  false,
  soft,
);
label("DEMO  /  NO REAL ACCOUNT", 36, 36, 9, true, green);
label("1 / 1", 559, 36, 9, true, green, true);
const bytes = Buffer.from(await pdf.save());
const { rows } = await statement(bytes);
assert.deepEqual(
  rows.map((t) => [
    t.date,
    t.description,
    t.type === "income" ? t.amount : -t.amount,
  ]),
  expected,
);
await mkdir("output/pdf", { recursive: true });
await writeFile("output/pdf/nemo-demo.pdf", bytes);
console.log(
  "Verified",
  rows.length,
  "rows, INR",
  format(balance),
  "net change.",
);
