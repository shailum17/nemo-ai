import { Platform, View, useWindowDimensions } from "react-native";
import { useState } from "react";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import {
  Bell,
  Plus,
  ChevronRight,
  X,
  Sparkles,
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
} from "lucide-react-native";
import Svg, { Circle } from "react-native-svg";
import {
  names,
  colors,
  iso,
  monthNow,
  type Transaction,
  type Category,
} from "@nemo/shared";
import { useApp } from "./store";
import {
  C,
  Bar,
  Button,
  Card,
  Chip,
  Empty,
  Head,
  Muted,
  Page,
  Period,
  Round,
  S,
  T,
  Tap,
  Title,
} from "./ui";
import { Entry, makeRow, TransactionEditor } from "./Transactions";
import Nemo from "./nemo/Nemo";
import { Tabs } from "./Navigation";
function Link({ title, to }: { title: string; to: string }) {
  return (
    <Tap style={S.between} onPress={() => router.push(to)}>
      <Head>{title}</Head>
      <ChevronRight size={19} color={C.deep} />
    </Tap>
  );
}
function Chart() {
  const { s, fmt } = useApp();
  let offset = 0;
  const [selected, select] = useState<Category>();
  const item = s.breakdown.find((i) => i.category === selected);
  const pick = (c: Category) => {
    select(c);
    if (!s.actual.some((t) => t.category === c)) return;
    router.push({ pathname: "/money", params: { category: c } });
  };
  return (
    <Card>
      <View style={S.between}>
        <Head>Spending mix</Head>
        <Muted>{s.flags.expenses}</Muted>
      </View>
      <View style={S.row}>
        <View
          style={{
            width: 122,
            height: 122,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg width={122} height={122} viewBox="0 0 120 120">
            {s.breakdown.map(({ category, amount }) => {
              const share = amount / s.expenses;
              const length = share * 2 * Math.PI * 47;
              const segment = {
                cx: 60,
                cy: 60,
                r: 47,
                stroke: colors[category],
                fill: "none",
                strokeWidth: selected === category ? 21 : 16,
                strokeDasharray: `${Math.max(0.5, length - 2)} 300`,
                strokeDashoffset: -offset,
                transform: "rotate(-90 60 60)",
              };
              offset += length;
              const activate = () => pick(category);
              // react-native-svg forwards native responder props to the DOM for onPress.
              return Platform.OS === "web" ? (
                <circle
                  key={category}
                  {...segment}
                  role="button"
                  aria-label={`${names[category]}, ${Math.round(share * 100)}%`}
                  tabIndex={0}
                  style={{ cursor: "pointer" }}
                  onClick={activate}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      if (!event.repeat) activate();
                    }
                  }}
                />
              ) : (
                <Circle key={category} {...segment} onPress={activate} />
              );
            })}
          </Svg>
          <View style={{ position: "absolute", pointerEvents: "none" }}>
            <T size={16} weight="heavy">
              {item
                ? Math.round((item.amount / s.expenses) * 100) + "%"
                : s.breakdown.length}
            </T>
          </View>
        </View>
        <View style={[S.fill, S.group]}>
          {s.breakdown.slice(0, 4).map((v) => (
            <Tap
              key={v.category}
              style={{ ...S.row, gap: 6 }}
              onPress={() => pick(v.category)}
            >
              <View
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 5,
                  backgroundColor: colors[v.category],
                }}
              />
              <View style={S.fill}>
                <T size={12} lines={1}>
                  {names[v.category]}
                </T>
              </View>
              <T size={12} weight="bold">
                {Math.round((100 * v.amount) / s.expenses)}%
              </T>
            </Tap>
          ))}
        </View>
      </View>
      {item && (
        <Muted>
          {names[item.category]} · {fmt(item.amount)}
        </Muted>
      )}
    </Card>
  );
}
export default function Dashboard() {
  const { s, data, fmt, month, select, load, refreshing, update } = useApp();
  const { width } = useWindowDimensions();
  const wide = Platform.OS === "web" && width >= 900;
  const column = { gap: 18, flex: wide ? 1 : undefined };
  const [edit, open] = useState<Transaction>(),
    [tap, greet] = useState(false);
  const over = s.budgets.some((b) => b.remaining < 0) || s.left < 0;
  const balance = s.flags.balance === "Partial";
  const current = month === monthNow();
  const name = data.profile.name.split(" ")[0];
  return (
    <Page footer={<Tabs />} refreshing={refreshing} onRefresh={() => load()}>
      <View style={S.between}>
        <View style={S.fill}>
          <Muted>
            {tap ? "I’m here if you need me." : "Your money overview"}
          </Muted>
          <Title>Hi, {name}</Title>
        </View>
        {wide && (
          <View style={{ width: 300 }}>
            <Period month={month} set={select} />
          </View>
        )}
        <Round
          icon={Bell}
          label="Reminders"
          onPress={() => router.push("/reminders")}
        />
      </View>
      {!wide && <Period month={month} set={select} />}
      <View style={{ flexDirection: wide ? "row" : "column", gap: 18 }}>
        <View style={column}>
          <LinearGradient
            colors={["#155F54", "#0C423B"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={S.hero}
          >
            <View
              style={{
                position: "absolute",
                width: 250,
                height: 250,
                top: -80,
                right: -82,
                borderRadius: 150,
                backgroundColor: "#80FDD014",
              }}
            />
            <View style={S.between}>
              <View style={S.fill}>
                <T color="#C8F2E4" size={13}>
                  {s.needsOpening
                    ? s.flags.balance === "Estimated"
                      ? "Estimated change"
                      : "Monthly change"
                    : s.opening !== undefined || balance
                      ? "Recorded balance"
                      : "Left to spend"}
                </T>
                <T weight="heavy" size={31} color="white">
                  {s.inc.length ||
                  s.out.length ||
                  s.opening !== undefined ||
                  s.transfers
                    ? fmt(s.left)
                    : "—"}
                </T>
                <T size={12} color={C.mint}>
                  {s.needsOpening ? "Opening balance missing" : s.flags.balance}{" "}
                  · {current ? "This month" : month}
                </T>
              </View>
              <View style={{ marginRight: -15, marginVertical: -12 }}>
                <Nemo
                  size={114}
                  expression={over ? "concerned" : "happy"}
                  onPress={() => greet(!tap)}
                />
              </View>
            </View>
            <View style={{ height: 1, backgroundColor: "#FFFFFF27" }} />
            <View style={S.between}>
              <View style={S.fill}>
                <T size={14} color="white" weight="bold">
                  {s.needsOpening
                    ? "Set opening balance in Money"
                    : balance
                      ? "Add missing figures"
                      : s.days
                        ? fmt(s.daily) + " / day"
                        : "Month complete"}
                </T>
                <T size={12} color="#BBDFD4">
                  {s.needsOpening
                    ? "Select Month to add the starting amount"
                    : balance
                      ? "Income or expenses missing"
                      : s.days
                        ? "Estimate for " + s.days + " days left"
                        : "Based on recorded activity"}
                </T>
              </View>
              <Round
                icon={Plus}
                label="Add transaction"
                bg={C.mint}
                onPress={() => open(makeRow(current ? iso() : month + "-01"))}
              />
            </View>
          </LinearGradient>
          <View style={{ ...S.row, gap: 7 }}>
            {[
              {
                name: "Income",
                value: s.income,
                flag: s.flags.income,
                Icon: ArrowDownLeft,
              },
              {
                name: "Expenses",
                value: s.expenses,
                flag: s.flags.expenses,
                Icon: ArrowUpRight,
              },
              {
                name: "Savings",
                value: s.savings,
                flag: "Calculated",
                Icon: PiggyBank,
              },
            ].map(({ name, value, flag, Icon }) => (
              <Tap
                key={name}
                onPress={() =>
                  router.push(
                    name === "Savings"
                      ? "/plan"
                      : name === "Income"
                        ? "/money?type=income"
                        : "/money",
                  )
                }
                style={{
                  flex: 1,
                  backgroundColor: C.white,
                  borderRadius: 18,
                  paddingHorizontal: 10,
                  paddingVertical: 14,
                  gap: 5,
                }}
              >
                <Icon size={18} color={C.deep} />
                <T size={12} color={C.soft}>
                  {name}
                </T>
                <T size={14} weight="heavy">
                  {flag === "Missing" ? "—" : fmt(value)}
                </T>
                <T size={11} color={C.soft}>
                  {flag}
                </T>
              </Tap>
            ))}
          </View>
          {!data.prefs.asked && (
            <Card style={{ backgroundColor: "#FFF2D6" }}>
              <Head>Want a gentle reminder?</Head>
              <Muted>
                Choose when to check budgets, review savings and see monthly
                summaries.
              </Muted>
              <View style={S.row}>
                <Chip
                  title="Choose reminders"
                  active
                  onPress={() => router.push("/reminders")}
                />
                <Chip
                  title="Not now"
                  onPress={() =>
                    update({ prefs: { ...data.prefs, asked: true } })
                  }
                />
              </View>
            </Card>
          )}
          {s.insights
            .filter((v) => !data.dismissed.includes(month + v))
            .slice(0, 2)
            .map((v) => (
              <Card key={v} style={{ backgroundColor: C.pale, gap: 8 }}>
                <View style={S.between}>
                  <View style={S.row}>
                    <Sparkles color={C.deep} size={17} />
                    <T weight="bold" color={C.deep}>
                      Nemo noticed
                    </T>
                  </View>
                  <Tap
                    label="Dismiss"
                    onPress={() =>
                      update({ dismissed: [...data.dismissed, month + v] })
                    }
                  >
                    <X color={C.soft} size={18} />
                  </Tap>
                </View>
                <T>{v}</T>
              </Card>
            ))}
          <View style={S.wrap}>
            {["What’s left?", "Top spending", "Review my budget"].map(
              (q, i) => (
                <Chip
                  key={q}
                  title={q}
                  onPress={() =>
                    router.push({
                      pathname: "/chat",
                      params: {
                        ask: i === 1 ? "Where am I spending most?" : q,
                      },
                    })
                  }
                />
              ),
            )}
          </View>
          {wide && <SavingsGoals />}
        </View>
        <View style={column}>
          {s.expenses > 0 ? (
            <Chart />
          ) : (
            <Empty text="No spending yet. Tap + to add a transaction." />
          )}
          <Card>
            <Link title="Monthly budget" to="/plan" />
            {s.overall ? (
              <>
                <View style={S.between}>
                  <T weight="bold">{fmt(s.overall.used)} spent</T>
                  <Muted>of {fmt(s.overall.limit)}</Muted>
                </View>
                <Bar ratio={s.overall.ratio} />
                <Muted>
                  {fmt(Math.abs(s.overall.remaining))}{" "}
                  {s.overall.remaining < 0 ? "over" : "remaining"} · Actual
                </Muted>
              </>
            ) : (
              <Muted>Set a limit for this month in Plan.</Muted>
            )}
          </Card>
          <Card>
            <Link title="Recent activity" to="/money" />
            {s.actual.length ? (
              s.actual
                .slice(0, 4)
                .map((t) => (
                  <Entry key={t.id} row={t} onPress={() => open(t)} />
                ))
            ) : (
              <Muted>Log a payment or import a statement in Money.</Muted>
            )}
          </Card>
          {!wide && <SavingsGoals />}
        </View>
      </View>
      <Muted>
        With an opening balance, only recorded activity changes your balance.
        Otherwise, actuals replace estimates separately for income and spending.
        Savings include your starting amount and recorded transfers. Daily
        estimates divide the smaller of your balance and remaining budget across
        the days left.
      </Muted>
      {edit && (
        <TransactionEditor initial={edit} close={() => open(undefined)} />
      )}
    </Page>
  );
}
function SavingsGoals() {
  const { s } = useApp();
  return (
    <Card>
      <Link title="Savings goals" to="/plan" />
      {s.goals.length ? (
        s.goals.slice(0, 3).map((g) => (
          <View key={g.id} style={S.group}>
            <View style={S.between}>
              <T>{g.name}</T>
              <Muted>{Math.round(g.ratio * 100)}%</Muted>
            </View>
            <Bar ratio={Math.min(1, g.ratio)} color="#42BEA0" />
          </View>
        ))
      ) : (
        <Button
          title="Start a goal"
          kind="light"
          onPress={() => router.push("/plan")}
        />
      )}
    </Card>
  );
}
