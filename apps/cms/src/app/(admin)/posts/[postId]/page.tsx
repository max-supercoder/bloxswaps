import { notFound } from "next/navigation";
import {
  listAuthorOptions,
  listCategoryOptions,
} from "../../../../lib/admin/posts";
import { getPostForEditor } from "../../../../lib/admin/translations";
import {
  type EditorPost,
  type EditorTranslation,
  PostEditor,
} from "./_components/PostEditor";

const DEFAULT_LOCALE = "en";

const formatDate = (value: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);

interface EditorPageProps {
  params: Promise<{ postId: string }>;
  searchParams: Promise<{ locale?: string }>;
}

export default async function EditorPage({
  params,
  searchParams,
}: EditorPageProps) {
  const [{ postId }, { locale }] = await Promise.all([params, searchParams]);

  const [post, authors, categories] = await Promise.all([
    getPostForEditor(postId),
    listAuthorOptions(),
    listCategoryOptions(),
  ]);
  if (!post) notFound();

  const target = locale ?? DEFAULT_LOCALE;
  const existing = post.translations.find(
    (translation) => translation.locale === target,
  );

  const editorPost: EditorPost = {
    id: post.id,
    status: post.status,
    categoryId: post.categoryId,
    authorIds: post.authors.map((author) => author.id),
    isFeatured: post.isFeatured,
    locales: post.translations.map((translation) => ({
      locale: translation.locale,
      isApproved: translation.status === "APPROVED",
    })),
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
    lastSaved: existing ? formatDate(existing.updatedAt) : null,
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
