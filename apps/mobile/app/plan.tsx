import { View } from "react-native";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react-native";
import {
  spending,
  names,
  colors,
  newId,
  goalSchema,
  budgetSchema,
  type Budget,
  type Goal,
} from "@nemo/shared";
import { useApp } from "../src/store";
import { Tabs, Guard } from "../src/Navigation";
import {
  C,
  T,
  Page,
  Period,
  Button,
  Bar,
  Title,
  Field,
  S,
  Round,
  Chip,
  Card,
  Muted,
  Head,
  Sheet,
  Amount,
  ErrorText,
  haptic,
  Tap,
} from "../src/ui";
import Nemo from "../src/nemo/Nemo";
export default function Plan() {
  return (
    <Guard>
      <Planner />
    </Guard>
  );
}
function Planner() {
  const { s, month, select, fmt, data, update } = useApp();
  const [budget, edit] = useState<Budget>(),
    [goal, set] = useState<Goal>(),
    [error, fail] = useState(""),
    [deposit, add] = useState<number>(),
    [celebrate, cheer] = useState(""),
    [deleting, ask] = useState(false);
  const existing = budget
    ? data.budgets.some((b) => b.id === budget.id)
    : data.goals.some((g) => g.id === goal?.id);
  const close = () => {
    edit(undefined);
    set(undefined);
    add(undefined);
    fail("");
    ask(false);
  };
  function save() {
    if (budget) {
      if (!budgetSchema.safeParse(budget).success) {
        fail("Enter a positive budget.");
        return;
      }
      if (
        s.budgets.some(
          (b) => b.category === budget.category && b.id !== budget.id,
        )
      ) {
        fail("There’s already a budget here. Edit it instead.");
        return;
      }
      update({
        budgets: [...data.budgets.filter((b) => b.id !== budget.id), budget],
      });
    }
    if (goal) {
      const next = { ...goal, saved: goal.saved + (deposit ?? 0) };
      if (!goalSchema.safeParse(next).success || deposit === 0) {
        fail("Check the name, amounts and target date.");
        return;
      }
      const prior = data.goals.find((g) => g.id === goal.id);
      const milestone = [100, 75, 50, 25].find(
        (n) =>
          (next.saved / next.target) * 100 >= n &&
          (!prior || (prior.saved / prior.target) * 100 < n),
      );
      if (milestone)
        cheer(
          milestone === 100
            ? "You reached your goal!"
            : milestone + "% of the way there!",
        );
      update({ goals: [...data.goals.filter((g) => g.id !== goal.id), next] });
    }
    haptic();
    close();
  }
  const remove = () => {
    if (!deleting) {
      ask(true);
      return;
    }
    if (budget)
      update({ budgets: data.budgets.filter((b) => b.id !== budget.id) });
    if (goal) update({ goals: data.goals.filter((g) => g.id !== goal.id) });
    close();
  };
  return (
    <Page footer={<Tabs />}>
      <Title>Your plan</Title>
      <Period month={month} set={select} />
      <View style={S.between}>
        <Head>Monthly budgets</Head>
        <Round
          label="Add budget"
          icon={Plus}
          bg={C.mint}
          onPress={() =>
            edit({
              id: newId(),
              month,
              category: s.overall ? "groceries" : "all",
              limit: 0,
            })
          }
        />
      </View>
      {!s.budgets.length && (
        <Card>
          <Muted>
            Choose a spending limit to track how much room you have left.
          </Muted>
          <Button
            title="Set monthly budget"
            onPress={() =>
              edit({ id: newId(), month, category: "all", limit: 0 })
            }
          />
        </Card>
      )}
      {s.budgets
        .slice()
        .sort(
          (a, b) => Number(b.category === "all") - Number(a.category === "all"),
        )
        .map((b) => (
          <Card key={b.id}>
            <View style={S.between}>
              <Head>
                {b.category === "all" ? "Overall" : names[b.category]}
              </Head>
              <Round
                icon={Pencil}
                label="Edit budget"
                onPress={() => edit(b)}
              />
            </View>
            <View style={S.between}>
              <T weight="bold">{fmt(b.used)} spent</T>
              <Muted>{fmt(b.limit)} limit</Muted>
            </View>
            <Bar
              ratio={b.ratio}
              color={b.category === "all" ? C.deep : colors[b.category]}
            />
            <T color={b.remaining < 0 ? C.red : C.deep} size={13} weight="bold">
              {fmt(Math.abs(b.remaining))}{" "}
              {b.remaining < 0 ? "over budget" : "left"} · Actual
            </T>
          </Card>
        ))}
      <View style={S.between}>
        <Head>Savings goals</Head>
        <Round
          label="New goal"
          icon={Plus}
          bg={C.mint}
          onPress={() =>
            set({ id: newId(), name: "", target: 0, saved: 0, date: "" })
          }
        />
      </View>
      <Muted>
        Goals track money you’ve set aside across months. Updating progress
        doesn’t move money or change your balance.
      </Muted>
      {!data.goals.length && (
        <Button
          title="Create your first goal"
          kind="light"
          onPress={() =>
            set({ id: newId(), name: "", target: 0, saved: 0, date: "" })
          }
        />
      )}
      {s.goals.map((g) => (
        <Card key={g.id}>
          <View style={S.between}>
            <View style={S.fill}>
              <Head>{g.name}</Head>
              {!!g.date && <Muted>By {g.date}</Muted>}
            </View>
            <Round label="Edit goal" icon={Pencil} onPress={() => set(g)} />
          </View>
          <Bar ratio={Math.min(1, g.ratio)} color="#28AE92" />
          <View style={S.between}>
            <Muted>
              {fmt(g.saved)} of {fmt(g.target)}
            </Muted>
            <T weight="bold">{Math.round(g.ratio * 100)}%</T>
          </View>
          {g.ratio >= 1 ? (
            <T color={C.deep}>Goal reached!</T>
          ) : (
            <Tap
              onPress={() => {
                add(0);
                set(g);
              }}
            >
              <T weight="bold" color={C.deep}>
                + Add money
              </T>
            </Tap>
          )}
        </Card>
      ))}
      {(budget || goal) && (
        <Sheet
          title={
            budget
              ? "Monthly budget"
              : deposit === undefined
                ? "Savings goal"
                : "Add money"
          }
          close={close}
        >
          {budget && (
            <>
              <View style={S.wrap}>
                {(["all", ...spending] as const).map((c) => (
                  <Chip
                    key={c}
                    title={c === "all" ? "Overall" : names[c]}
                    active={budget.category === c}
                    onPress={() => edit({ ...budget, category: c })}
                  />
                ))}
              </View>
              <Amount
                label="Spending limit"
                value={budget.limit}
                onChange={(limit) => edit({ ...budget, limit })}
              />
            </>
          )}
          {goal &&
            (deposit !== undefined ? (
              <>
                <Head>{goal.name}</Head>
                <Amount
                  label="Amount set aside"
                  value={deposit}
                  onChange={add}
                />
              </>
            ) : (
              <>
                <Field
                  label="Goal name"
                  maxLength={100}
                  placeholder="Emergency fund"
                  value={goal.name}
                  onChangeText={(name) => set({ ...goal, name })}
                />
                <Amount
                  label="Target"
                  value={goal.target}
                  onChange={(target) => set({ ...goal, target })}
                />
                <Amount
                  label="Already saved"
                  value={goal.saved}
                  onChange={(saved) => set({ ...goal, saved })}
                />
                <Field
                  label="Target date (optional)"
                  value={goal.date}
                  placeholder="YYYY-MM-DD"
                  onChangeText={(date) => set({ ...goal, date })}
                />
              </>
            ))}
          <ErrorText text={error} />
          <Button title="Save" onPress={save} />
          {existing && deposit === undefined && (
            <Button
              icon={Trash2}
              kind="danger"
              title={deleting ? "Confirm removal" : "Remove"}
              onPress={remove}
            />
          )}
        </Sheet>
      )}
      {!!celebrate && (
        <Sheet close={() => cheer("")} title="A little win">
          <View style={S.center}>
            <Nemo size={200} expression="celebrating" />
            <Head>{celebrate}</Head>
          </View>
          <Button title="Done" onPress={() => cheer("")} />
        </Sheet>
      )}
    </Page>
  );
}
