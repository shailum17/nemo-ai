import { View } from "react-native";
import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Trash2,
} from "lucide-react-native";
import {
  names,
  colors,
  spending,
  frequencies,
  iso,
  newId,
  transactionSchema,
  type Transaction,
  type Category,
} from "@nemo/shared";
import { useApp } from "./store";
import {
  S,
  T,
  C,
  Muted,
  Tap,
  Sheet,
  Button,
  Amount,
  Chip,
  Field,
  ErrorText,
  haptic,
} from "./ui";
export function makeRow(
  date = iso(),
  type: Transaction["type"] = "expense",
): Transaction {
  return {
    id: newId(),
    date,
    type,
    description: "",
    amount: 0,
    category: type === "income" ? "income" : "other",
    frequency: "Once",
    source: "manual",
  };
}
export function Entry({
  row,
  onPress,
}: {
  row: Transaction;
  onPress: () => void;
}) {
  const { fmt } = useApp(),
    inc = row.type === "income",
    Icon = inc ? ArrowDownLeft : ArrowUpRight;
  return (
    <Tap onPress={onPress} style={{ ...S.row, minHeight: 52 }}>
      <View
        style={{ ...S.circle, backgroundColor: colors[row.category] + "22" }}
      >
        <Icon size={21} color={inc ? C.deep : C.ink} />
      </View>
      <View style={S.fill}>
        <T size={14} lines={1} weight="bold">
          {row.description}
        </T>
        <Muted>
          {names[row.category]} · {row.date.slice(5)}
          {row.recurring ? " · Recurring" : ""}
        </Muted>
      </View>
      <T size={14} weight="bold" color={inc ? C.deep : C.ink}>
        {inc ? "+" : "−"}
        {fmt(row.amount)}
      </T>
      <ChevronRight color={C.soft} size={14} />
    </Tap>
  );
}
export function Editor({
  initial,
  close,
  save,
  remove,
  bulk,
}: {
  initial: Transaction;
  close: () => void;
  save: (t: Transaction, all: boolean) => void;
  remove?: () => void;
  bulk?: boolean;
}) {
  const [row, set] = useState(initial),
    [error, fail] = useState(""),
    [all, apply] = useState(false),
    [deleting, ask] = useState(false);
  const patch = (v: Partial<Transaction>) => set({ ...row, ...v });
  const inc = row.type === "income";
  function submit() {
    const result = transactionSchema.safeParse(row);
    if (!result.success) {
      fail(
        "Enter a positive amount, a description and a valid date in YYYY-MM-DD format.",
      );
      return;
    }
    save(result.data, all);
    haptic();
    close();
  }
  return (
    <Sheet
      title={remove ? "Edit transaction" : "New transaction"}
      close={close}
    >
      <View style={S.row}>
        {(["expense", "income"] as const).map((v) => (
          <Chip
            key={v}
            active={v === row.type}
            title={v === "expense" ? "Expense" : "Income"}
            onPress={() =>
              patch({ type: v, category: v === "income" ? "income" : "other" })
            }
          />
        ))}
      </View>
      <Amount
        label="Amount"
        value={row.amount}
        onChange={(amount) => patch({ amount })}
      />
      <Field
        label={inc ? "Income source" : "Description"}
        maxLength={180}
        value={row.description}
        onChangeText={(description) => patch({ description })}
      />
      <Field
        label="Date (YYYY-MM-DD)"
        value={row.date}
        onChangeText={(date) => patch({ date })}
      />
      {inc ? (
        <>
          <Muted>Payment frequency</Muted>
          <View style={S.wrap}>
            {frequencies.map((f) => (
              <Chip
                key={f}
                active={row.frequency === f}
                title={f}
                onPress={() => patch({ frequency: f })}
              />
            ))}
          </View>
        </>
      ) : (
        <>
          <Muted>Category</Muted>
          <View style={S.wrap}>
            {([...spending, "savings"] as Category[]).map((c) => (
              <Chip
                key={c}
                active={row.category === c}
                title={names[c]}
                onPress={() => patch({ category: c })}
              />
            ))}
          </View>
          {bulk && (
            <Chip
              active={all}
              title="Apply category to matching descriptions"
              onPress={() => apply(!all)}
            />
          )}
        </>
      )}
      <ErrorText text={error} />
      <Button title="Save transaction" onPress={submit} />
      {remove && (
        <Button
          kind="danger"
          icon={Trash2}
          title={deleting ? "Confirm removal" : "Remove transaction"}
          onPress={() => {
            if (!deleting) ask(true);
            else {
              remove();
              close();
            }
          }}
        />
      )}
    </Sheet>
  );
}
export function TransactionEditor({
  initial,
  close,
}: {
  initial: Transaction;
  close: () => void;
}) {
  const { data, update } = useApp();
  return (
    <Editor
      initial={initial}
      close={close}
      remove={
        data.transactions.some((t) => t.id === initial.id)
          ? () =>
              update({
                transactions: data.transactions.filter(
                  (t) => t.id !== initial.id,
                ),
              })
          : undefined
      }
      save={(row) =>
        update({
          transactions: [
            row,
            ...data.transactions.filter((t) => t.id !== row.id),
          ],
        })
      }
    />
  );
}
