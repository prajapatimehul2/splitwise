import { describe, expect, it } from "vitest";
import { buildSplits, computeNet, simplifyDebts } from "./balances";

const members = [
  { userId: "a", name: "Alex" },
  { userId: "b", name: "Bo" },
  { userId: "c", name: "Cy" },
];

describe("computeNet", () => {
  it("splits a single expense equally", () => {
    const net = computeNet(
      members,
      [
        {
          payerId: "a",
          amount: 90,
          splits: [
            { userId: "a", amount: 30 },
            { userId: "b", amount: 30 },
            { userId: "c", amount: 30 },
          ],
        },
      ],
      [],
    );
    expect(net.a).toBe(60); // paid 90, owes 30
    expect(net.b).toBe(-30);
    expect(net.c).toBe(-30);
  });

  it("nets to ~zero across the group", () => {
    const net = computeNet(
      members,
      [
        { payerId: "a", amount: 60, splits: members.map((m) => ({ userId: m.userId, amount: 20 })) },
        { payerId: "b", amount: 30, splits: members.map((m) => ({ userId: m.userId, amount: 10 })) },
      ],
      [],
    );
    const sum = Object.values(net).reduce((s, v) => s + v, 0);
    expect(Math.abs(sum)).toBeLessThan(0.001);
  });

  it("applies settlements", () => {
    const net = computeNet(
      members,
      [{ payerId: "a", amount: 100, splits: [{ userId: "a", amount: 50 }, { userId: "b", amount: 50 }] }],
      [{ fromUserId: "b", toUserId: "a", amount: 50 }],
    );
    expect(net.a).toBe(0);
    expect(net.b).toBe(0);
  });
});

describe("simplifyDebts", () => {
  it("produces transfers that clear all balances", () => {
    const net = { a: 60, b: -30, c: -30 };
    const transfers = simplifyDebts(net);
    const total = transfers.reduce((s, t) => s + t.amount, 0);
    expect(total).toBe(60);
    expect(transfers.every((t) => t.toUserId === "a")).toBe(true);
  });
});

describe("buildSplits", () => {
  it("EQUAL split sums exactly to total with remainder handling", () => {
    const splits = buildSplits(100, ["a", "b", "c"], "EQUAL");
    const sum = splits.reduce((s, x) => s + x.amount, 0);
    expect(sum).toBeCloseTo(100, 2);
  });

  it("PERCENT split distributes by weights", () => {
    const splits = buildSplits(200, ["a", "b"], "PERCENT", { a: 25, b: 75 });
    expect(splits.find((s) => s.userId === "a")?.amount).toBe(50);
    expect(splits.find((s) => s.userId === "b")?.amount).toBe(150);
  });
});
