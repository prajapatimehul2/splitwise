import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { getGroupData } from "@/lib/groups";
import { formatMoney } from "@/lib/utils";
import { Avatar, Badge, Card, EmptyState } from "@/components/ui";
import {
  AddExpenseForm,
  AddMemberForm,
  DeleteExpenseButton,
  SettleForm,
} from "@/components/forms";

export default async function GroupPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await auth();
  const userId = session!.user.id;
  const data = await getGroupData(params.id, userId);
  if (!data) notFound();

  const { group, members, net, transfers, nameOf } = data;
  const myNet = net[userId] ?? 0;
  const totalSpent = group.expenses.reduce((s, e) => s + Number(e.amount), 0);

  // Combined activity feed (expenses + settlements), newest first.
  const activity = [
    ...group.expenses.map((e) => ({
      kind: "expense" as const,
      id: e.id,
      at: e.createdAt,
      data: e,
    })),
    ...group.settlements.map((s) => ({
      kind: "settlement" as const,
      id: s.id,
      at: s.createdAt,
      data: s,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          {group.name}
        </h1>
        <p className="mt-1 text-sm">
          {Math.abs(myNet) < 0.01 ? (
            <span className="text-muted">You're all settled up.</span>
          ) : myNet > 0 ? (
            <span className="text-positive">
              Overall, you are owed {formatMoney(myNet)}.
            </span>
          ) : (
            <span className="text-negative">
              Overall, you owe {formatMoney(Math.abs(myNet))}.
            </span>
          )}
        </p>
      </header>

      {/* Overview stat cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <p className="text-xs text-muted">Total spent</p>
          <p className="mt-1 text-xl font-semibold text-ink">
            {formatMoney(totalSpent)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-muted">Your balance</p>
          <p
            className={`mt-1 text-xl font-semibold ${
              myNet > 0.01
                ? "text-positive"
                : myNet < -0.01
                  ? "text-negative"
                  : "text-ink"
            }`}
          >
            {formatMoney(myNet)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-muted">Members</p>
          <p className="mt-1 text-xl font-semibold text-ink">
            {members.length}
          </p>
        </Card>
      </div>

      {/* Who owes whom */}
      <Card>
        <h3 className="text-sm font-semibold text-ink">Who owes whom</h3>
        {transfers.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            Everyone is settled up. 🎉
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {transfers.map((t, i) => (
              <li
                key={i}
                className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm"
              >
                <span className="flex items-center gap-2">
                  <Avatar name={t.fromName} />
                  <span className="font-medium text-ink">{t.fromName}</span>
                  <ArrowRight className="h-4 w-4 text-muted" />
                  <Avatar name={t.toName} />
                  <span className="font-medium text-ink">{t.toName}</span>
                </span>
                <span className="font-semibold text-ink">
                  {formatMoney(t.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Members + add member */}
      <Card>
        <h3 className="text-sm font-semibold text-ink">Members</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {members.map((m) => (
            <Badge key={m.userId}>
              {m.name}
              {m.userId === userId ? " (you)" : ""}
            </Badge>
          ))}
        </div>
        <div className="mt-4">
          <AddMemberForm groupId={group.id} />
        </div>
      </Card>

      <AddExpenseForm groupId={group.id} members={members} />

      {/* Activity feed */}
      <Card>
        <h3 className="text-sm font-semibold text-ink">Activity</h3>
        {activity.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="No activity yet"
              hint="Add your first expense above to get started."
            />
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {activity.map((item) =>
              item.kind === "expense" ? (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {item.data.description}
                    </p>
                    <p className="text-xs text-muted">
                      {nameOf(item.data.payerId)} paid · split{" "}
                      {item.data.splitType.toLowerCase()}
                      {item.data.category ? ` · ${item.data.category}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {formatMoney(Number(item.data.amount))}
                    </span>
                    <DeleteExpenseButton expenseId={item.id} />
                  </div>
                </li>
              ) : (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {nameOf(item.data.fromUserId)} paid{" "}
                      {nameOf(item.data.toUserId)}
                    </p>
                    <p className="text-xs text-muted">Settlement</p>
                  </div>
                  <span className="text-sm font-semibold text-positive">
                    {formatMoney(Number(item.data.amount))}
                  </span>
                </li>
              ),
            )}
          </ul>
        )}
      </Card>

      <SettleForm groupId={group.id} members={members} />
    </div>
  );
}
