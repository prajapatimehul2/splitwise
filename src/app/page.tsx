import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui";

export default async function Home() {
  const session = await auth();
  if (session) redirect("/dashboard");

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 text-center">
      <span className="mb-4 inline-flex items-center rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted">
        Splitwise Lite
      </span>
      <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        Shared expenses, made calm.
      </h1>
      <p className="mt-4 max-w-md text-base text-muted">
        Track group spending, see exactly who owes whom, and settle up in a few
        taps. Clean, calm, and practical.
      </p>
      <div className="mt-8 flex items-center gap-3">
        <Link href="/sign-up">
          <Button>Get started</Button>
        </Link>
        <Link href="/sign-in">
          <Button variant="outline">Sign in</Button>
        </Link>
      </div>
    </main>
  );
}
