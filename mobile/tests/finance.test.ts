import { periodReport } from "../src/data/period";
import {
  summarize,
  installmentPlan,
  bookingDay,
  type Book,
  type Entry,
} from "../../shared/finance";
import { demoBook } from "../src/data/demo";
import { creditReport, monthlyInsights, annualInsights } from "../../shared/finance";

it("projects printed installments once, including late and partial payments", () => {
  const credit = { type: "card", last4: "0021", limit: 15000000, closing: 10, due: 25 } as const;
  const book: Book = {
    ...initial,
    events: [
      initial.events[0],
      { ...loan, kind: "purchase", category: "other", credit },
      pay("p1", "2027-02-12", 400000),
      pay("p2", "2027-02-28", 600000),
    ],
  };
  const view = (day: string) => creditReport(book, day, "IDR").items[0];
  expect(view("2027-01-31")).toMatchObject({ statement: 0, unbilled: 12000000 });
  expect(view("2027-02-26")).toMatchObject({
    statement: 600000,
    overdue: 600000,
    unbilled: 11000000,
  });
  expect(view("2027-02-26")).toEqual(view("2027-02-26"));
  expect(summarize(book, "2027-02-28", "IDR")).toMatchObject({
    cash: 19000000,
    debt: 11000000,
    netWorth: 8000000,
    monthlyExpense: 1000000,
    actualSpending: 0,
    cashOut: 1000000,
    reserve: 0,
    nextBill: { date: "2027-03-25", amount: 1000000 },
  });
  expect(creditReport(book, "2027-02-28", "IDR").months[1].amount).toBe(1000000);
});

const loan: Entry = {
  id: "phone",
  date: "2027-01-28",
  currency: "IDR",
  kind: "purchase",
  amount: 12_000_000,
  category: "electronics",
  plan: { first: "2027-02-01", count: 12 },
};
it("rolls the statement to month end and keeps multiple purchases inside one card limit", () => {
  const credit = { type: "card", last4: "0931", limit: 1000000, closing: 31, due: 5 } as const;
  const buy = {
    kind: "purchase",
    id: "a",
    category: "other",
    amount: 400000,
    currency: "IDR",
    date: "2028-02-21",
    credit,
  } as const;
  const book: Book = {
    ...initial,
    events: [initial.events[0], buy, { ...buy, id: "b", amount: 600000 }],
  };
  expect(creditReport(book, "2028-02-28", "IDR").cards.get("0931")).toMatchObject({
    balance: 1000000,
    statement: 0,
    unbilled: 1000000,
  });
  expect(creditReport(book, "2028-02-29", "IDR").cards.get("0931")).toMatchObject({
    statement: 1000000,
    unbilled: 0,
  });
  expect(summarize(book, "2028-02-29", "IDR")).toMatchObject({
    nextBill: { date: "2028-03-05", amount: 1000000 },
    reserve: 1000000,
  });
  for (const bad of [
    { ...buy, id: "c" },
    { ...buy, id: "c", credit: { ...credit, last4: "1234567890123456" } },
  ])
    expect(() =>
      summarize({ ...book, events: [...book.events, bad] }, "2028-03-10", "IDR"),
    ).toThrow();
});
it.each(["mortgage", "payLater", "vehicle", "otherLoan"] as const)(
  "projects %s principal and separates fees from interest",
  (type) => {
    const purchase = {
      ...loan,
      kind: "purchase",
      amount: 1000000,
      category: "other",
      plan: { first: "2027-01-31", count: 3 },
      credit: { type },
    } as const;
    const payment = {
      ...pay("p", "2027-02-01", 333333),
      kind: "payment",
      account: "bank",
      reference: "phone",
      fee: 500,
      interest: 1000,
    } as const;
    const book = { ...initial, events: [initial.events[0], purchase, payment] };
    const report = creditReport(book, "2027-02-28", "IDR");
    expect(report.items[0].rows.map((r) => [r.due, r.left])).toEqual([
      ["2027-01-31", 0],
      ["2027-02-28", 333333],
      ["2027-03-31", 333334],
    ]);
    expect(summarize(book, "2027-02-28", "IDR")).toMatchObject({
      monthlyExpense: 334833,
      cashOut: 334833,
      debt: 666667,
      actualSpending: 0,
    });
    expect(report.cards.size).toBe(0);
  },
);

