import { z } from "zod";

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const createGroupSchema = z.object({
  name: z.string().trim().min(1, "Group name is required").max(80),
});

export const addMemberSchema = z.object({
  groupId: z.string().min(1),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
});

export const createExpenseSchema = z.object({
  groupId: z.string().min(1),
  description: z.string().trim().min(1, "Description is required").max(140),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  payerId: z.string().min(1, "Choose who paid"),
  category: z.string().trim().max(40).optional().or(z.literal("")),
  splitType: z.enum(["EQUAL", "EXACT", "PERCENT"]).default("EQUAL"),
  // userIds participating in the split
  memberIds: z.array(z.string().min(1)).min(1, "Pick at least one member"),
});

export const settlementSchema = z.object({
  groupId: z.string().min(1),
  fromUserId: z.string().min(1),
  toUserId: z.string().min(1),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
