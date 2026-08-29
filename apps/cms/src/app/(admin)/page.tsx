import { ActivityList } from "@cms/app/(admin)/_components/ActivityList";
import { PANEL_CLASS } from "@cms/constants/admin";
import { DASHBOARD_ACTIVITY_LIMIT } from "@cms/constants/content";
import { listActivity } from "@cms/lib/admin/activity";
import { getOverview } from "@cms/lib/admin/overview";
import { cn } from "@heroui/react";
import { ArrowRightIcon, CheckCircleIcon } from "@phosphor-icons/react/ssr";
import type { Route } from "next";
import Link from "next/link";

const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

export default async function DashboardPage() {
  const [
    { authors, autoPublishScheduled, categories, pages, posts, postsThisWeek },
    { entries },
  ] = await Promise.all([
    getOverview(),
    listActivity(DASHBOARD_ACTIVITY_LIMIT),
  ]);

  /**
   * Everything across the CMS that needs a person, not only the blog. Scheduled posts count as work
   * because the schedule may be switched off, in which case they sit at their date until an editor
   * publishes them. Only the two blog filters can be linked: the Blog list is the one screen on
   * this branch.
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
    // A post that will publish itself is not waiting on anyone, so it earns a line here only
    // when the schedule is switched off — or when its date has passed and it still has not gone
    // live, which means something refused it and only a person can say what.
    autoPublishScheduled
      ? posts.overdue > 0 && {
          label: `${plural(posts.overdue, "post")} past its publish date and still not live`,
          href: "/posts?status=SCHEDULED" as Route,
        }
      : posts.scheduled > 0 && {
          label: `${plural(posts.scheduled, "post")} scheduled, waiting to be published by hand`,
          href: "/posts?status=SCHEDULED" as Route,
        },
    pages.drafts > 0 && {
      label: `${plural(pages.drafts, "page")} not published`,
      href: null,
    },
    categories.missingMeta > 0 && {
      label: `${plural(categories.missingMeta, "category")} without a meta title or description`,
      href: null,
    },
    authors.unused > 0 && {
      label: `${plural(authors.unused, "author")} with no posts`,
      href: null,
    },
  ].filter((item) => item !== false);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-bold text-2xl">Dashboard</h1>
        <p className="mt-1 max-w-xl text-foreground/50 text-xs">
          Everything the CMS manages, and what has changed recently.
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

      {/* One card per content section in the sidebar, split by hairlines rather than floated as
          four surfaces: they are one picture of the library, not four unrelated things.
          The hairlines are placed by position rather than with `divide-x`, which only knows DOM
          order: at two columns it draws down the panel edge and nothing between the two rows. */}
      <section
        className={cn(
          PANEL_CLASS,
          "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
          // Every rule names a child, so all the selectors weigh the same and no layer cancels
          // another by accident: stacked they divide by row, two up by row and column, four up
          // by column alone.
          "[&>*:nth-child(n)]:border-border/40 [&>*:not(:last-child)]:border-b",
          "sm:[&>*:nth-child(3)]:border-b-0 sm:[&>*:nth-child(odd)]:border-e",
          "xl:[&>*:nth-child(-n+2)]:border-b-0 xl:[&>*:nth-child(2)]:border-e",
        )}
      >
        <Domain
          href={"/posts" as Route}
          label="Blog"
          lines={[
            `${posts.published} published`,
            `${posts.drafts} ${posts.drafts === 1 ? "draft" : "drafts"} · ${posts.inReview} in review`,
            postsThisWeek > 0
              ? `+${postsThisWeek} added this week`
              : "None added this week",
          ]}
          unit="articles"
          value={posts.total}
        />
        {/* The other three screens are not on this branch yet, and a card that navigates nowhere
            is worse than one that only reports. */}
        <Domain
          label="Page Content"
          lines={[
            `${pages.published} published`,
            `${pages.drafts} ${pages.drafts === 1 ? "draft" : "drafts"}`,
            `${plural(pages.faqs, "FAQ")} across them`,
          ]}
          unit="pages"
          value={pages.total}
        />
        <Domain
          label="Categories"
          lines={[
            `${categories.withLivePosts} with a published post`,
            categories.missingMeta > 0
              ? `${categories.missingMeta} missing meta`
              : "All carry meta",
          ]}
          unit="games"
          value={categories.total}
        />
        <Domain
          label="Authors"
          lines={[
            `${authors.withPosts} with a byline`,
            authors.unused > 0 ? `${authors.unused} never used` : "All in use",
          ]}
          unit="writers"
          value={authors.total}
        />
      </section>

      <section className={cn(PANEL_CLASS, "overflow-hidden")}>
        <header className="flex items-start justify-between gap-4 border-border/40 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold text-[15px] text-foreground">
              Recent activity
            </h2>
            <p className="mt-0.5 max-w-2xl text-[11px] text-foreground/40 leading-relaxed">
              Blog entries name who did it. Pages, categories and authors have
              no such record, so they show when they last changed.
            </p>
          </div>

          <Link
            className="group flex shrink-0 items-center gap-1.5 font-bold text-accent text-xs transition-colors hover:text-accent-hover"
            href={"/activity" as Route}
          >
            View all
            <ArrowRightIcon
              className="transition-transform group-hover:translate-x-0.5"
              size={11}
              weight="bold"
            />
          </Link>
        </header>

        <ActivityList entries={entries} />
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

/// Hover steps up the surface ladder rather than tinting a border. Depth is how this system shows
/// state, and an accent border here would be a second red competing with the View all link.
function Domain({
  href,
  label,
  lines,
  unit,
  value,
}: {
  href?: Route;
  label: string;
  lines: string[];
  unit: string;
  value: number;
}) {
  const content = (
    <>
      <span className="font-semibold text-[11px] text-foreground/45 uppercase tracking-[0.04em]">
        {label}
      </span>

      <span className="mt-2 flex items-baseline gap-1.5">
        <span className="font-semibold text-[2rem] leading-none tabular-nums tracking-[-0.02em]">
          {value}
        </span>
        <span className="text-[11px] text-foreground/40">{unit}</span>
      </span>

      <span className="mt-3 flex flex-col gap-1 border-border/40 border-t pt-3 text-[11px] text-foreground/50">
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
    </>
  );

  const className = "flex flex-col px-5 py-5";

  if (!href) return <div className={className}>{content}</div>;

  return (
    <Link
      className={cn(
        className,
        "transition-colors hover:bg-surface-secondary/50",
      )}
      href={href}
    >
      {content}
    </Link>
  );
}
