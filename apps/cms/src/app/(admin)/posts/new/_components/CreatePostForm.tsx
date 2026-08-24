"use client";

import { Field, TextInput } from "@cms/app/(admin)/_components/fields";
import { createPostAction } from "@cms/app/(admin)/posts/new/actions";
import { FIELD_INPUT_CLASS, FIELD_LABEL_CLASS } from "@cms/constants/admin";
import type {
  AdminAuthorOption,
  AdminCategoryOption,
} from "@cms/lib/admin/posts";
import { Button } from "@heroui/react";
import Link from "next/link";
import { useState, useTransition } from "react";

/// What the public site needs before a post can exist: a URL, a headline, a category and a
/// byline. Everything else is added in the editor.
const EMPTY_DOC = { type: "doc", content: [{ type: "paragraph" }] };

const slugify = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export function CreatePostForm({
  authors,
  categories,
}: {
  authors: AdminAuthorOption[];
  categories: AdminCategoryOption[];
}) {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [isSlugEdited, setIsSlugEdited] = useState(false);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [authorIds, setAuthorIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  // The slug follows the title until someone types their own, which is the moment it stops being
  // a convenience and starts being a decision.
  const onTitleChange = (value: string) => {
    setTitle(value);
    if (!isSlugEdited) setSlug(slugify(value));
  };

  const canCreate =
    title.trim() && slug.trim() && categoryId && authorIds.length;

  const create = () =>
    startSaving(async () => {
      setError(null);
      try {
        await createPostAction({
          categoryId,
          authorIds,
          translation: { slug, title, body: EMPTY_DOC },
        });
      } catch (caught) {
        // redirect() throws by design; only real failures should surface.
        const message = (caught as Error).message;
        if (!message.includes("NEXT_REDIRECT")) setError(message);
      }
    });

  return (
    <div className="flex max-w-xl flex-col gap-4">
      <div>
        <h1 className="font-bold text-2xl">New post</h1>
        <p className="mt-1 text-foreground/50 text-xs">
          Starts as an English draft. Translations come after.
        </p>
      </div>

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-danger text-xs">
          {error}
        </p>
      )}

      <Field label="Title">
        <TextInput
          onChange={onTitleChange}
          placeholder="How to trade MM2 knives"
          value={title}
        />
      </Field>

      <Field label="Slug">
        <TextInput
          onChange={(value) => {
            setIsSlugEdited(true);
            setSlug(value);
          }}
          placeholder="how-to-trade-mm2-knives"
          value={slug}
        />
      </Field>

      <Field label="Category">
        <select
          className={FIELD_INPUT_CLASS}
          onChange={(event) => setCategoryId(event.target.value)}
          value={categoryId}
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </Field>

      <div>
        <span className={FIELD_LABEL_CLASS}>
          Byline — first selected is the lead author
        </span>
        <div className="flex flex-col gap-1.5">
          {authors.map((author) => (
            <label
              className="flex items-center gap-2 text-foreground/80 text-xs"
              key={author.id}
            >
              <input
                checked={authorIds.includes(author.id)}
                onChange={(event) =>
                  setAuthorIds((current) =>
                    event.target.checked
                      ? [...current, author.id]
                      : current.filter((id) => id !== author.id),
                  )
                }
                type="checkbox"
              />
              {author.name}
            </label>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button
          className="border border-accent bg-accent text-accent-foreground"
          isDisabled={!canCreate || isSaving}
          onPress={create}
        >
          Create draft
        </Button>
        <Link
          className="text-foreground/60 text-xs hover:text-foreground"
          href="/posts"
        >
          Cancel
        </Link>
      </div>
    </div>
  );
}
