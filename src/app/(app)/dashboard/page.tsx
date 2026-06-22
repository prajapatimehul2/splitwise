import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserNetForGroup } from "@/lib/groups";
import { formatMoney } from "@/lib/utils";
import { Card, EmptyState } from "@/components/ui";
import { CreateGroupForm } from "@/components/forms";

export default async function DashboardPage() {
  const session = await auth();
  const userId = session!.user.id;

  const groups = await prisma.group.findMany({
    where: { members: { some: { userId } } },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { members: true, expenses: true } } },
  });

  const withNet = await Promise.all(
    groups.map(async (g) => ({
      ...g,
      net: await getUserNetForGroup(g.id, userId),
    })),
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Your groups
        </h1>
        <p className="mt-1 text-sm text-muted">
          Create a group and start splitting expenses.
        </p>
      </header>

      <CreateGroupForm />

      {withNet.length === 0 ? (
        <EmptyState
          title="No groups yet"
          hint="Create your first group above to start tracking shared expenses."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {withNet.map((g) => (
            <Link key={g.id} href={`/groups/${g.id}`}>
              <Card className="transition-colors hover:border-accent">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="font-semibold text-ink">{g.name}</h2>
                    <p className="mt-0.5 text-xs text-muted">
                      {g._count.members} members · {g._count.expenses} expenses
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm">
                  {Math.abs(g.net) < 0.01 ? (
                    <span className="text-muted">You're all settled up</span>
                  ) : g.net > 0 ? (
                    <span className="text-positive">
                      You are owed {formatMoney(g.net)}
                    </span>
                  ) : (
                    <span className="text-negative">
                      You owe {formatMoney(Math.abs(g.net))}
                    </span>
                  )}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
