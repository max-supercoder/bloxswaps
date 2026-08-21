import { getSession } from "../lib/auth/session";
import { prisma } from "../lib/db";

// Scaffold landing page: proves the two seams the rest of the port sits on — its own database and
// one session function. Replaced by the dashboard.
export default async function HomePage() {
  const [session, posts, pages] = await Promise.all([
    getSession(),
    prisma.post.count(),
    prisma.page.count(),
  ]);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="font-semibold text-2xl">BloxSwaps CMS</h1>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-white/10">
        <Stat label="Posts" value={posts} />
        <Stat label="Pages" value={pages} />
      </dl>

      <p className="text-sm text-white/60">
        {session
          ? `Signed in as ${session.name} (${session.role})`
          : "Not signed in"}
      </p>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-neutral-950 px-4 py-3">
      <dt className="text-white/60 text-xs uppercase tracking-wide">{label}</dt>
      <dd className="font-medium text-xl">{value}</dd>
    </div>
  );
}
