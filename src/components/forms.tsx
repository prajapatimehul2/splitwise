"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  Input,
  Label,
  Select,
} from "@/components/ui";
import {
  addMember,
  createExpense,
  createGroup,
  deleteExpense,
  recordSettlement,
} from "@/app/actions";

type Member = { userId: string; name: string };

function useAction() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (
    fn: (fd: FormData) => Promise<{ error?: string; ok?: boolean }>,
    fd: FormData,
    onDone?: () => void,
  ) => {
    setError(null);
    start(async () => {
      const res = await fn(fd);
      if (res?.error) setError(res.error);
      else {
        onDone?.();
        router.refresh();
      }
    });
  };
  return { error, pending, run };
}

export function CreateGroupForm() {
  const { error, pending, run } = useAction();
  const ref = useRef<HTMLFormElement>(null);
  return (
    <Card>
      <form
        ref={ref}
        action={(fd) => run(createGroup, fd, () => ref.current?.reset())}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <Label htmlFor="group-name">New group</Label>
          <Input
            id="group-name"
            name="name"
            placeholder="Trip to Goa, Apartment 4B…"
            required
          />
        </div>
        <Button type="submit" disabled={pending}>
          <Plus className="h-4 w-4" />
          {pending ? "Creating…" : "Create"}
        </Button>
      </form>
      {error && <p className="mt-2 text-sm text-negative">{error}</p>}
    </Card>
  );
}

export function AddMemberForm({ groupId }: { groupId: string }) {
  const { error, pending, run } = useAction();
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      action={(fd) => run(addMember, fd, () => ref.current?.reset())}
      className="flex flex-col gap-2 sm:flex-row sm:items-end"
    >
      <input type="hidden" name="groupId" value={groupId} />
      <div className="flex-1">
        <Label htmlFor="member-email">Add member by email</Label>
        <Input
          id="member-email"
          name="email"
          type="email"
          placeholder="friend@example.com"
          required
        />
      </div>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Adding…" : "Add"}
      </Button>
      {error && <p className="text-sm text-negative sm:basis-full">{error}</p>}
    </form>
  );
}

export function AddExpenseForm({
  groupId,
  members,
}: {
  groupId: string;
  members: Member[];
}) {
  const { error, pending, run } = useAction();
  const ref = useRef<HTMLFormElement>(null);
  const [splitType, setSplitType] = useState<"EQUAL" | "EXACT" | "PERCENT">(
    "EQUAL",
  );
  const [selected, setSelected] = useState<string[]>(
    members.map((m) => m.userId),
  );

  const toggle = (id: string) =>
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
    );

  return (
    <Card>
      <h3 className="text-sm font-semibold text-ink">Add an expense</h3>
      <form
        ref={ref}
        action={(fd) =>
          run(createExpense, fd, () => {
            ref.current?.reset();
            setSplitType("EQUAL");
            setSelected(members.map((m) => m.userId));
          })
        }
        className="mt-4 space-y-4"
      >
        <input type="hidden" name="groupId" value={groupId} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              name="description"
              placeholder="Dinner, groceries…"
              required
            />
          </div>
          <div>
            <Label htmlFor="amount">Amount</Label>
            <Input
              id="amount"
              name="amount"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              required
            />
          </div>
          <div>
            <Label htmlFor="payerId">Paid by</Label>
            <Select id="payerId" name="payerId" required>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="category">Category (optional)</Label>
            <Input id="category" name="category" placeholder="Food, Rent…" />
          </div>
        </div>

        <div>
          <Label htmlFor="splitType">Split</Label>
          <Select
            id="splitType"
            name="splitType"
            value={splitType}
            onChange={(e) =>
              setSplitType(e.target.value as "EQUAL" | "EXACT" | "PERCENT")
            }
          >
            <option value="EQUAL">Equally</option>
            <option value="EXACT">By exact amounts</option>
            <option value="PERCENT">By percentage</option>
          </Select>
        </div>

        <div>
          <Label>Split between</Label>
          <div className="space-y-2">
            {members.map((m) => {
              const on = selected.includes(m.userId);
              return (
                <div
                  key={m.userId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2"
                >
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggle(m.userId)}
                      className="accent-accent"
                    />
                    {m.name}
                  </label>
                  {on && <input type="hidden" name="memberIds" value={m.userId} />}
                  {on && splitType !== "EQUAL" && (
                    <Input
                      name={`weight_${m.userId}`}
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder={splitType === "PERCENT" ? "%" : "amount"}
                      className="w-28"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {error && <p className="text-sm text-negative">{error}</p>}
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add expense"}
        </Button>
      </form>
    </Card>
  );
}

export function DeleteExpenseButton({ expenseId }: { expenseId: string }) {
  const { pending, run } = useAction();
  return (
    <form
      action={(fd) => run(deleteExpense, fd)}
      onSubmit={(e) => {
        if (!confirm("Delete this expense?")) e.preventDefault();
      }}
    >
      <input type="hidden" name="expenseId" value={expenseId} />
      <Button
        type="submit"
        variant="danger"
        className="px-2 py-1"
        disabled={pending}
        aria-label="Delete expense"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </form>
  );
}

export function SettleForm({
  groupId,
  members,
}: {
  groupId: string;
  members: Member[];
}) {
  const { error, pending, run } = useAction();
  const ref = useRef<HTMLFormElement>(null);
  return (
    <Card>
      <h3 className="text-sm font-semibold text-ink">Record a settlement</h3>
      <form
        ref={ref}
        action={(fd) => run(recordSettlement, fd, () => ref.current?.reset())}
        className="mt-4 grid gap-3 sm:grid-cols-4 sm:items-end"
      >
        <input type="hidden" name="groupId" value={groupId} />
        <div>
          <Label htmlFor="fromUserId">From</Label>
          <Select id="fromUserId" name="fromUserId" required>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="toUserId">To</Label>
          <Select id="toUserId" name="toUserId" required>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="settle-amount">Amount</Label>
          <Input
            id="settle-amount"
            name="amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            required
          />
        </div>
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Saving…" : "Settle"}
        </Button>
        {error && <p className="text-sm text-negative sm:col-span-4">{error}</p>}
      </form>
    </Card>
  );
}
