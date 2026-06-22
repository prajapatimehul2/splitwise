"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut, Plus, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui";

export function Sidebar({
  groups,
  userName,
  userEmail,
}: {
  groups: { id: string; name: string }[];
  userName: string;
  userEmail: string;
}) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-surface px-3 py-5 sm:flex">
      <Link href="/dashboard" className="px-2 text-sm font-semibold text-ink">
        Splitwise Lite
      </Link>

      <nav className="mt-6 flex-1 space-y-0.5">
        <Link
          href="/dashboard"
          className={cn(
            "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-canvas",
            pathname === "/dashboard" && "bg-canvas font-medium text-ink",
          )}
        >
          <Users className="h-4 w-4" /> All groups
        </Link>

        <p className="px-2 pb-1 pt-4 text-xs font-medium uppercase tracking-wide text-muted">
          Groups
        </p>
        {groups.length === 0 && (
          <p className="px-2 text-sm text-muted">No groups yet</p>
        )}
        {groups.map((g) => {
          const active = pathname === `/groups/${g.id}`;
          return (
            <Link
              key={g.id}
              href={`/groups/${g.id}`}
              className={cn(
                "block truncate rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-canvas",
                active && "bg-canvas font-medium text-ink",
              )}
            >
              {g.name}
            </Link>
          );
        })}

        <Link
          href="/dashboard"
          className="mt-2 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-accent hover:bg-canvas"
        >
          <Plus className="h-4 w-4" /> New group
        </Link>
      </nav>

      <div className="mt-4 border-t border-line pt-3">
        <div className="flex items-center gap-2 px-1">
          <Avatar name={userName} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{userName}</p>
            <p className="truncate text-xs text-muted">{userEmail}</p>
          </div>
        </div>
        <button
          onClick={() => signOut({ callbackUrl: "/" })}
          className="mt-2 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-canvas"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </aside>
  );
}