const initial: Book = {
  accounts: [{ id: "bank", name: "Bank", currency: "IDR" }],
  events: [
    {
      id: "opening",
      date: "2027-01-01",
      currency: "IDR",
      kind: "opening",
      account: "bank",
      amount: 20_000_000,
    },
    loan,
  ],
  budgets: [],
};
function pay(id: string, date: string, amount: number): Entry {
  return {
    id,
    date,
    currency: "IDR",
    kind: "payment",
    account: "bank",
    reference: "phone",
    amount,
  };
}

it("uses only recorded due dates and reduces a dated bill on partial payment", () => {
  const debt: Entry = {
    kind: "debt",
    amount: 50_000,
    date: "2027-01-01",
    dueDate: "2027-02-05",
    currency: "IDR",
    id: "dated",
  };
  const payment: Entry = {
    kind: "payment",
    amount: 20_000,
    reference: "dated",
    account: "bank",
    date: "2027-01-10",
    currency: "IDR",
    id: "paid",
  };
  const book = { ...initial, events: [...initial.events, debt, payment] };
  expect(summarize(initial, "2027-01-31", "IDR").nextBill).toBeNull();
  expect(summarize(book, "2027-01-31", "IDR").nextBill).toEqual({
    date: "2027-02-05",
    amount: 30_000,
  });
  const settled = { ...book, events: [...book.events, { ...payment, id: "rest", amount: 30_000 }] };
  expect(summarize(settled, "2027-01-31", "IDR").nextBill).toBeNull();
});

it("separates consumption, monthly expense and settlement, releasing only the paid reserve", () => {
  const book = {
    ...initial,
    events: [...initial.events, pay("a", "2027-02-05", 400_000), pay("b", "2027-02-08", 600_000)],
  };
  expect(summarize(book, "2027-01-31", "IDR")).toMatchObject({
    cash: 20_000_000,
    debt: 12_000_000,
    netWorth: 8_000_000,
    actualSpending: 12_000_000,
    monthlyExpense: 0,
    cashOut: 0,
    reserve: 0,
  });
  expect(summarize(book, "2027-02-05", "IDR")).toMatchObject({
    cash: 19_600_000,
    debt: 11_600_000,
    reserve: 600_000,
    netWorth: 8_000_000,
    actualSpending: 0,
    monthlyExpense: 1_000_000,
    cashOut: 400_000,
  });
  expect(summarize(book, "2027-02-28", "IDR")).toMatchObject({
    cash: 19_000_000,
    debt: 11_000_000,
    reserve: 0,
    netWorth: 8_000_000,
    actualSpending: 0,
    monthlyExpense: 1_000_000,
    cashOut: 1_000_000,
  });
  expect(summarize(book, "2027-03-01", "IDR")).toMatchObject({
    cash: 19_000_000,
    debt: 11_000_000,
    reserve: 1_000_000,
    actualSpending: 0,
    monthlyExpense: 1_000_000,
    cashOut: 0,
  });
});

it("derives hybrid allocations and demo C from account balances", () => {
  const summary = summarize(demoBook, "2027-01-31", "IDR");
  expect(summary).toMatchObject({
    cash: 28_000_000,
    protected: 18_000_000,
    reserve: 2_000_000,
    spendable: 5_000_000,
    available: 8_000_000,
    free: 3_000_000,
    netWorth: 26_000_000,
  });
  expect(summary.goals.get("emergency")).toBe(10_000_000);
  expect(summarize(demoBook, "2027-01-31", "IDR", (totals) => totals.free).available).toBe(
    3_000_000,
  );
});

