import { getSession } from "@cms/lib/auth/session";
import { prisma } from "@cms/lib/db";

// Scaffold landing page: proves the two seams the rest of the port sits on — its own database and
// one session function. Replaced by the dashboard.
export default async function HomePage() {
  // Before any query: content counts are not public, and the read endpoints are the only
  // anonymous surface this app has.
  const session = await getSession();
  if (!session) return <NoAccess />;

  const [posts, pages] = await Promise.all([
    prisma.post.count(),
    prisma.page.count(),
  ]);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="font-semibold text-2xl">BloxSwaps CMS</h1>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-border">
        <Stat label="Posts" value={posts} />
        <Stat label="Pages" value={pages} />
      </dl>

      <p className="text-foreground/60 text-sm">
        Signed in as {session.name} ({session.role})
      </p>
    </main>
  );
}

/**
 * Reached when the proxy let the request through without an identity — in practice, a local dev
 * server with no AUTH_DEV_EMAIL set. Signing in is the proxy's job, so there is nothing to link to.
 */
function NoAccess() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-2 px-6 py-24 text-center">
      <h1 className="font-semibold text-xl">No access</h1>
      <p className="text-foreground/60 text-sm">
        This request carried no verified identity. Reach the CMS through the
        access proxy, or set AUTH_DEV_EMAIL when running it locally.
      </p>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-background px-4 py-3">
      <dt className="text-foreground/60 text-xs uppercase tracking-wide">
        {label}
      </dt>
      <dd className="font-medium text-xl">{value}</dd>
    </div>
  );
}
