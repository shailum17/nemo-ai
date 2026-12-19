import { View } from "react-native";
import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Plus, FileUp, X } from "lucide-react-native";
import {
  spending,
  names,
  monthNow,
  prettyMonth,
  minor,
  iso,
  total,
  categories,
  type Category,
  type Transaction,
} from "@nemo/shared";
import { useApp } from "../src/store";
import { Tabs, Guard } from "../src/Navigation";
import {
  C,
  T,
  Page,
  Period,
  Button,
  Title,
  Field,
  Sheet,
  ErrorText,
  Tap,
  S,
  Round,
  Chip,
  Card,
  Empty,
  Muted,
  Head,
} from "../src/ui";
import { makeRow, Entry, TransactionEditor } from "../src/Transactions";
import { Statement } from "../src/Statement";
function OpeningBalance({ month }: { month: string }) {
  const { data, update, fmt } = useApp();
  const current = data.openingBalances?.[month];
  const [value, edit] = useState<string>();
  const raw = value?.trim() ?? "";
  const valid =
    /^-?\d{1,11}(?:\.\d{1,2})?$/.test(raw) && Math.abs(minor(raw)) <= 1e12;
  const close = () => edit(undefined);
  const save = (amount?: number) => {
    const openingBalances = { ...data.openingBalances };
    if (amount === undefined) delete openingBalances[month];
    else openingBalances[month] = amount;
    update({ openingBalances });
    close();
  };
  return (
    <>
      <Tap
        style={S.between}
        onPress={() =>
          edit(current === undefined ? "" : (current / 100).toFixed(2))
        }
      >
        <T weight="bold">Opening balance</T>
        <T color={C.deep} weight="bold">
          {current === undefined ? "Set amount" : fmt(current) + " · Edit"}
        </T>
      </Tap>
      {value !== undefined && (
        <Sheet title="Opening balance" close={close}>
          <Muted>
            Enter the balance before the first transaction of{" "}
            {prettyMonth(month)}. Use the combined starting amount if you track
            multiple accounts. This changes the balance without adding income.
          </Muted>
          <Field
            label={"Starting amount (" + data.profile.currency + ")"}
            placeholder="0.00"
            keyboardType="numbers-and-punctuation"
            value={value}
            onChangeText={(v) => edit(v.replace(/,/g, ""))}
          />
          <ErrorText
            text={
              raw && !valid
                ? "Enter an amount with up to two decimal places."
                : ""
            }
          />
          <Button
            title="Save opening balance"
            disabled={!valid}
            onPress={() => save(minor(raw))}
          />
          {current !== undefined && (
            <Button
              title="Clear opening balance"
              kind="quiet"
              onPress={() => save()}
            />
          )}
        </Sheet>
      )}
    </>
  );
}
export default function Money() {
  return (
    <Guard>
      <Ledger />
    </Guard>
  );
}
function Ledger() {
  const params = useLocalSearchParams<{ category?: Category; type?: string }>();
  const { month, select, data, fmt } = useApp();
  const [inc, toggle] = useState(params.type === "income"),
    [category, pick] = useState<Category | undefined>(
      params.category && categories.includes(params.category)
        ? params.category
        : undefined,
    );
  const [search, query] = useState(""),
    [period, change] = useState("Month"),
    [from, start] = useState(month + "-01"),
    [to, end] = useState(iso()),
    [edit, open] = useState<Transaction>(),
    [upload, show] = useState(false);
  const week = new Date();
  week.setDate(week.getDate() - 6);
  const rows = data.transactions
    .filter(
      (t) =>
        (inc ? t.type === "income" : t.type === "expense") &&
        (!category || t.category === category) &&
        t.description.toLowerCase().includes(search.trim().toLowerCase()) &&
        (period === "Month"
          ? t.date.startsWith(month)
          : period === "Week"
            ? t.date >= iso(week) && t.date <= iso()
            : period === "All" || (t.date >= from && t.date <= to)),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  if (upload)
    return (
      <Page>
        <View style={S.between}>
          <Title>Bank statement</Title>
          <Round label="Close" icon={X} onPress={() => show(false)} />
        </View>
        <Statement
          done={() => {
            show(false);
            change("All");
            query("");
            pick(undefined);
          }}
        />
      </Page>
    );
  return (
    <Page footer={<Tabs />}>
      <View style={S.between}>
        <Title>Money</Title>
        <View style={S.row}>
          <Round label="Import PDF" icon={FileUp} onPress={() => show(true)} />
          <Round
            label="New transaction"
            bg={C.mint}
            icon={Plus}
            onPress={() =>
              open(
                makeRow(
                  period === "Month" && month !== monthNow()
                    ? month + "-01"
                    : iso(),
                  inc ? "income" : "expense",
                ),
              )
            }
          />
        </View>
      </View>
      <View
        style={[
          S.row,
          { backgroundColor: C.pale, padding: 5, borderRadius: 22 },
        ]}
      >
        {["Expenses", "Income"].map((title, i) => (
          <Button
            key={title}
            title={title}
            style={{ flex: 1, minHeight: 44 }}
            kind={inc === !!i ? "primary" : "quiet"}
            onPress={() => {
              toggle(!!i);
              pick(undefined);
            }}
          />
        ))}
      </View>
      <View style={S.wrap}>
        {["Month", "Week", "Custom", "All"].map((v) => (
          <Chip
            key={v}
            title={v}
            active={v === period}
            onPress={() => change(v)}
          />
        ))}
      </View>
      {period === "Month" && (
        <>
          <Period month={month} set={select} />
          <OpeningBalance key={month} month={month} />
        </>
      )}
      {period === "Custom" && (
        <View style={S.row}>
          <View style={S.fill}>
            <Field
              label="From (YYYY-MM-DD)"
              value={from}
              onChangeText={start}
            />
          </View>
          <View style={S.fill}>
            <Field label="To (YYYY-MM-DD)" value={to} onChangeText={end} />
          </View>
        </View>
      )}
      <Field
        placeholder="Search descriptions"
        value={search}
        onChangeText={query}
      />
      {!inc && (
        <View style={S.wrap}>
          <Chip
            title="All categories"
            active={!category}
            onPress={() => pick(undefined)}
          />
          {([...spending, "savings"] as Category[])
            .filter(
              (c) =>
                c === category ||
                data.transactions.some((t) => t.category === c),
            )
            .map((c) => (
              <Chip
                key={c}
                title={names[c]}
                active={category === c}
                onPress={() => pick(c)}
              />
            ))}
        </View>
      )}
      <Card>
        <View style={S.between}>
          <Muted>{rows.length} actual entries</Muted>
          <Head>{fmt(total(rows))}</Head>
        </View>
        {!inc && rows.some((t) => t.category === "savings") && (
          <Muted>
            Includes transfers to savings, which are excluded from spending on
            Home.
          </Muted>
        )}
        {rows.length ? (
          rows.map((t) => <Entry key={t.id} row={t} onPress={() => open(t)} />)
        ) : (
          <Empty text="No matching transactions. Tap + to record one or try a different filter." />
        )}
      </Card>
      <Button
        kind="light"
        icon={FileUp}
        title="Import a PDF statement"
        onPress={() => show(true)}
      />
      <T color={C.soft} size={12}>
        Frequency describes your pay schedule. Add each payment when it arrives
        to keep actuals accurate.
      </T>
      {edit && (
        <TransactionEditor initial={edit} close={() => open(undefined)} />
      )}
    </Page>
  );
}
