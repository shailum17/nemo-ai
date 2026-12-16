import { useState } from "react";
import { View, Image, Platform } from "react-native";
import * as Picker from "expo-document-picker";
import { FileUp, Plus, Check } from "lucide-react-native";
import { total, names, type Transaction } from "@nemo/shared";
import { useApp } from "./store";
import { request, message } from "./lib/api";
import {
  S,
  T,
  C,
  Muted,
  Card,
  Button,
  Bar,
  ErrorText,
  Head,
  haptic,
} from "./ui";
import Nemo from "./nemo/Nemo";
import { Editor, Entry, makeRow } from "./Transactions";
type Result = { pages: number; preview: string; rows: Transaction[] };
export function Statement({ done }: { done: () => void }) {
  const { data, update, fmt } = useApp();
  const [loading, set] = useState(false),
    [progress, percent] = useState(0),
    [error, fail] = useState(""),
    [file, title] = useState(""),
    [result, show] = useState<Result>(),
    [edit, open] = useState<Transaction>();
  const select = async () => {
    fail("");
    try {
      const picked = await Picker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      title(asset.name + " · " + Math.ceil((asset.size || 0) / 1024) + " KB");
      if ((asset.size || 0) > 8 * 1024 * 1024)
        throw Error("Please select a PDF under 8 MB.");
      set(true);
      percent(0);
      const form = new FormData();
      if (Platform.OS === "web" && asset.file) form.append("file", asset.file);
      else
        form.append("file", {
          name: asset.name,
          uri: asset.uri,
          type: "application/pdf",
        } as unknown as Blob);
      const result = await request<Result>(
        "/statements/process",
        form,
        "POST",
        percent,
      );
      show(result);
    } catch (e) {
      fail(message(e));
    } finally {
      set(false);
    }
  };
  if (loading)
    return (
      <Card>
        <View style={S.center}>
          <Nemo expression="thinking" />
          <Head>
            {progress < 1
              ? "Uploading statement…"
              : "Reading and categorising…"}
          </Head>
          <Muted>{file}</Muted>
        </View>
        <Bar ratio={progress} />
      </Card>
    );
  if (!result)
    return (
      <Card>
        <Head>Import a PDF</Head>
        <Muted>
          Choose a bank export with selectable text. Nemo reads it on the server
          and keeps only the transactions you confirm.
        </Muted>
        <ErrorText text={error} />
        <Button
          icon={FileUp}
          title={error ? "Try another PDF" : "Choose a statement"}
          onPress={select}
        />
      </Card>
    );
  const { rows } = result;
  const months = [...new Set(rows.map((r) => r.date.slice(0, 7)))]
    .sort()
    .reverse();
  const income = total(rows.filter((t) => t.type === "income")),
    out = total(rows.filter((t) => t.type === "expense"));
  const top = [
    ...new Set(rows.filter((t) => t.type === "expense").map((t) => t.category)),
  ]
    .map((c) => ({
      name: names[c],
      sum: total(rows.filter((r) => r.category === c)),
    }))
    .sort((a, b) => b.sum - a.sum)[0];
  const existing = new Set(
    data.transactions.map((t) =>
      JSON.stringify([t.date, t.description, t.amount, t.type]),
    ),
  );
  const fresh = rows.filter(
    (t) =>
      !existing.has(JSON.stringify([t.date, t.description, t.amount, t.type])),
  );
  return (
    <View style={S.group}>
      <Card>
        <Muted>
          {file} · {result.pages} pages
        </Muted>
        <Image
          accessibilityLabel="First page preview"
          source={{ uri: result.preview }}
          resizeMode="contain"
          style={{
            width: "100%",
            height: 205,
            backgroundColor: "#EDF0ED",
            borderRadius: 14,
          }}
        />
        <Head>Review {rows.length} transactions</Head>
        <T color={C.deep}>
          In {fmt(income)} · Out {fmt(out)}
        </T>
        {top && (
          <Muted>
            Largest outflow · {top.name} {fmt(top.sum)}
          </Muted>
        )}
        <Muted>
          Check dates, amounts and direction. Tap any entry to correct it before
          saving.
        </Muted>
        {fresh.length !== rows.length && (
          <Muted>
            {rows.length - fresh.length} matches already saved and will be
            skipped.
          </Muted>
        )}
      </Card>
      {months.map((m) => (
        <Card key={m}>
          <Head>{m}</Head>
          {rows
            .filter((t) => t.date.startsWith(m))
            .map((t) => (
              <Entry key={t.id} row={t} onPress={() => open(t)} />
            ))}
        </Card>
      ))}
      <Button
        kind="light"
        title="Add missing row"
        icon={Plus}
        onPress={() => open({ ...makeRow(), source: "statement" })}
      />
      <Button
        icon={Check}
        title={"Import " + fresh.length + " transactions"}
        disabled={!fresh.length}
        onPress={() => {
          update({ transactions: [...fresh, ...data.transactions] });
          haptic();
          done();
        }}
      />
      <Button
        kind="quiet"
        title="Choose another file"
        onPress={() => show(undefined)}
      />
      {edit && (
        <Editor
          initial={edit}
          close={() => open(undefined)}
          bulk
          remove={
            rows.includes(edit)
              ? () => show({ ...result, rows: rows.filter((t) => t !== edit) })
              : undefined
          }
          save={(row, all) => {
            const next = rows.map((t) =>
              t === edit
                ? row
                : all &&
                    t.description === edit.description &&
                    t.type === row.type
                  ? { ...t, category: row.category }
                  : t,
            );
            if (!rows.includes(edit)) next.push(row);
            show({ ...result, rows: next });
          }}
        />
      )}
    </View>
  );
}
