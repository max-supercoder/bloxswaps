"use client";

import { defaultLocale, slugifyName } from "@bloxswaps/common";
import type { Author, Category, PostTranslation } from "@bloxswaps/database";
import {
  Button,
  Card,
  cn,
  ListBox,
  Select,
  Spinner,
  toast,
} from "@heroui/react";
import { CaretLeftIcon } from "@phosphor-icons/react";
import {
  useAuthorsQuery,
  useCategoriesQuery,
  useCreatePost,
} from "@web/src/hooks/admin/useContentQueries";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EMPTY_DOC } from "./constants";

const INPUT =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2 text-xs text-white placeholder:text-gray-500/70 outline-none transition-colors focus:border-accent/70";
const LABEL =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-white/50";
const SELECT_TRIGGER =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2 text-xs text-white outline-none transition-colors focus:border-accent/70";
const SELECT_POPOVER =
  "rounded-md border border-border/50 bg-overlay text-white";

/**
 * Creates the post and its English source translation, then hands over to the editor. Only the
 * fields the API requires are asked for here — everything else is edited once the post exists.
 */
export default function CreatePost() {
  const router = useRouter();
  const { data: authors, isPending: authorsPending } = useAuthorsQuery();
  const { data: categories, isPending: categoriesPending } =
    useCategoriesQuery();
  const createPost = useCreatePost();

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [authorId, setAuthorId] = useState<Author["id"]>("");
  const [categoryId, setCategoryId] = useState<Category["id"]>("");

  // An untouched slug tracks the title; once the editor types one it stops being overwritten.
  const [isSlugEdited, setIsSlugEdited] = useState(false);
  const effectiveSlug: PostTranslation["slug"] = isSlugEdited
    ? slug
    : slugifyName(title);

  if (authorsPending || categoriesPending)
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );

  const hasPrerequisites = Boolean(authors?.length && categories?.length);
  const canSubmit = Boolean(
    title.trim() && effectiveSlug && authorId && categoryId,
  );

  const onCreate = async () => {
    try {
      const post = await createPost.mutateAsync({
        authorId,
        categoryId,
        translation: {
          locale: defaultLocale,
          slug: effectiveSlug,
          title: title.trim(),
          body: EMPTY_DOC,
        },
      });
      toast.success("Post created");
      router.push(`/admin/blog/${post.id}`);
    } catch (error) {
      toast.danger((error as Error).message);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Button
          size="sm"
          variant="ghost"
          onPress={() => router.push("/admin/blog")}
        >
          <CaretLeftIcon size={14} weight="bold" />
          Blog
        </Button>
        <div className="font-semibold text-white">New post</div>
      </div>

      <Card className="max-w-xl border border-border/30 bg-overlay p-4">
        {hasPrerequisites ? (
          <>
            <div className="mb-4 text-[11px] text-white/40">
              This creates the {defaultLocale.toUpperCase()} source. Other
              locales are translated from it in the editor.
            </div>

            <label className={LABEL} htmlFor="new-post-title">
              Title
            </label>
            <input
              className={cn(INPUT, "mb-3")}
              id="new-post-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />

            <label className={LABEL} htmlFor="new-post-slug">
              Slug
            </label>
            <input
              className={cn(INPUT, "mb-1 font-mono")}
              id="new-post-slug"
              value={effectiveSlug}
              onChange={(event) => {
                setIsSlugEdited(true);
                setSlug(event.target.value);
              }}
            />
            <div className="mb-3 text-[11px] text-white/30">
              /blog/{effectiveSlug || "…"}
            </div>

            <span className={LABEL}>Author</span>
            <Select
              aria-label="Author"
              className="mb-3 w-full"
              value={authorId}
              onChange={(next) => setAuthorId(next as Author["id"])}
            >
              <Select.Trigger className={SELECT_TRIGGER}>
                <Select.Value>
                  {({ selectedText }) => selectedText ?? "Choose an author"}
                </Select.Value>
                <Select.Indicator className="text-gray-500" />
              </Select.Trigger>
              <Select.Popover className={SELECT_POPOVER}>
                <ListBox>
                  {(authors ?? []).map((author) => (
                    <ListBox.Item
                      key={author.id}
                      id={author.id}
                      textValue={author.name}
                    >
                      {author.name}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>

            <span className={LABEL}>Category</span>
            <Select
              aria-label="Category"
              className="mb-5 w-full"
              value={categoryId}
              onChange={(next) => setCategoryId(next as Category["id"])}
            >
              <Select.Trigger className={SELECT_TRIGGER}>
                <Select.Value>
                  {({ selectedText }) => selectedText ?? "Choose a category"}
                </Select.Value>
                <Select.Indicator className="text-gray-500" />
              </Select.Trigger>
              <Select.Popover className={SELECT_POPOVER}>
                <ListBox>
                  {(categories ?? []).map((category) => (
                    <ListBox.Item
                      key={category.id}
                      id={category.id}
                      textValue={category.game}
                    >
                      {category.game}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>

            <Button
              className="bg-btn-grad border border-accent text-white"
              isDisabled={!canSubmit}
              isPending={createPost.isPending}
              onPress={onCreate}
            >
              Create post
            </Button>
          </>
        ) : (
          // A post cannot exist without both, and the API rejects the create outright, so this
          // says which one is missing instead of letting the form fail on submit.
          <div className="text-xs text-white/60">
            Add at least one{" "}
            {!authors?.length && (
              <button
                className="font-semibold text-accent hover:underline"
                type="button"
                onClick={() => router.push("/admin/authors")}
              >
                author
              </button>
            )}
            {!authors?.length && !categories?.length && " and one "}
            {!categories?.length && (
              <button
                className="font-semibold text-accent hover:underline"
                type="button"
                onClick={() => router.push("/admin/categories")}
              >
                category
              </button>
            )}{" "}
            before creating a post.
          </div>
        )}
      </Card>
    </div>
  );
}
