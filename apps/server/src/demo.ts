import {
  emptyData,
  monthNow,
  shift,
  iso,
  newId,
  type Category,
} from "../../../packages/shared/src/index.js";
export function demoData() {
  const d = emptyData("Aanya");
  Object.assign(d.profile, {
    age: "25–34",
    employment: "Employed",
    occupation: "Product designer",
    savings: 14500000,
    income: [
      { name: "Salary", amount: 8400000, frequency: "Monthly" },
      { name: "Design work", amount: 800000, frequency: "Monthly" },
    ],
    expenses: {
      housing: 2500000,
      groceries: 800000,
      shopping: 600000,
      subscriptions: 150000,
      transport: 500000,
    },
    goals: ["Build savings"],
    challenges: ["Keeping to a budget"],
  });
  d.complete = true;
  d.prefs.asked = true;
  for (let i = 0; i < 3; i++) {
    const month = shift(monthNow(), -i);
    const add = (
      day: number,
      description: string,
      category: Category,
      amt: number,
    ) =>
      d.transactions.unshift({
        date:
          month +
          "-" +
          String(i ? day : Math.min(day, Number(iso().slice(-2)))).padStart(
            2,
            "0",
          ),
        id: newId(),
        description,
        category,
        type: category === "income" ? "income" : "expense",
        amount: amt * 100,
        source: "manual",
        frequency: category === "income" ? "Monthly" : "Once",
      });
    add(1, "Studio North • Salary", "income", 84000);
    add(2, "Apartment rent", "housing", 25000);
    add(3, "Netflix", "subscriptions", 649);
    add(4, "BigBasket", "groceries", 3460 + i * 300);
    add(5, "Electricity", "utilities", 2150);
    add(6, "Metro pass", "transport", 1600);
    add(7, "Spotify", "subscriptions", 119);
    add(8, "Freelance design", "income", 8000 - i * 1500);
    add(10, "Myntra", "shopping", 3850 + i * 100);
    add(11, "BookMyShow", "entertainment", 850);
    add(12, "Zomato", "groceries", 680);
    add(14, "Uniqlo", "shopping", 1400);
    add(15, "Uber", "transport", 420);
    add(16, "Fresh Market", "groceries", 2180);
    d.budgets.push(
      { id: newId(), month, category: "all", limit: 6000000 },
      { id: newId(), month, category: "groceries", limit: 850000 },
      { id: newId(), month, category: "shopping", limit: 600000 },
    );
  }
  d.goals = [
    {
      id: newId(),
      name: "Trip to Japan",
      saved: 7200000,
      target: 10000000,
      date: shift(monthNow(), 6) + "-01",
    },
    {
      id: newId(),
      name: "Emergency fund",
      saved: 5000000,
      target: 20000000,
      date: "",
    },
  ];
  return d;
}
