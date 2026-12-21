import { GoldBook } from "./gold";
import { StockBook } from "./stocks";
import { Funding, demoPolicyC, type AvailablePolicy } from "./funding";
import { billing, outstanding, validateCard, type Debt } from "./billing";
import {
  calendarDay,
  check,
  increase,
  key,
  money,
  parentCategory,
  type Book,
  type Currency,
  type Fund,
} from "./model";

function requiredReserve(debt: Debt, day: string) {
  if (debt.manual) return debt.remaining;
  const due = debt.schedule.reduce(
    (sum, row) => (row.date <= day ? money(sum + row.amount) : sum),
    0,
  );
  return Math.max(0, due - debt.paid);
}
function dueReserve(debts: Map<string, Debt>, day: string) {
  let required = 0;
  for (const debt of debts.values()) {
    if (!debt.manual) required = money(required + requiredReserve(debt, day));
  }
  return required;
}

function feeAmount(amount = 0) {
  check(money(amount) >= 0, "Negative charge");
  return amount;
}

// Provisional budget basis. Keep parent rollups separate from the expense journal.
export function monthlyExpenseBudget(spent: ReadonlyMap<string, number>) {
  const used = new Map(spent);
  for (const [category, amount] of spent) {
    const parent = parentCategory(category);
    if (parent && parent !== category) increase(used, parent, amount);
  }
  return used;
}

export type Metric = "actualSpending" | "monthlyExpense" | "cashFlow";
export type Contribution = {
  id: string;
  date: string;
  metric: Metric;
  amount: number;
  category: string;
};

