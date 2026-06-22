import { prisma } from "@/lib/prisma";
import { computeNet, simplifyDebts, type MemberRef } from "@/lib/balances";

export async function getGroupData(groupId: string, viewerId: string) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      members: { include: { user: true } },
      expenses: { include: { splits: true }, orderBy: { createdAt: "desc" } },
      settlements: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!group) return null;

  const isMember = group.members.some((m) => m.userId === viewerId);
  if (!isMember) return null;

  const members: MemberRef[] = group.members.map((m) => ({
    userId: m.userId,
    name: m.user.name,
  }));
  const nameOf = (id: string) =>
    members.find((m) => m.userId === id)?.name ?? "Unknown";

  const net = computeNet(
    members,
    group.expenses.map((e) => ({
      payerId: e.payerId,
      amount: Number(e.amount),
      splits: e.splits.map((s) => ({ userId: s.userId, amount: Number(s.amount) })),
    })),
    group.settlements.map((s) => ({
      fromUserId: s.fromUserId,
      toUserId: s.toUserId,
      amount: Number(s.amount),
    })),
  );

  const transfers = simplifyDebts(net).map((t) => ({
    ...t,
    fromName: nameOf(t.fromUserId),
    toName: nameOf(t.toUserId),
  }));

  return { group, members, net, transfers, nameOf };
}

/** Viewer's net across a single group (for dashboard cards). */
export async function getUserNetForGroup(groupId: string, viewerId: string) {
  const data = await getGroupData(groupId, viewerId);
  if (!data) return 0;
  return data.net[viewerId] ?? 0;
}
