import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AuthProvider } from "@/components/session-provider";
import { Sidebar } from "@/components/sidebar";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const groups = await prisma.group.findMany({
    where: { members: { some: { userId: session.user.id } } },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true },
  });

  return (
    <AuthProvider>
      <div className="flex min-h-screen">
        <Sidebar
          groups={groups}
          userName={session.user.name ?? "You"}
          userEmail={session.user.email ?? ""}
        />
        <main className="flex-1 px-6 py-8 sm:px-10">
          <div className="mx-auto max-w-3xl">{children}</div>
        </main>
      </div>
    </AuthProvider>
  );
}
