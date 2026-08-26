import { locales } from "@bloxswaps/common";
import { PANEL_CLASS } from "@cms/constants/admin";
import { ACTIVITY_FEED_LIMIT } from "@cms/constants/content";
import { type ActivityEntry, getOverview } from "@cms/lib/admin/overview";
import { cn } from "@heroui/react";
import { ArrowRightIcon, CheckCircleIcon } from "@phosphor-icons/react/ssr";
import type { Route } from "next";
import Link from "next/link";

// Rounded to the nearest whole percent — the tile has no room for decimals and nobody reads them.
const percentOf = (part: number, total: number) =>
  total === 0 ? 0 : Math.round((part / total) * 100);

const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

export default async function DashboardPage() {
  const { posts, postsThisWeek, pages, faqs, liveLocales, activity } =
    await getOverview();

  /**
   * The three states that need a person. Scheduled counts as one of them: nothing publishes a
   * scheduled post yet, so it sits there until an editor does it — which makes it work, not a
   * status. Machine translations carry no link because the Blog list has no filter for them.
   */
  const waiting = [
    posts.inReview > 0 && {
      label: `${plural(posts.inReview, "post")} in review`,
      href: "/posts?status=IN_REVIEW" as Route,
    },
    posts.needsReview > 0 && {
      label: `${plural(posts.needsReview, "post")} with a machine translation to check`,
      href: null,
    },
    posts.scheduled > 0 && {
      label: `${plural(posts.scheduled, "post")} scheduled, waiting to be published by hand`,
      href: "/posts?status=SCHEDULED" as Route,
    },
  ].filter((item) => item !== false);

  return (
    <div className="flex max-w-6xl flex-col gap-4">
      <div>
        <h1 className="font-bold text-2xl">Dashboard</h1>
        <p className="mt-1 max-w-xl text-foreground/50 text-xs">
          Where the library stands, and what has changed recently.
        </p>
      </div>

      <section className={cn(PANEL_CLASS, "px-5 py-3.5")}>
        {waiting.length === 0 ? (
          <p className="flex items-center gap-2 text-foreground/50 text-xs">
            <CheckCircleIcon className="text-success" size={14} weight="fill" />
            Nothing is waiting on you.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {waiting.map((item) => (
              <WaitingItem href={item.href} key={item.label}>
                {item.label}
              </WaitingItem>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          hint={
            postsThisWeek > 0
              ? `+${postsThisWeek} in the last 7 days`
              : "None added in the last 7 days"
          }
          href={"/posts" as Route}
          label="Articles"
          value={posts.total}
        />
        <StatTile
          hint={`${percentOf(posts.published, posts.total)}% of the library`}
          href={"/posts?status=PUBLISHED" as Route}
          label="Published"
          value={posts.published}
        />
        {/* No link: the Page Content screen is not on this branch yet, and a tile that navigates
            nowhere is worse than one that only reports. */}
        <StatTile
          hint={`${plural(faqs, "FAQ")} across them`}
          label="Pages"
          value={pages}
        />
        <StatTile
          hint={`of the ${locales.length} the site ships`}
          label="Locales with posts"
          value={liveLocales}
        />
      </div>

      <section className={cn(PANEL_CLASS, "overflow-hidden")}>
        <header className="border-border/40 border-b px-5 py-4">
          <h2 className="font-bold text-foreground text-sm">Recent edits</h2>
          {/* Revisions are written on every translation save and on nothing else, so this is an
              edit log. Saying so is cheaper than someone trusting it as an audit trail. */}
          <p className="mt-0.5 text-[11px] text-foreground/40">
            The last {ACTIVITY_FEED_LIMIT} saves across every post and locale.
            Publishing and deleting are not recorded.
          </p>
        </header>

        {activity.length === 0 ? (
          <p className="px-5 py-8 text-center text-foreground/40 text-xs">
            No edits recorded yet.
          </p>
        ) : (
          activity.map((entry) => <ActivityRow entry={entry} key={entry.id} />)
        )}
      </section>
    </div>
  );
}

function WaitingItem({
  children,
  href,
}: {
  children: string;
  href: Route | null;
}) {
  const content = (
    <>
      <span className="size-1.5 shrink-0 rounded-full bg-warning" />
      {children}
    </>
  );

  if (!href)
    return (
      <span className="flex items-center gap-2 text-foreground/70 text-xs">
        {content}
      </span>
    );

  return (
    <Link
      className="group flex items-center gap-2 text-foreground/70 text-xs transition-colors hover:text-foreground"
      href={href}
    >
      {content}
      <ArrowRightIcon
        className="opacity-0 transition-opacity group-hover:opacity-60"
        size={11}
        weight="bold"
      />
    </Link>
  );
}

function StatTile({
  hint,
  href,
  label,
  value,
}: {
  hint: string;
  href?: Route;
  label: string;
  value: number;
}) {
  const content = (
    <>
      <span className="font-bold text-[11px] text-foreground/50 uppercase tracking-wide">
        {label}
      </span>
      <span className="mt-1 font-bold text-3xl tabular-nums">{value}</span>
      <span className="mt-1 text-[11px] text-foreground/40">{hint}</span>
    </>
  );

  const className = cn(PANEL_CLASS, "flex flex-col px-5 py-4");

  if (!href) return <div className={className}>{content}</div>;

  return (
    <Link
      className={cn(className, "transition-colors hover:border-accent/40")}
      href={href}
    >
      {content}
    </Link>
  );
}

/// Links to the exact locale that was edited, not just the post — the editor opens on the row the
/// entry describes rather than on English.
function ActivityRow({ entry }: { entry: ActivityEntry }) {
  return (
    <Link
      className="flex items-center gap-3 border-border/40 border-b px-5 py-3 transition-colors last:border-b-0 hover:bg-surface/40"
      href={`/posts/${entry.postId}?locale=${entry.locale}` as Route}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-accent" />
      <span className="min-w-0 flex-1 truncate text-foreground/70 text-xs">
        <span className="font-bold text-foreground">
          {entry.actor ?? "A script"}
        </span>{" "}
        edited <span className="font-bold text-foreground">{entry.title}</span>{" "}
        <span className="text-foreground/40">
          ({entry.locale.toUpperCase()})
        </span>
      </span>
      <span className="shrink-0 text-[11px] text-foreground/40 tabular-nums">
        {entry.at}
      </span>
    </Link>
  );
}
