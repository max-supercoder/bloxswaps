import { defaultLocale } from "@bloxswaps/common";
import {
  ACTIVITY_COLLAPSE_MS,
  ACTIVITY_MIN_PER_KIND,
  ACTIVITY_PAGE_LIMIT,
} from "@cms/constants/content";
import type {
  ActivityLog,
  PostRevision,
  PostTranslation,
} from "@cms/generated/client";
import { ActivityAction, ActivitySubject } from "@cms/generated/client";
import {
  formatDateTime,
  formatRelative,
  localeName,
} from "@cms/lib/admin/format";
import type { CmsSession } from "@cms/lib/auth/session";
import { prisma } from "@cms/lib/db";

/// Which content area an entry belongs to. Drives the chip on the row, nothing else.
const ACTIVITY_KINDS = [
  "post",
  "page",
  "category",
  "author",
  "banner",
  "setting",
] as const;

export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export interface ActivityEntry {
  id: string;
  kind: ActivityKind;
  actor: ActivityLog["actorName"];
  /// The middle of the sentence: what was done, and to which copy.
  verb: string;
  target: string;
  /// How long ago, and the exact stamp behind it as a tooltip.
  at: string;
  exact: string;
  /// Sort key, dropped before render.
  time: number;
  href: string;
}

/**
 * What each action reads as. The model uses an enum rather than free text so that adding an action
 * fails to compile here until it has been given words.
 */
const ACTION_VERBS: Record<ActivityAction, string> = {
  [ActivityAction.CREATED]: "created",
  [ActivityAction.DELETED]: "deleted",
  [ActivityAction.DISABLED]: "disabled",
  [ActivityAction.EDITED]: "edited",
  [ActivityAction.ENABLED]: "enabled",
  [ActivityAction.PUBLISHED]: "published",
  [ActivityAction.SCHEDULED]: "scheduled",
  [ActivityAction.SUBMITTED]: "sent for review",
  [ActivityAction.UNPUBLISHED]: "unpublished",
};

const SUBJECT_KINDS: Record<ActivitySubject, ActivityKind> = {
  [ActivitySubject.AUTHOR]: "author",
  [ActivitySubject.BANNER]: "banner",
  [ActivitySubject.CATEGORY]: "category",
  // A FAQ belongs to a page, and an editor reaches it through Page Content.
  [ActivitySubject.FAQ]: "page",
  [ActivitySubject.PAGE]: "page",
  [ActivitySubject.POST]: "post",
  [ActivitySubject.SETTING]: "setting",
  // Tags are assigned from the post editor, so they read as blog work.
  [ActivitySubject.TAG]: "post",
};

/// Named in the sentence so a row says what kind of thing was acted on, not only its name.
const SUBJECT_NOUNS: Record<ActivitySubject, string> = {
  [ActivitySubject.AUTHOR]: "the author",
  [ActivitySubject.BANNER]: "the banner",
  [ActivitySubject.CATEGORY]: "the category",
  [ActivitySubject.FAQ]: "the FAQ on",
  [ActivitySubject.PAGE]: "the page",
  [ActivitySubject.POST]: "the post",
  [ActivitySubject.SETTING]: "the setting",
  [ActivitySubject.TAG]: "the tag",
};

/**
 * Where a row goes when clicked. Only a post has a screen of its own; everything else is edited
 * from its list, so the list is the closest thing to the subject.
 */
const SUBJECT_SCREENS: Record<ActivitySubject, string> = {
  [ActivitySubject.AUTHOR]: "/authors",
  [ActivitySubject.BANNER]: "/banners",
  [ActivitySubject.CATEGORY]: "/categories",
  [ActivitySubject.FAQ]: "/pages",
  [ActivitySubject.PAGE]: "/pages",
  [ActivitySubject.POST]: "/posts",
  [ActivitySubject.SETTING]: "/settings",
  [ActivitySubject.TAG]: "/tags",
};

/// Matches the sidebar's vocabulary, so an entry and the section it belongs to are named the same.
export const ACTIVITY_KIND_LABELS: Record<ActivityKind, string> = {
  author: "Author",
  banner: "Banner",
  category: "Category",
  page: "Page",
  post: "Blog",
  setting: "Settings",
};

