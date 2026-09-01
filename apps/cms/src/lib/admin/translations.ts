import { blogPath } from "@bloxswaps/common";
import type { Post, PostTranslation, Prisma } from "@cms/generated/client";
import { ContentStatus, TranslationStatus } from "@cms/generated/client";
import { assertMetaDescriptions } from "@cms/lib/admin/status";
import type { CmsSession } from "@cms/lib/auth/session";
import { BYLINE_INCLUDE } from "@cms/lib/content/posts";
import { revalidatePosts } from "@cms/lib/content/revalidate";
import { prisma } from "@cms/lib/db";

/// Everything the editor screen needs for one post: the post itself, its byline and taxonomy, and
/// every translation — including drafts and unreviewed machine output, which is the work.
export async function getPostForEditor(
  postId: Post["id"],
  /// FAQs come back in the locale being edited only; the other translations are not on this screen.
  locale: PostTranslation["locale"],
) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      authors: BYLINE_INCLUDE,
      category: true,
      tags: true,
      translations: { orderBy: { locale: "asc" } },
      faqs: {
        orderBy: { order: "asc" },
        include: { translations: { where: { locale } } },
      },
    },
  });
  if (!post) return null;

  return { ...post, authors: post.authors.map(({ author }) => author) };
}

export interface TranslationInput {
  slug: PostTranslation["slug"];
  title: PostTranslation["title"];
  excerpt?: PostTranslation["excerpt"];
  body: Prisma.InputJsonValue;
  metaTitle?: PostTranslation["metaTitle"];
  metaDescription?: PostTranslation["metaDescription"];
  faqHeading?: PostTranslation["faqHeading"];
}

/**
 * Writes a translation, snapshotting the previous version first. A slug change on a live post
 * leaves a redirect behind so the old URL keeps resolving.
 *
 * The editor is the human in "human-approved", so a save lands as APPROVED and clears the
 * machine-translated flag — editing DeepL's output makes it the editor's own.
 */
export async function saveTranslation(
  postId: Post["id"],
  locale: PostTranslation["locale"],
  input: TranslationInput,
  session: CmsSession,
) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: { translations: { where: { locale } } },
  });
  if (!post) throw new Error(`Post ${postId} not found`);

  const existing = post.translations[0];
  const isLive = post.status === ContentStatus.PUBLISHED;

  // Saving a translation of a live post publishes it there and then, so the rule that guards a
  // publish has to guard this too — otherwise the check only ever held at the moment of publishing.
  if (isLive)
    await assertMetaDescriptions([
      {
        locale,
        metaDescription: input.metaDescription ?? null,
        status: TranslationStatus.APPROVED,
      },
    ]);

  const translation = await prisma.$transaction(async (tx) => {
    if (existing) {
      await tx.postRevision.create({
        data: {
          postId,
          locale,
          snapshot: JSON.parse(JSON.stringify(existing)),
          createdById: session.userId,
          // Identity lives in another system now, so the name is captured here rather than joined.
          createdByName: session.name,
        },
      });
    }

    // Only for a live post: an unpublished slug was never a URL, so it needs no redirect.
    if (existing && existing.slug !== input.slug && isLive) {
      await tx.redirect.upsert({
        where: { fromPath: blogPath(locale, existing.slug) },
        create: {
          fromPath: blogPath(locale, existing.slug),
          toPath: blogPath(locale, input.slug),
          statusCode: 301,
        },
        update: { toPath: blogPath(locale, input.slug) },
      });
    }

    return tx.postTranslation.upsert({
      where: { postId_locale: { postId, locale } },
      create: {
        postId,
        locale,
        ...input,
        status: TranslationStatus.APPROVED,
        isMachineTranslated: false,
        reviewedById: session.userId,
        reviewedByName: session.name,
        reviewedAt: new Date(),
      },
      update: {
        ...input,
        status: TranslationStatus.APPROVED,
        isMachineTranslated: false,
        reviewedById: session.userId,
        reviewedByName: session.name,
        reviewedAt: new Date(),
      },
    });
  });

  // The old slug is refreshed too, so the page it used to serve starts honouring the redirect
  // rather than continuing to render the post from cache under its previous URL.
  if (isLive) {
    await revalidatePosts(
      existing && existing.slug !== translation.slug
        ? [
            { locale, slug: translation.slug },
            { locale, slug: existing.slug },
          ]
        : [{ locale, slug: translation.slug }],
    );
  }

  return translation;
}
