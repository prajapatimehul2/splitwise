"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { buildSplits } from "@/lib/balances";
import {
  addMemberSchema,
  createExpenseSchema,
  createGroupSchema,
  settlementSchema,
} from "@/lib/validators";

type ActionResult = { error?: string; ok?: boolean };

async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  return session.user.id;
}

async function assertMember(groupId: string, userId: string) {
  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (!membership) throw new Error("You are not a member of this group");
  return membership;
}

export async function createGroup(formData: FormData): Promise<ActionResult> {
  const userId = await requireUser();
  const parsed = createGroupSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await prisma.group.create({
    data: {
      name: parsed.data.name,
      members: { create: { userId, role: "owner" } },
    },
  });
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function addMember(formData: FormData): Promise<ActionResult> {
  const userId = await requireUser();
  const parsed = addMemberSchema.safeParse({
    groupId: formData.get("groupId"),
    email: formData.get("email"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await assertMember(parsed.data.groupId, userId);

  const target = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });
  if (!target) return { error: "No user with that email. Ask them to sign up first." };

  const exists = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: parsed.data.groupId, userId: target.id } },
  });
  if (exists) return { error: "That person is already in the group." };

  await prisma.groupMember.create({
    data: { groupId: parsed.data.groupId, userId: target.id },
  });
  revalidatePath(`/groups/${parsed.data.groupId}`);
  return { ok: true };
}

export async function createExpense(formData: FormData): Promise<ActionResult> {
  const userId = await requireUser();

  const memberIds = formData.getAll("memberIds").map(String);
  const parsed = createExpenseSchema.safeParse({
    groupId: formData.get("groupId"),
    description: formData.get("description"),
    amount: formData.get("amount"),
    payerId: formData.get("payerId"),
    category: formData.get("category") ?? "",
    splitType: formData.get("splitType") ?? "EQUAL",
    memberIds,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = parsed.data;

  await assertMember(data.groupId, userId);

  // Build split amounts. For EXACT / PERCENT, weights come from per-member inputs.
  let weights: Record<string, number> | undefined;
  if (data.splitType !== "EQUAL") {
    weights = {};
    for (const mid of data.memberIds) {
      weights[mid] = Number(formData.get(`weight_${mid}`) ?? 0);
    }
  }
  const splits = buildSplits(data.amount, data.memberIds, data.splitType, weights);

  const sum = splits.reduce((s, x) => s + x.amount, 0);
  if (Math.abs(sum - data.amount) > 0.01) {
    return {
      error: `Splits add up to ${sum.toFixed(2)}, but the expense is ${data.amount.toFixed(2)}.`,
    };
  }

  await prisma.expense.create({
    data: {
      groupId: data.groupId,
      description: data.description,
      amount: data.amount,
      payerId: data.payerId,
      splitType: data.splitType,
      category: data.category || null,
      splits: { create: splits.map((s) => ({ userId: s.userId, amount: s.amount })) },
    },
  });
  revalidatePath(`/groups/${data.groupId}`);
  return { ok: true };
}

export async function deleteExpense(formData: FormData): Promise<ActionResult> {
  const userId = await requireUser();
  const expenseId = String(formData.get("expenseId"));
  const expense = await prisma.expense.findUnique({ where: { id: expenseId } });
  if (!expense) return { error: "Expense not found" };
  await assertMember(expense.groupId, userId);

  await prisma.expense.delete({ where: { id: expenseId } });
  revalidatePath(`/groups/${expense.groupId}`);
  return { ok: true };
}

export async function recordSettlement(
  formData: FormData,
): Promise<ActionResult> {
  const userId = await requireUser();
  const parsed = settlementSchema.safeParse({
    groupId: formData.get("groupId"),
    fromUserId: formData.get("fromUserId"),
    toUserId: formData.get("toUserId"),
    amount: formData.get("amount"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = parsed.data;
  if (data.fromUserId === data.toUserId) {
    return { error: "Payer and receiver must be different." };
  }

  await assertMember(data.groupId, userId);
  await prisma.settlement.create({
    data: {
      groupId: data.groupId,
      fromUserId: data.fromUserId,
      toUserId: data.toUserId,
      amount: data.amount,
    },
  });
  revalidatePath(`/groups/${data.groupId}`);
  return { ok: true };
}