/**
 * The source locale is what everything else is translated from, so it is copy rather than a
 * translation. "The English translation" of an English original reads as a mistake.
 */
const copyIn = (locale: PostTranslation["locale"]) =>
  `the ${localeName(locale)} ${locale === defaultLocale ? "copy" : "translation"}`;

const stamp = (value: Date) => ({
  at: formatRelative(value),
  exact: formatDateTime(value),
  time: value.getTime(),
});

/**
 * Records one thing a person did.
 *
 * Called from the server actions rather than from the query helpers below them: the action layer is
 * where a signed-in person exists, and it is the layer that knows what the click meant, since
 * `updateStatus` cannot tell publishing from unpublishing on its own.
 *
 * Every field is denormalised, which is what the model is for. Identity lives at the access proxy
 * rather than in a table this database can join, and the subject may be deleted later, so an entry
 * keeps the actor and the label as they read at the time.
 *
 * A failed write must never fail the edit it describes. The content is already committed, and a
 * missing line in the feed is a far smaller loss than a save that appears to have failed.
 */
/// How the feed names the CMS acting on its own, so a sentence still has a subject.
const AUTOMATED_ACTOR = "The schedule";

export async function recordActivity(
  /// Null where the CMS acted on its own — the schedule publishing a post nobody was watching.
  session: CmsSession | null,
  entry: {
    action: ActivityLog["action"];
    subject: ActivityLog["subject"];
    subjectId?: ActivityLog["subjectId"];
    /// How the subject read at the time — a post title, a page path, an author's name.
    label: ActivityLog["label"];
    /// Only for work that landed on one copy, so the feed can name the language.
    locale?: ActivityLog["locale"];
  },
) {
  try {
    await prisma.activityLog.create({
      data: {
        actorId: session?.userId ?? null,
        actorName: session?.name ?? AUTOMATED_ACTOR,
        action: entry.action,
        subject: entry.subject,
        subjectId: entry.subjectId ?? null,
        label: entry.label,
        locale: entry.locale ?? null,
      },
    });
  } catch (error) {
    console.error(`Failed to record activity: ${(error as Error).message}`);
  }
}

/**
 * One act per line. Saving a post writes two rows, because the copy and the post-level fields go
 * through separate calls, and an editor who presses save twice has still only done one thing.
 * Identical acts on the same subject inside the window become one entry, keeping whichever says
 * the most: an entry naming the locale beats one that does not.
 */
function collapse(logs: ActivityLog[]) {
  const kept: ActivityLog[] = [];

  for (const log of logs) {
    const twin = kept.find(
      (candidate) =>
        candidate.actorId === log.actorId &&
        candidate.action === log.action &&
        candidate.subject === log.subject &&
        candidate.subjectId === log.subjectId &&
        candidate.createdAt.getTime() - log.createdAt.getTime() <
          ACTIVITY_COLLAPSE_MS,
    );

    if (!twin) kept.push(log);
    else if (log.locale && !twin.locale) kept[kept.indexOf(twin)] = log;
  }

  return kept;
}

const toEntry = (log: ActivityLog): ActivityEntry => ({
  id: `log-${log.id}`,
  kind: SUBJECT_KINDS[log.subject],
  actor: log.actorName,
  verb: log.locale
    ? `${ACTION_VERBS[log.action]} ${copyIn(log.locale)} of`
    : `${ACTION_VERBS[log.action]} ${SUBJECT_NOUNS[log.subject]}`,
  target: log.label,
  // A live post has a page of its own. A deleted one no longer does, so it falls back to the list
  // like every other subject.
  href:
    log.subject === ActivitySubject.POST &&
    log.subjectId &&
    log.action !== ActivityAction.DELETED
      ? `/posts/${log.subjectId}${log.locale ? `?locale=${log.locale}` : ""}`
      : SUBJECT_SCREENS[log.subject],
  ...stamp(log.createdAt),
});

