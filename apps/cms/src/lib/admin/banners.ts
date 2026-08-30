import { defaultLocale } from "@bloxswaps/common";
import type { Banner, Post } from "@cms/generated/client";
import { ContentStatus, TranslationStatus } from "@cms/generated/client";
import { revalidatePosts } from "@cms/lib/content/revalidate";
import { prisma } from "@cms/lib/db";

/// The posts a banner runs in, named the way the picker shows them. The source title is the one
/// an editor recognises, the same one the Blog list prints.
const POSTS_INCLUDE = {
  select: {
    id: true,
    translations: {
      where: { locale: defaultLocale },
      select: { title: true },
    },
  },
} as const;

export const listBanners = () =>
  prisma.banner.findMany({
    orderBy: { createdAt: "desc" },
    include: { posts: POSTS_INCLUDE },
  });

export type AdminBanner = Awaited<ReturnType<typeof listBanners>>[number];

export interface BannerInput {
  anchorText: Banner["anchorText"];
  linkUrl: Banner["linkUrl"];
  imageUrl: Banner["imageUrl"];
  heading: Banner["heading"];
  body: Banner["body"];
  postIds: Post["id"][];
}

/**
 * Searched rather than listed: there are hundreds of posts and this is a picker. Matching on the
 * source title alone, because that is the string the editor is typing from — a translated title
 * would return a post they cannot recognise in the results.
 */
export async function searchPostsForBanner(term: string) {
  const posts = await prisma.post.findMany({
    where: {
      translations: {
        some: {
          locale: defaultLocale,
          title: { contains: term, mode: "insensitive" },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 8,
    ...POSTS_INCLUDE,
  });

  return posts.map((post) => ({
    id: post.id,
    title: post.translations[0]?.title ?? "Untitled",
  }));
}

/// Every post the banner runs in prints it, so all of them go stale at once — both the posts it
/// now runs in and the ones it was just taken out of.
async function revalidateBannerPosts(postIds: Post["id"][]) {
  if (!postIds.length) return;

  const targets = await prisma.postTranslation.findMany({
    where: {
      postId: { in: postIds },
      status: TranslationStatus.APPROVED,
      post: { status: ContentStatus.PUBLISHED },
    },
    select: { locale: true, slug: true },
  });

  await revalidatePosts(targets);
}

export async function createBanner(input: BannerInput) {
  const { postIds, ...fields } = input;
  const banner = await prisma.banner.create({
    data: { ...fields, posts: { connect: postIds.map((id) => ({ id })) } },
    include: { posts: POSTS_INCLUDE },
  });
  await revalidateBannerPosts(postIds);

  return banner;
}

export async function updateBanner(bannerId: Banner["id"], input: BannerInput) {
  const before = await prisma.banner.findUnique({
    where: { id: bannerId },
    select: { posts: { select: { id: true } } },
  });
  if (!before) throw new Error(`Banner ${bannerId} not found`);

  const { postIds, ...fields } = input;
  const banner = await prisma.banner.update({
    where: { id: bannerId },
    // `set` rather than connect: the picker sends the whole list, so anything absent was removed.
    data: { ...fields, posts: { set: postIds.map((id) => ({ id })) } },
    include: { posts: POSTS_INCLUDE },
  });

  // The union, not the new list: a post the banner was pulled out of has to lose it as well.
  await revalidateBannerPosts([
    ...new Set([...postIds, ...before.posts.map((post) => post.id)]),
  ]);

  return banner;
}

export async function deleteBanner(bannerId: Banner["id"]) {
  const banner = await prisma.banner.delete({
    where: { id: bannerId },
    include: { posts: { select: { id: true } } },
  });
  await revalidateBannerPosts(banner.posts.map((post) => post.id));

  return banner;
}
