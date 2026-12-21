import { check, increase, key, money, type Fund } from "./model";

export type CashTotals = {
  cash: number;
  protected: number;
  reserve: number;
  spendable: number;
  free: number;
};

export type AvailablePolicy = (totals: Readonly<CashTotals>) => number;
export const demoPolicyC: AvailablePolicy = (totals) =>
  money(totals.cash - totals.protected) - totals.reserve;

export class Funding {
  private positions = new Map<string, { fund: Fund; amount: number }>();
  private buckets = new Map<string, Fund["bucket"]>();
  readonly goals = new Map<string, number>();
  readonly byAccount = new Map<string, number>();
  readonly totals = { protected: 0, reserve: 0, spendable: 0 };

  change(fund: Fund, delta: number, balances: Map<string, number>) {
    const { goal, bucket, account } = fund;
    key(goal);
    check(["protected", "reserve", "spendable"].includes(bucket), "Invalid funding bucket");
    check(account === null || balances.has(account), "Unknown funding account");
    check(!this.buckets.has(goal) || this.buckets.get(goal) === bucket, "Conflicting goal policy");
    this.buckets.set(goal, bucket);
    const id = JSON.stringify([goal, account]);
    const amount = money((this.positions.get(id)?.amount ?? 0) + delta);
    check(amount >= 0, "Unfunded allocation");
    this.positions.set(id, { fund, amount });
    increase(this.goals, goal, delta);
    if (account !== null) increase(this.byAccount, account, delta);
    this.totals[bucket] = money(this.totals[bucket] + delta);
  }

  get total() {
    return money(this.totals.protected + this.totals.reserve + this.totals.spendable);
  }

  reservedFor(id: string) {
    return this.buckets.get(id) === "reserve" ? (this.goals.get(id) ?? 0) : 0;
  }

  sources() {
    return Array.from(this.positions.values()).filter((position) => position.amount > 0);
  }
}