/// The snapshot holds the `PostTranslation` row as it was immediately *before* the write, so the
/// title is the one the editor saw, not whatever it has since been renamed to.
interface RevisionSnapshot {
  title?: unknown;
}

const snapshotTitle = (revision: PostRevision) => {
  const snapshot = revision.snapshot as RevisionSnapshot;

  return typeof snapshot?.title === "string" ? snapshot.title : "Untitled";
};

/**
 * Everything people have done in the CMS, newest first.
 *
 * `ActivityLog` is the record. It only knows what happened after it existed, so anything older is
 * reconstructed from the two tables that kept an actor before it did: post revisions and
 * translation approvals.
 *
 * One save writes all three — a revision, an approval stamp and a log entry — so the older two are
 * read only where the log has nothing to say about that same save. That is a check against the log
 * rather than a cutover time, because the revision lands milliseconds *before* the entry describing
 * it and any boundary would sit between them.
 */
export async function listActivity(limit: number = ACTIVITY_PAGE_LIMIT) {
  const [logs, revisions, approvals] = await Promise.all([
    prisma.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    prisma.postRevision.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    prisma.postTranslation.findMany({
      where: { reviewedAt: { not: null } },
      orderBy: { reviewedAt: "desc" },
      take: limit,
      select: {
        id: true,
        postId: true,
        locale: true,
        title: true,
        reviewedByName: true,
        reviewedAt: true,
      },
    }),
  ]);

  /// Whether the log already carries the save this older record came from.
  const isLogged = (
    postId: ActivityLog["subjectId"],
    locale: ActivityLog["locale"],
    at: Date,
  ) =>
    logs.some(
      (log) =>
        log.subjectId === postId &&
        log.locale === locale &&
        Math.abs(log.createdAt.getTime() - at.getTime()) < ACTIVITY_COLLAPSE_MS,
    );

  const everything: ActivityEntry[] = [
    ...collapse(logs).map(toEntry),
    ...revisions
      .filter(
        (revision) =>
          !isLogged(revision.postId, revision.locale, revision.createdAt),
      )
      .map(
        (revision): ActivityEntry => ({
          id: `revision-${revision.id}`,
          kind: "post",
          // The Contentful migration wrote revisions with nobody against them.
          actor: revision.createdByName ?? "A script",
          verb: `edited ${copyIn(revision.locale)} of`,
          target: snapshotTitle(revision),
          href: `/posts/${revision.postId}?locale=${revision.locale}`,
          ...stamp(revision.createdAt),
        }),
      ),
    ...approvals
      .filter(
        (approval) =>
          !isLogged(
            approval.postId,
            approval.locale,
            approval.reviewedAt as NonNullable<PostTranslation["reviewedAt"]>,
          ),
      )
      .map(
        (approval): ActivityEntry => ({
          id: `approval-${approval.id}`,
          kind: "post",
          actor: approval.reviewedByName ?? "A script",
          verb: `approved ${copyIn(approval.locale)} of`,
          target: approval.title,
          href: `/posts/${approval.postId}?locale=${approval.locale}`,
          // Filtered on above, so the column is non-null here whatever the type says.
          ...stamp(
            approval.reviewedAt as NonNullable<PostTranslation["reviewedAt"]>,
          ),
        }),
      ),
  ];

  const newest = (entries: ActivityEntry[]) =>
    entries.sort((a, b) => b.time - a.time);

  // Without a floor the busiest area takes every slot, and the feed stops being an overview.
  const areas = ACTIVITY_KINDS.map((kind) =>
    newest(everything.filter((entry) => entry.kind === kind)),
  );
  const floor = areas.flatMap((entries) =>
    entries.slice(0, ACTIVITY_MIN_PER_KIND),
  );
  const rest = newest(
    areas.flatMap((entries) => entries.slice(ACTIVITY_MIN_PER_KIND)),
  ).slice(0, Math.max(0, limit - floor.length));

  return {
    entries: newest([...floor, ...rest]),
    /// True when the cut dropped something, so a screen can say the list is not the whole story.
    isTruncated: everything.length > limit,
  };
}
