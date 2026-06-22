// Pure balance + debt-simplification logic. No DB imports — fully unit-testable.

export interface MemberRef {
  userId: string;
  name: string;
}

export interface ExpenseInput {
  payerId: string;
  amount: number;
  splits: { userId: string; amount: number }[];
}

export interface SettlementInput {
  fromUserId: string; // payer
  toUserId: string; // receiver
  amount: number;
}

export interface Transfer {
  fromUserId: string;
  toUserId: string;
  amount: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Net position per member.
 *   positive  -> they are owed money (creditor)
 *   negative  -> they owe money (debtor)
 *
 * net = (paid for expenses) - (own split shares)
 *       + (settlements they paid) - (settlements they received)
 */
export function computeNet(
  members: MemberRef[],
  expenses: ExpenseInput[],
  settlements: SettlementInput[],
): Record<string, number> {
  const net: Record<string, number> = {};
  for (const m of members) net[m.userId] = 0;

  for (const e of expenses) {
    if (net[e.payerId] !== undefined) net[e.payerId] += e.amount;
    for (const s of e.splits) {
      if (net[s.userId] !== undefined) net[s.userId] -= s.amount;
    }
  }

  for (const s of settlements) {
    // Paying someone reduces what you owe (increases your net).
    if (net[s.fromUserId] !== undefined) net[s.fromUserId] += s.amount;
    if (net[s.toUserId] !== undefined) net[s.toUserId] -= s.amount;
  }

  for (const k of Object.keys(net)) net[k] = round2(net[k]);
  return net;
}

/**
 * Greedy "simplify debts": match the largest creditor with the largest debtor
 * repeatedly. Produces a minimal-ish set of transfers that settles everyone.
 */
export function simplifyDebts(net: Record<string, number>): Transfer[] {
  const creditors = Object.entries(net)
    .filter(([, v]) => v > 0.005)
    .map(([userId, v]) => ({ userId, amount: v }));
  const debtors = Object.entries(net)
    .filter(([, v]) => v < -0.005)
    .map(([userId, v]) => ({ userId, amount: -v }));

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const transfers: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    if (pay > 0.005) {
      transfers.push({
        fromUserId: debtors[i].userId,
        toUserId: creditors[j].userId,
        amount: round2(pay),
      });
    }
    debtors[i].amount = round2(debtors[i].amount - pay);
    creditors[j].amount = round2(creditors[j].amount - pay);
    if (debtors[i].amount <= 0.005) i++;
    if (creditors[j].amount <= 0.005) j++;
  }
  return transfers;
}

/**
 * Build per-member split amounts from a total according to the split type.
 * `weights` is keyed by userId: for EXACT it's the share amount, for PERCENT
 * it's the percentage (0-100); ignored for EQUAL.
 */
export function buildSplits(
  total: number,
  memberIds: string[],
  splitType: "EQUAL" | "EXACT" | "PERCENT",
  weights?: Record<string, number>,
): { userId: string; amount: number }[] {
  if (memberIds.length === 0) return [];

  if (splitType === "EQUAL") {
    const base = Math.floor((total / memberIds.length) * 100) / 100;
    const splits = memberIds.map((userId) => ({ userId, amount: base }));
    // Push the rounding remainder onto the first member so the sum is exact.
    const remainder = round2(total - base * memberIds.length);
    splits[0].amount = round2(splits[0].amount + remainder);
    return splits;
  }

  if (splitType === "EXACT") {
    return memberIds.map((userId) => ({
      userId,
      amount: round2(weights?.[userId] ?? 0),
    }));
  }

  // PERCENT
  return memberIds.map((userId) => ({
    userId,
    amount: round2((total * (weights?.[userId] ?? 0)) / 100),
  }));
}
