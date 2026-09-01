import { defaultLocale } from "@bloxswaps/common";
import { toEditorFaqs } from "@cms/lib/admin/faqs";
import { formatDate } from "@cms/lib/admin/format";
import {
  isOverdue,
  listAuthorOptions,
  listCategoryOptions,
  listLocaleOptions,
  listTagOptions,
} from "@cms/lib/admin/posts";
import { getPostForEditor } from "@cms/lib/admin/translations";
import { notFound } from "next/navigation";
import {
  type EditorPost,
  type EditorTranslation,
  PostEditor,
} from "./_components/PostEditor";

interface EditorPageProps {
  params: Promise<{ postId: string }>;
  searchParams: Promise<{ locale?: string }>;
}

export default async function EditorPage({
  params,
  searchParams,
}: EditorPageProps) {
  const [{ postId }, { locale }] = await Promise.all([params, searchParams]);
  const target = locale ?? defaultLocale;

  const [post, authors, categories, allLocales, tags] = await Promise.all([
    getPostForEditor(postId, target),
    listAuthorOptions(),
    listCategoryOptions(),
    listLocaleOptions(),
    listTagOptions(),
  ]);
  if (!post) notFound();

  const existing = post.translations.find(
    (translation) => translation.locale === target,
  );

  const editorPost: EditorPost = {
    id: post.id,
    status: post.status,
    categoryId: post.categoryId,
    authorIds: post.authors.map((author) => author.id),
    isFeatured: post.isFeatured,
    tagIds: post.tags.map((tag) => tag.id),
    // `datetime-local` wants `YYYY-MM-DDTHH:mm`, which is what an ISO string is minus the zone.
    isOverdue: isOverdue(post),
    scheduledFor: post.scheduledFor
      ? post.scheduledFor.toISOString().slice(0, 16)
      : null,
    featuredImageUrl: post.featuredImageUrl ?? "",
    featuredImageAlt: post.featuredImageAlt ?? "",
    // Every locale the library uses, not only the ones this post has — an editor needs to see
    // what is missing as much as what exists.
    locales: allLocales.map((code) => {
      const translation = post.translations.find((row) => row.locale === code);

      return {
        locale: code,
        status: translation?.status ?? null,
        isSource: code === defaultLocale,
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
    faqHeading: existing?.faqHeading ?? "",
    body: existing?.body ?? { type: "doc", content: [{ type: "paragraph" }] },
    isMachineTranslated: existing?.isMachineTranslated ?? false,
    lastSaved: existing ? formatDate(existing.updatedAt) : null,
  };

  return (
    <PostEditor
      authors={authors}
      categories={categories}
      faqs={toEditorFaqs(post.faqs)}
      // Switching locale re-renders this page with a different translation, but the editor holds
      // its fields and its Tiptap document in state seeded once from these props. Keying on the
      // locale remounts it instead, so the initialisers run again against the new translation.
      key={translation.locale}
      post={editorPost}
      tags={tags}
      translation={translation}
    />
  );
}
