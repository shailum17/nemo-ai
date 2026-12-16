import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { buildApp } from "../src/app.js";
import {
  monthNow,
  iso,
  money,
  type Versioned,
  type Transaction,
  type Snapshot,
} from "../../../packages/shared/src/index.js";

test("the local web app can preflight workspace saves and account deletion", async (t) => {
  const api = buildApp(":memory:");
  t.after(() => api.close());
  const origin = process.env.WEB_ORIGIN || "http://localhost:8081";
  for (const [method, url] of [
    ["PUT", "/workspace"],
    ["DELETE", "/account"],
  ]) {
    const response = await api.inject({
      method: "OPTIONS",
      url,
      headers: {
        origin,
        "access-control-request-method": method,
        "access-control-request-headers": "authorization,content-type",
      },
    });
    assert.equal(response.statusCode, 204);
    assert.equal(response.headers["access-control-allow-origin"], origin);
    const allowed = String(response.headers["access-control-allow-methods"]);
    assert.ok(allowed.split(/,\s*/).includes(method));
  }
});

test("authenticated PDF preview, review, budget crossing and chat share the same ledger", async (t) => {
  const api = buildApp(":memory:");
  t.after(() => api.close());
  const login = await api.inject({ method: "POST", url: "/demo" });
  const headers = { authorization: "Bearer " + login.json().token };
  const workspace: Versioned = (
    await api.inject({ url: "/workspace", headers })
  ).json();
  const before: Snapshot = (
    await api.inject({ url: "/dashboard", headers })
  ).json();
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText(iso() + " Myntra 1049.00 DR");
  const boundary = "NemoSample";
  const payload = Buffer.concat([
    Buffer.from(
      "--" +
        boundary +
        '\r\nContent-Disposition: form-data; name="file"; filename="demo.pdf"\r\nContent-Type: application/pdf\r\n\r\n',
    ),
    Buffer.from(await pdf.save()),
    Buffer.from("\r\n--" + boundary + "--\r\n"),
  ]);
  const review = await api.inject({
    method: "POST",
    url: "/statements/process",
    headers: {
      ...headers,
      "content-type": "multipart/form-data; boundary=" + boundary,
    },
    payload,
  });
  assert.equal(review.statusCode, 200);
  const item: Transaction = review.json().rows[0];
  assert.equal(item.category, "shopping");
  assert.equal(item.amount, 104900);
  const check = async (): Promise<Snapshot> =>
    (await api.inject({ url: "/dashboard", headers })).json();
  assert.equal((await check()).left, before.left);
  item.amount = 100000;
  workspace.data.transactions.push(item);
  const write = await api.inject({
    method: "PUT",
    url: "/workspace",
    headers,
    payload: workspace,
  });
  assert.equal(write.statusCode, 200);
  const after = await check();
  assert.equal(after.left, before.left - 100000);
  assert.equal(
    after.budgets.find((b) => b.category === "shopping")?.remaining,
    -25000,
  );
  const chat = await api.inject({
    method: "POST",
    url: "/chat/demo-thread",
    headers,
    payload: { question: "What’s left this month?", month: monthNow() },
  });
  assert.equal(chat.statusCode, 200);
  assert.ok(
    chat.json().text.includes(money(after.left, workspace.data.profile)),
  );
});
