import { defaultLocale } from "@bloxswaps/common";
import {
  ALLOWED_STATUS_TRANSITIONS,
  DRAFT_SLUG_PREFIX,
} from "@cms/constants/content";
import type { Post, PostTranslation } from "@cms/generated/client";
import { ContentStatus, TranslationStatus } from "@cms/generated/client";
import { revalidatePosts } from "@cms/lib/content/revalidate";
import { getContentSetting } from "@cms/lib/content/settings";
import { prisma } from "@cms/lib/db";

/**
 * Moves a post through the workflow. Every guard here also existed in the API this replaces —
 * they are what stop a half-finished post reaching readers.
 */
export async function updateStatus(
  postId: Post["id"],
  status: Post["status"],
  scheduledFor?: Date | null,
) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: { translations: true, authors: { select: { authorId: true } } },
  });
  if (!post) throw new Error(`Post ${postId} not found`);
  if (post.status === status) return post;

  if (!ALLOWED_STATUS_TRANSITIONS[post.status].some((to) => to === status))
    throw new Error(`Cannot move a post from ${post.status} to ${status}`);

  if (status === ContentStatus.SCHEDULED) {
    if (!scheduledFor) throw new Error("Pick a time to schedule this post for");
    if (scheduledFor.getTime() <= Date.now())
      throw new Error("Scheduled time must be in the future");
  }

  const hasSource = post.translations.some(
    (translation) => translation.locale === defaultLocale,
  );
  if (!hasSource && status !== ContentStatus.DRAFT)
    throw new Error(`This post has no ${defaultLocale} translation to publish`);

  // A draft is created with nothing filled in, so what the old create form demanded upfront is
  // checked here instead — at the only point where it actually matters. The slug is the strict
  // one: a published URL is indexed, and changing it later costs a redirect and its ranking.
  if (status !== ContentStatus.DRAFT) {
    const source = post.translations.find(
      (translation) => translation.locale === defaultLocale,
    );
    if (source?.slug.startsWith(DRAFT_SLUG_PREFIX))
      throw new Error("Give this post a URL before publishing it");
    if (!post.authors.length)
      throw new Error("Add at least one author before publishing");
  }

  // Scheduling too, not only publishing: a scheduled post publishes itself, and refusing it at
  // its date leaves the editor with a post that never goes live and nothing on screen saying why.
  if (status === ContentStatus.PUBLISHED || status === ContentStatus.SCHEDULED)
    await assertMetaDescriptions(post.translations);

  const updated = await prisma.post.update({
    where: { id: postId },
    data: {
      status,
      scheduledFor: status === ContentStatus.SCHEDULED ? scheduledFor : null,
      publishedAt:
        status === ContentStatus.PUBLISHED
          ? (post.publishedAt ?? new Date())
          : post.publishedAt,
    },
    include: { translations: true },
  });

  // Both directions matter: publishing has to make the pages appear, and unpublishing has to make
  // them stop being served from cache.
  if (
    status === ContentStatus.PUBLISHED ||
    post.status === ContentStatus.PUBLISHED
  )
    await revalidatePosts(
      updated.translations
        .filter(
          (translation) => translation.status === TranslationStatus.APPROVED,
        )
        .map((translation) => ({
          locale: translation.locale,
          slug: translation.slug,
        })),
    );

  return updated;
}

/// What the rule needs to judge a translation, so a row about to be written can be checked before
/// it exists.
type MetaCheckable = Pick<
  PostTranslation,
  "locale" | "metaDescription" | "status"
>;

/**
 * The rule holds for anything a reader can reach, not only at the moment a post is published —
 * saving a translation of a live post ships it there and then, so that path calls this too. Gated
 * by a setting, so a team that does not want the check can turn it off rather than work around it.
 */
export async function assertMetaDescriptions(translations: MetaCheckable[]) {
  if (!(await getContentSetting("content.requireMetaDescription"))) return;

  const missing = translations
    .filter(
      (translation) =>
        translation.status === TranslationStatus.APPROVED &&
        !translation.metaDescription?.trim(),
    )
    .map((translation) => translation.locale);

  if (missing.length)
    throw new Error(
      `A published post needs a meta description — missing for ${missing.join(", ")}`,
    );
}
