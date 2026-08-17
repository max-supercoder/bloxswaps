"use client";

import type { ContentOverviewResponseDto } from "@bloxswaps/dto";
import { Card, Spinner } from "@heroui/react";
import { useContentOverviewQuery } from "@web/src/hooks/admin/useContentQueries";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import { adminRoute } from "../../routes";

// Rounded to the nearest whole percent — the tile has no room for decimals and nobody reads them.
const percentOf = (part: number, total: number) =>
  total === 0 ? 0 : Math.round((part / total) * 100);

function StatTile({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint: string;
}) {
  return (
    <Card className="border border-border/30 bg-overlay p-4">
      <div className="text-[11px] font-bold uppercase tracking-wide text-white/50">
        {label}
      </div>
      <div className="mt-1 font-bold text-3xl text-white tabular-nums">
        {value}
      </div>
      <div className="mt-1 text-[11px] text-white/40">{hint}</div>
    </Card>
  );
}

function ActivityRow({
  entry,
  onOpen,
}: {
  entry: ContentOverviewResponseDto["recentActivity"][number];
  onOpen: () => void;
}) {
  return (
    <button
      className="flex w-full items-center gap-3 border-b border-border/20 py-2.5 text-left last:border-b-0 hover:bg-surface/30"
      type="button"
      onClick={onOpen}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
      <span className="min-w-0 flex-1 truncate text-xs text-white/80">
        <span className="font-semibold text-white">
          {entry.actor ?? "A script"}
        </span>{" "}
        edited <span className="font-semibold text-white">{entry.title}</span>{" "}
        <span className="text-white/40">({entry.locale.toUpperCase()})</span>
      </span>
      <span className="shrink-0 text-[11px] text-white/40">
        {new Date(entry.createdAt).toLocaleString()}
      </span>
    </button>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const { data: overview, isPending } = useContentOverviewQuery();

  if (isPending)
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );

  if (!overview)
    return (
      <Card className="border border-border/30 bg-overlay py-10 text-center text-sm text-white/50">
        Content overview unavailable.
      </Card>
    );

  const awaitingReview = overview.inReviewPosts;

  return (
    <motion.div
      animate="show"
      className="flex flex-col gap-4"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <motion.div
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        variants={ADMIN_ANIMATION_VARIANTS.cardLift}
      >
        <StatTile
          hint={`+${overview.postsThisWeek} this week`}
          label="Total articles"
          value={overview.totalPosts}
        />
        <StatTile
          hint={`${percentOf(overview.publishedPosts, overview.totalPosts)}% of all articles`}
          label="Published"
          value={overview.publishedPosts}
        />
        <StatTile
          hint={
            awaitingReview > 0
              ? `${awaitingReview} awaiting review`
              : "None awaiting review"
          }
          label="Drafts"
          value={overview.draftPosts}
        />
        <StatTile
          hint={`Across ${overview.totalCategories} games`}
          label="Pages managed"
          value={overview.totalPages}
        />
      </motion.div>

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/30 bg-overlay p-4">
          <div className="mb-1 flex items-baseline justify-between">
            <span className="text-sm font-semibold text-white">
              Recent activity
            </span>
            <span className="text-[11px] text-white/40">
              {overview.scheduledPosts} scheduled ·{" "}
              {overview.translatedLocales.length} locales live
            </span>
          </div>
          {/* Revisions are the only record of who touched what, and one is written on every
              translation save — so this is an edit log, not a full publish/delete audit trail. */}
          <div className="mb-3 text-[11px] text-white/30">
            Latest edits across every post and locale
          </div>

          {overview.recentActivity.length === 0 ? (
            <div className="py-6 text-center text-xs text-white/40">
              No edits recorded yet.
            </div>
          ) : (
            overview.recentActivity.map((entry) => (
              <ActivityRow
                key={entry.id}
                entry={entry}
                onOpen={() =>
                  router.push(adminRoute(`/admin/blog/${entry.postId}`))
                }
              />
            ))
          )}
        </Card>
      </motion.div>
    </motion.div>
  );
}