it("keeps integer remainder in the last installment and uses the Jakarta month boundary", () => {
  expect(installmentPlan(1_000_000, { count: 3, first: "2027-01-31" })).toEqual([
    { date: "2027-01-31", amount: 333_333 },
    { date: "2027-02-28", amount: 333_333 },
    { date: "2027-03-31", amount: 333_334 },
  ]);
  expect(bookingDay("2027-01-31T16:59:59Z")).toBe("2027-01-31");
  expect(bookingDay("2027-01-31T17:00:00Z")).toBe("2027-02-01");
});

it("settles twelve installments without duplicating any of the three metrics", () => {
  const payments = installmentPlan(loan.amount, { first: "2027-02-01", count: 12 }).map(
    ({ date, amount }, i) => pay(String(i), date, amount),
  );
  const book = { ...initial, events: [...initial.events, ...payments] };
  const periods = ["2027-01-31", ...payments.map((e) => e.date)].map((day) =>
    summarize(book, day, "IDR"),
  );
  for (const metric of ["monthlyExpense", "actualSpending", "cashOut"] as const) {
    expect(periods.reduce((sum, result) => sum + result[metric], 0)).toBe(12_000_000);
  }
  expect(periods.at(-1)).toMatchObject({
    cash: 8_000_000,
    debt: 0,
    reserve: 0,
    netWorth: 8_000_000,
  });
});

it("keeps expense dates independent of late and early settlement", () => {
  const late = summarize(initial, "2027-03-01", "IDR");
  expect(late).toMatchObject({ monthlyExpense: 1_000_000, reserve: 2_000_000, cashOut: 0 });
  const early = { ...initial, events: [...initial.events, pay("all", "2027-01-30", 12_000_000)] };
  expect(summarize(early, "2027-02-01", "IDR")).toMatchObject({
    debt: 0,
    reserve: 0,
    monthlyExpense: 1_000_000,
    cashOut: 0,
  });
});

it("does not charge available cash a second time for an ordinary card payment", () => {
  const regular: Entry = {
    kind: "purchase",
    category: "food",
    id: "phone",
    currency: "IDR",
    date: "2027-01-15",
    amount: 500_000,
  };
  const book = {
    ...initial,
    events: [initial.events[0], regular, pay("paid", "2027-01-20", 500_000)],
  };
  expect(summarize(book, "2027-01-15", "IDR")).toMatchObject({
    cash: 20_000_000,
    debt: 500_000,
    monthlyExpense: 500_000,
    actualSpending: 500_000,
    reserve: 500_000,
    available: 19_500_000,
  });
  expect(summarize(book, "2027-01-20", "IDR")).toMatchObject({
    cash: 19_500_000,
    debt: 0,
    reserve: 0,
    available: 19_500_000,
    monthlyExpense: 500_000,
  });
  expect(summarize({ ...book, events: [regular] }, "2027-01-15", "IDR")).toMatchObject({
    reserveRequired: 500_000,
    reserve: 0,
    reserveShortfall: 500_000,
    netWorth: -500_000,
  });
});

const base = { id: "new", date: "2027-01-15", currency: "IDR", amount: 1_000_000 } as const;
const emergency = { account: "bank-a", goal: "emergency", bucket: "protected" } as const;
function scenario(event: Entry) {
  return summarize({ ...demoBook, events: [...demoBook.events, event] }, "2027-01-31", "IDR");
}

it("moves tagged cash between banks or between goals without inventing spending", () => {
  const moved = scenario({
    ...base,
    kind: "transfer",
    account: "bank-a",
    destination: "bank-b",
    fromFund: emergency,
  });
  expect(moved).toMatchObject({
    cash: 28_000_000,
    cashFlow: 0,
    actualSpending: 0,
    monthlyExpense: 0,
  });
  expect([moved.balances.get("bank-a"), moved.balances.get("bank-b")]).toEqual([
    14_000_000, 11_000_000,
  ]);
  expect(
    moved.allocations.filter((item) => item.fund.goal === "emergency").map((item) => item.amount),
  ).toEqual([3_000_000, 7_000_000]);
  const switched = scenario({
    ...base,
    kind: "allocation",
    fromFund: emergency,
    toFund: { ...emergency, goal: "travel" },
  });
  expect(switched.balances).toEqual(summarize(demoBook, "2027-01-31", "IDR").balances);
  expect([switched.goals.get("emergency"), switched.goals.get("travel")]).toEqual([
    9_000_000, 4_000_000,
  ]);
});