export function summarize(
  book: Book,
  asOf: string,
  currency: Currency,
  policy: AvailablePolicy = demoPolicyC,
  budgetBasis = monthlyExpenseBudget,
  trace?: (line: Contribution) => void,
) {
  const month = calendarDay(asOf).slice(0, 7);
  const balances = new Map<string, number>();
  const nonCash = new Set<string>();
  const accountIds = new Set<string>();
  for (const account of book.accounts) {
    check(!accountIds.has(key(account.id)), "Duplicate account");
    accountIds.add(account.id);
    if (account.type === "asset") nonCash.add(account.id);
    if (account.currency === currency) balances.set(account.id, 0);
  }
  const budgets = new Map<string, number>();
  for (const budget of book.budgets) {
    if (budget.currency !== currency || budget.month !== month) continue;
    check(!budgets.has(key(budget.category)) && money(budget.limit) >= 0, "Invalid budget");
    budgets.set(budget.category, budget.limit);
  }

  const bullion = new GoldBook();
  const portfolio = new StockBook(book.accounts, currency);
  let investmentIn = 0,
    investmentOut = 0;
  const debts = new Map<string, Debt>();
  const funds = new Funding();
  const spent = new Map<string, number>();
  const refundable = new Map<string, Map<string, number>>();
  const advances = new Map<string, number>();
  let receivable = 0,
    income = 0;
  const opened = new Set<string>();
  const seen = new Set<string>();
  let otherAssets = 0,
    cash = 0,
    debt = 0,
    cashIn = 0,
    operatingOut = 0,
    debtOut = 0;
  let actualSpending = 0,
    monthlyExpense = 0;
  function move(account: string, delta: number, valuation = false) {
    check(balances.has(account), "Unknown account or currency");
    increase(balances, account, delta);
    if (nonCash.has(account)) {
      check(valuation && balances.get(account)! >= 0, "Invalid asset valuation");
      otherAssets = money(otherAssets + delta);
      return;
    }
    cash = money(cash + delta);
  }
  function charge(id: string, day: string, category: string, amount: number) {
    key(category);
    if (day <= asOf && day.startsWith(month)) {
      increase(spent, category, amount);
      trace?.({ id, date: day, amount, category, metric: "monthlyExpense" });
      monthlyExpense = money(monthlyExpense + amount);
    }
  }
  function consume(fund: Fund, account: string, amount: number) {
    check(fund.account === null || fund.account === account, "Wrong funding source");
    funds.change(fund, -amount, balances);
  }
  function assign(fund: Fund, amount: number, day: string) {
    check(!fund.account || !nonCash.has(fund.account), "Non-cash funding");
    funds.change(fund, amount, balances);
    check(money(funds.total + dueReserve(debts, day)) <= cash, "Insufficient free balance");
    if (fund.account !== null) {
      check(
        funds.byAccount.get(fund.account)! <= balances.get(fund.account)!,
        "Insufficient source balance",
      );
    }
    if (fund.bucket === "reserve") {
      const obligation = debts.get(fund.goal);
      check(
        obligation && obligation.manual && funds.goals.get(fund.goal)! <= obligation.remaining,
        "Invalid manual reserve",
      );
    }
  }

  // A correction retains its original order among other entries on the same day.
  const ordered = book.events
    .filter((e) => e.currency === currency && calendarDay(e.date) <= asOf)
    .sort((left, right) => (left.date < right.date ? -1 : left.date > right.date ? 1 : 0));
  for (const event of ordered) {
    const { id, date, amount } = event;
    check(!seen.has(key(id)), "Duplicate event");
    seen.add(id);
    money(amount);
    check(
      event.kind === "adjustment"
        ? amount !== 0
        : event.kind === "opening" ||
            event.kind === "rate" ||
            event.kind === "stock" ||
            event.kind === "gold"
          ? amount >= 0
          : amount > 0,
      "Invalid amount",
    );
    const current = date.startsWith(month);
    const before = cash;
    function purchase(category: string, value: number) {
      if (!current) return;
      actualSpending = money(actualSpending + value);
      trace?.({ id, date, category, amount: value, metric: "actualSpending" });
    }
    switch (event.kind) {
      case "rate":
        portfolio.applyRate(event);
        break;
      case "gold":
      case "stock": {
        const delta = event.kind === "gold" ? bullion.apply(event) : portfolio.apply(event);
        if ("account" in event) {
          move(event.account, delta);
          if (delta < 0)
            check(
              balances.get(event.account)! >= 0,
              event.kind === "stock" ? "Insufficient RDN balance" : "Insufficient gold funds",
            );
          if (current) {
            if (delta > 0) investmentIn = money(investmentIn + delta);
            else investmentOut = money(investmentOut - delta);
          }
        }
        break;
      }
      case "opening":
        check(!opened.has(event.account), "Duplicate opening balance");
        opened.add(event.account);
        move(event.account, amount, true);
        break;
      case "adjustment":
        check(event.reason?.trim(), "Adjustment requires a reason");
        move(event.account, amount, true);
        break;
      case "income":
        move(event.account, amount);
        if (current) income = money(income + amount);
        if (current) cashIn = money(cashIn + amount);
        break;
      case "expense": {
        const remaining = new Map<string, number>();
        let sum = 0;
        for (const split of event.splits) {
          check(money(split.amount) > 0, "Invalid split");
          sum = money(sum + split.amount);
          charge(id, date, split.category, split.amount);
          purchase(split.category, split.amount);
          increase(remaining, split.category, split.amount);
        }
        const advance = feeAmount(event.advance);
        check(money(sum + advance) === amount, "Split does not match total");
        if (advance) {
          advances.set(id, advance);
          receivable = money(receivable + advance);
        }
        refundable.set(id, remaining);
        if (event.fromFund) {
          check(event.fromFund.bucket === "spendable", "Explicit reallocation required");
          consume(event.fromFund, event.account, amount);
        }
        move(event.account, -amount);
        if (current) {
          operatingOut = money(operatingOut + amount);
        }
        break;
      }
      case "reimbursement": {
        const unpaid = advances.get(event.reference) ?? 0;
        check(amount <= unpaid, "Invalid reimbursement");
        advances.set(event.reference, unpaid - amount);
        receivable -= amount;
        move(event.account, amount);
        if (current) cashIn = money(cashIn + amount);
        break;
      }
      case "refund": {
        const original = refundable.get(event.reference);
        check(original && (original.get(event.category) ?? 0) >= amount, "Invalid refund");
        increase(original, event.category, -amount);
        move(event.account, amount);
        charge(id, date, event.category, -amount);
        if (current) {
          purchase(event.category, -amount);
          cashIn = money(cashIn + amount);
        }
        break;
      }
      case "transfer": {
        check(event.account !== event.destination, "Same account");
        const fee = feeAmount(event.fee);
        move(event.account, -money(amount + fee));
        move(event.destination, amount);
        if (event.fromFund) {
          check(
            event.fromFund.account === event.account,
            "Transfer needs an account-specific source",
          );
          consume(event.fromFund, event.account, amount);
          assign({ ...event.fromFund, account: event.destination }, amount, date);
        }
        if (fee) charge(id, date, "fees", fee);
        if (current) operatingOut = money(operatingOut + fee);
        break;
      }
      case "allocation":
        check(event.fromFund || event.toFund, "Missing allocation source or goal");
        if (event.fromFund) funds.change(event.fromFund, -amount, balances);
        if (event.toFund) assign(event.toFund, amount, date);
        break;
      case "debt":
        if (event.dueDate !== undefined)
          check(calendarDay(event.dueDate) >= date, "Due date precedes debt");
        debts.set(id, {
          remaining: amount,
          paid: 0,
          schedule: [],
          dueDate: event.dueDate,
          manual: true,
        });
        debt = money(debt + amount);
        break;
      case "purchase": {
        const schedule = billing(event);
        if (event.credit?.type === "card") validateCard(debts, event.credit, amount);
        debts.set(id, {
          remaining: amount,
          paid: 0,
          schedule,
          credit: event.credit,
          manual: event.credit?.manual,
        });
        debt = money(debt + amount);
        purchase(event.category, amount);
        for (const item of schedule) charge(id, item.date, event.category, item.amount);
        break;
      }
      case "payment": {
        const obligation = debts.get(event.reference);
        check(obligation && amount <= obligation.remaining, "Invalid debt payment");
        const fee = feeAmount(event.fee);
        const interest = feeAmount(event.interest);
        if (fee) charge(id, date, "fees", fee);
        if (interest) charge(id, date, "interest", interest);
        if (event.releaseReserve) {
          check(!event.fromFund, "Duplicate release");
          let left = amount;
          // Releasing an earmark never moves money between bank accounts.
          const positions = funds
            .sources()
            .filter((p) => p.fund.bucket === "reserve" && p.fund.goal === event.reference);
          positions.sort(
            (a, b) =>
              Number(b.fund.account === event.account) - Number(a.fund.account === event.account),
          );
          for (const p of positions) {
            if (!left) break;
            const used = Math.min(p.amount, left);
            funds.change(p.fund, -used, balances);
            left -= used;
          }
        } else if (event.fromFund) {
          check(
            event.fromFund.bucket === "reserve" && event.fromFund.goal === event.reference,
            "Wrong reserve",
          );
          consume(event.fromFund, event.account, amount);
        }
        obligation.remaining -= amount;
        obligation.paid += amount;
        check(
          funds.reservedFor(event.reference) <= obligation.remaining,
          "Release the linked reserve",
        );
        debt -= amount;
        const paid = money(amount + interest + fee);
        move(event.account, -paid);
        if (current) debtOut = money(debtOut + paid);
        break;
      }
      default:
        throw new Error("Unknown event type");
    }
    // Net account movements cancel internal transfers, retaining only the fee.
    if (
      trace &&
      current &&
      cash !== before &&
      event.kind !== "opening" &&
      event.kind !== "adjustment"
    ) {
      trace({ id, date, metric: "cashFlow", amount: money(cash - before), category: event.kind });
    }
  }

  const due = dueReserve(debts, asOf);
  // Manual liabilities are commitments even when their cash has not been earmarked.
  const manualRequired = [...debts.values()].reduce(
    (total, d) => (!d.manual ? total : money(total + d.remaining)),
    0,
  );
  const unassigned = money(cash - funds.total);
  const funded = Math.min(due, Math.max(0, unassigned));
  const totals = {
    cash,
    ...funds.totals,
    reserve: money(funds.totals.reserve + funded),
    free: money(unassigned - funded),
  };
  const shortages = new Map<string, number>();
  for (const [account, allocated] of funds.byAccount) {
    const short = money(allocated - balances.get(account)!);
    if (short > 0) shortages.set(account, short);
  }
  const budgetSpent = budgetBasis(spent);
  const remainingBudget = new Map<string, number>();
  for (const [category, limit] of budgets)
    remainingBudget.set(category, money(limit - (budgetSpent.get(category) ?? 0)));
  cashIn = money(cashIn + investmentIn);
  const cashOut = money(operatingOut + debtOut + investmentOut);
  // An expense recognition schedule is not a statement due date.
  let nextBill: { date: string; amount: number } | null = null;
  let autoLeft = funded;
  for (const [id, d] of debts) {
    d.required = requiredReserve(d, asOf);
    d.funded = d.manual ? funds.reservedFor(id) : Math.min(d.required, autoLeft);
    if (!d.manual) autoLeft -= d.funded;
    const rows = d.schedule.length ? outstanding(d) : [{ due: d.dueDate, left: d.remaining }];
    for (const { due: dueDate, left } of rows) {
      if (!dueDate || !left) continue;
      d.dueDate ??= dueDate;
      if (!nextBill || dueDate < nextBill.date) nextBill = { date: dueDate, amount: left };
      else if (dueDate === nextBill.date) nextBill.amount = money(nextBill.amount + left);
    }
  }
  const stocks = portfolio.report();
  const gold = bullion.report();
  const assets = money(
    money(money(cash + otherAssets) + receivable + stocks.value) + gold.pricedValue,
  );
  return {
    nextBill,
    stocks,
    gold,
    partialValuation: gold.missing > 0,
    investmentIn,
    investmentOut,
    debts,
    assets,
    otherAssets,
    budgetSpent,
    ...totals,
    currency,
    asOf,
    balances,
    debt,
    netWorth: money(assets - debt),
    income,
    receivable,
    advances,
    refundable,
    available: money(policy(totals)),
    goals: funds.goals,
    allocations: funds.sources(),
    reserveRequired: money(due + manualRequired),
    reserveShortfall: money(due - funded + manualRequired - funds.totals.reserve),
    shortages,
    actualSpending,
    monthlyExpense,
    cashIn,
    cashOut,
    operatingOut,
    debtOut,
    cashFlow: money(cashIn - cashOut),
    spent,
    remainingBudget,
  };
}
