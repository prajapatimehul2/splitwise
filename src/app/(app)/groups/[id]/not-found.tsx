import Link from "next/link";
import { Button } from "@/components/ui";

export default function GroupNotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-lg font-semibold text-ink">Group not found</h1>
      <p className="mt-1 text-sm text-muted">
        It may have been deleted, or you're not a member.
      </p>
      <Link href="/dashboard" className="mt-4 inline-block">
        <Button variant="outline">Back to dashboard</Button>
      </Link>
    </div>
  );
}