it("checks global and per-account capacity and exposes deficits without sweeping protected cash", () => {
  const global: Entry = { ...base, kind: "allocation", toFund: { ...emergency, account: null } };
  expect(scenario(global)).toMatchObject({
    cash: 28_000_000,
    available: 7_000_000,
    free: 2_000_000,
  });
  expect(() => scenario({ ...global, amount: 4_000_000 })).toThrow(/free balance/);
  expect(() =>
    scenario({ ...global, toFund: { ...emergency, account: "cash" }, amount: 2_000_000 }),
  ).toThrow(/source balance/);
  const low = scenario({
    ...base,
    kind: "adjustment",
    reason: "Shortfall",
    account: "bank-a",
    amount: -10_000_000,
  });
  expect(low).toMatchObject({ available: -2_000_000, free: -7_000_000, protected: 18_000_000 });
  expect(low.shortages.get("bank-a")).toBe(6_000_000);
});

it("releases the assigned cash once and preserves the budget limit", () => {
  const spent = scenario({
    ...base,
    kind: "expense",
    account: "cash",
    amount: 200_000,
    splits: [{ category: "food", amount: 200_000 }],
    fromFund: { account: null, bucket: "spendable", goal: "daily" },
  });
  expect(spent).toMatchObject({
    cash: 27_800_000,
    spendable: 4_800_000,
    available: 7_800_000,
    free: 3_000_000,
  });
  expect(spent.remainingBudget.get("food")).toBe(800_000);
  expect(demoBook.budgets[0].limit).toBe(1_000_000);
  expect(
    scenario({
      ...base,
      kind: "payment",
      account: "bank-b",
      reference: "card",
      amount: 2_000_000,
      fromFund: { account: "bank-b", bucket: "reserve", goal: "card" },
    }),
  ).toMatchObject({
    cash: 26_000_000,
    debt: 0,
    reserve: 0,
    available: 8_000_000,
    free: 3_000_000,
    monthlyExpense: 0,
  });
});

it("rejects invalid calendar days, ambiguous timestamps and unsafe units", () => {
  expect(() => bookingDay("2027-01-31T17:00:00")).toThrow();
  expect(() =>
    scenario({ ...base, kind: "income", account: "cash", date: "2027-02-29" }),
  ).toThrow();
  for (const amount of [0.1, Number.MAX_SAFE_INTEGER, NaN, Infinity]) {
    expect(() => scenario({ ...base, kind: "income", account: "cash", amount })).toThrow();
  }
});

it("traces the purchase, recognition and settlement to their own months", () => {
  const book: Book = {
    ...initial,
    events: [
      initial.events[0],
      {
        ...loan,
        kind: "purchase",
        category: "electronics",
        credit: { type: "card", last4: "1200", closing: 10, due: 25, limit: 12000000 },
      },
      pay("first", "2027-02-05", 400_000),
      pay("rest", "2027-02-08", 600_000),
    ],
  };
  const report = (month: string) => monthlyInsights(book, month, "2027-03-18", "IDR");
  const jan = report("2027-01"),
    feb = report("2027-02"),
    mar = report("2027-03");
  expect([jan, feb, mar].map((m) => [m.actualSpending, m.monthlyExpense, m.cashOut])).toEqual([
    [12000000, 0, 0],
    [0, 1000000, 1000000],
    [0, 1000000, 0],
  ]);
  expect(feb.lines).toEqual([
    expect.objectContaining({
      metric: "monthlyExpense",
      id: "phone",
      date: "2027-02-01",
      amount: 1000000,
    }),
    expect.objectContaining({ metric: "cashFlow", id: "first", amount: -400000 }),
    expect.objectContaining({ metric: "cashFlow", id: "rest", amount: -600000 }),
  ]);
  expect(mar).toMatchObject({ asOf: "2027-03-18", partial: true, savingRate: null });
  expect(JSON.parse(JSON.stringify(feb))).toEqual(feb);
  expect(feb.cards[0].balance).toBe(11000000);
  expect(feb.forecast[1]).toEqual({ month: "2027-03", amount: 1000000 });
  expect(mar.netWorth).toBe(8000000);
  for (const span of [3, 6] as const) {
    const {report: combined, series} = periodReport(book, "2027-03", "2027-03-18", "IDR", span);
    expect(series).toHaveLength(span);
    expect(combined).toMatchObject({
      actualSpending:12000000, monthlyExpense:2000000, cashOut:1000000, netWorth:mar.netWorth,
      lines:[...jan.lines,...feb.lines,...mar.lines],
    });
    expect(combined.categories.monthlyExpense.reduce((a,c)=>a+c.amount,0)).toBe(2000000);
  }
  expect(mar.lines[0].id).toBe("phone");
  const wrapped = annualInsights(book, "2027", "2027-03-18", "IDR");
  expect(wrapped).toMatchObject({
    actualSpending: 12000000,
    monthlyExpense: 2000000,
    cashOut: 1000000,
    cashFlow: -1000000,
    savingRate: null,
    partial: true,
  });
  expect(wrapped.months).toHaveLength(3);
  expect(annualInsights(book, "2027", "2028-01-20", "IDR").partial).toBe(false);
});

