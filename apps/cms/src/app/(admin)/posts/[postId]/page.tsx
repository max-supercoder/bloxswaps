import { notFound } from "next/navigation";
import {
  listAuthorOptions,
  listCategoryOptions,
  listLocaleOptions,
} from "../../../../lib/admin/posts";
import { getPostForEditor } from "../../../../lib/admin/translations";
import {
  type EditorPost,
  type EditorTranslation,
  PostEditor,
} from "./_components/PostEditor";

const SOURCE_LOCALE = "en";

interface EditorPageProps {
  params: Promise<{ postId: string }>;
  searchParams: Promise<{ locale?: string }>;
}

export default async function EditorPage({
  params,
  searchParams,
}: EditorPageProps) {
  const [{ postId }, { locale }] = await Promise.all([params, searchParams]);

  const [post, authors, categories, allLocales] = await Promise.all([
    getPostForEditor(postId),
    listAuthorOptions(),
    listCategoryOptions(),
    listLocaleOptions(),
  ]);
  if (!post) notFound();

  const target = locale ?? SOURCE_LOCALE;
  const existing = post.translations.find(
    (translation) => translation.locale === target,
  );

  const editorPost: EditorPost = {
    id: post.id,
    status: post.status,
    categoryId: post.categoryId,
    authorIds: post.authors.map((author) => author.id),
    isFeatured: post.isFeatured,
    featuredImageUrl: post.featuredImageUrl ?? "",
    featuredImageAlt: post.featuredImageAlt ?? "",
    // Every locale the library uses, not only the ones this post has — an editor needs to see
    // what is missing as much as what exists.
    locales: allLocales.map((code) => {
      const translation = post.translations.find((row) => row.locale === code);

      return {
        locale: code,
        status: translation?.status ?? null,
        isSource: code === SOURCE_LOCALE,
      };
    }),
  };

  // A locale with no row yet is a blank translation rather than a 404 — writing one is how it
  // gets created.
  const translation: EditorTranslation = {
    locale: target,
    slug: existing?.slug ?? "",
    title: existing?.title ?? "",
    excerpt: existing?.excerpt ?? "",
    metaTitle: existing?.metaTitle ?? "",
    metaDescription: existing?.metaDescription ?? "",
    body: existing?.body ?? { type: "doc", content: [{ type: "paragraph" }] },
    isMachineTranslated: existing?.isMachineTranslated ?? false,
    lastSaved: existing
      ? new Intl.DateTimeFormat("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }).format(existing.updatedAt)
      : null,
  };

  return (
    <PostEditor
      authors={authors}
      categories={categories}
      post={editorPost}
      translation={translation}
    />
  );
}