it("reconciles allocations, advances, fees and category splits without adding perspectives", () => {
  const base = { date: "2027-01-15", account: "bank-a", currency: "IDR" } as const;
  const book: Book = {
    ...demoBook,
    events: [
      ...demoBook.events,
      {
        ...base,
        id: "lunch",
        kind: "expense",
        amount: 1400000,
        advance: 200000,
        splits: [
          { category: "food", amount: 1100000 },
          { category: "coffee", amount: 100000 },
        ],
      },
      { ...base, id: "paidBack", kind: "reimbursement", reference: "lunch", amount: 200000 },
      {
        ...base,
        id: "transfer",
        kind: "transfer",
        destination: "bank-b",
        amount: 1000000,
        fee: 2500,
      },
      { ...base, id: "gift", kind: "income", amount: 500000, category: "gift" },
      {
        ...base,
        id: "foreign",
        kind: "income",
        currency: "USD",
        amount: 9000000,
        category: "gift",
      },
    ],
  };
  const m = monthlyInsights(book, "2027-01", "2027-03-01", "IDR");
  expect(m).toMatchObject({
    actualSpending: 1200000,
    monthlyExpense: 1202500,
    cashOut: 1402500,
    cashIn: 700000,
    cashFlow: -702500,
    savingRate: -1.405,
    alerts: ["negativeFlow", "limitExceeded"],
  });
  for (const metric of ["actualSpending", "monthlyExpense", "cashFlow"] as const) {
    expect(m.lines.filter((l) => l.metric === metric).reduce((sum, l) => sum + l.amount, 0)).toBe(
      m[metric],
    );
  }
  expect(m.lines.filter((l) => l.id === "transfer").map((l) => l.amount)).toEqual([2500, -2500]);
  expect(annualInsights(book, "2027", "2027-03-01", "IDR").income).toBe(500000);
});
it("flags unpaid and uncovered debt and distinguishes unknown history from zero", () => {
  const book: Book = {
    accounts: [],
    budgets: [],
    events: [
      {
        kind: "debt",
        id: "late",
        date: "2028-02-10",
        dueDate: "2028-02-28",
        amount: 80000,
        currency: "IDR",
      },
    ],
  };
  expect(monthlyInsights(book, "2028-02", "2028-03-02", "IDR")).toMatchObject({
    from: "2028-02-10",
    asOf: "2028-02-29",
    partial: true,
    alerts: ["lateDebt", "underfunded"],
    debtRatio: null,
  });
  expect(monthlyInsights(book, "2028-01", "2028-03-02", "IDR").from).toBeNull();
  expect(annualInsights(book, "2028", "2028-03-02", "IDR").months).toHaveLength(2);
  expect(() => monthlyInsights(book, "2028-04", "2028-03-02", "IDR")).toThrow();
});
