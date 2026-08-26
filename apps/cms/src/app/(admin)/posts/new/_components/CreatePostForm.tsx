"use client";

import { BylinePicker } from "@cms/app/(admin)/_components/BylinePicker";
import {
  Field,
  SelectField,
  TextInput,
} from "@cms/app/(admin)/_components/fields";
import { createPostAction } from "@cms/app/(admin)/posts/new/actions";
import { FIELD_LABEL_CLASS, PANEL_CLASS } from "@cms/constants/admin";
import type { Author, PostTranslation } from "@cms/generated/client";
import type {
  AdminAuthorOption,
  AdminCategoryOption,
} from "@cms/lib/admin/posts";
import { Button, cn } from "@heroui/react";
import { ArrowLeftIcon } from "@phosphor-icons/react";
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
  const [authorIds, setAuthorIds] = useState<Author["id"][]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  // The slug follows the title until someone types their own, which is the moment it stops being
  // a convenience and starts being a decision.
  const onTitleChange = (value: PostTranslation["title"]) => {
    setTitle(value);
    if (!isSlugEdited) setSlug(slugify(value));
  };

  // Named, so the button can say what it is waiting for instead of sitting greyed out.
  const missing = [
    !title.trim() && "a headline",
    !slug.trim() && "a URL",
    !categoryId && "a category",
    !authorIds.length && "a byline",
  ].filter(Boolean) as string[];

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
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!missing.length) create();
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Link
          className="flex items-center gap-1.5 rounded-md border border-border/50 px-2.5 py-1.5 font-bold text-foreground/70 text-xs transition-colors hover:border-accent/40 hover:text-foreground"
          href="/posts"
        >
          <ArrowLeftIcon size={12} weight="bold" />
          Blog
        </Link>
        <div>
          <h1 className="font-bold text-2xl">New post</h1>
          <p className="mt-0.5 text-foreground/50 text-xs">
            Starts as an English draft. Translations come after.
          </p>
        </div>
      </div>

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2.5 text-danger text-xs">
          {error}
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className={cn(PANEL_CLASS, "flex flex-col gap-4 p-5")}>
          <Field label="Headline">
            <TextInput
              onChange={onTitleChange}
              placeholder="How to trade MM2 knives"
              value={title}
            />
          </Field>

          <div>
            <Field label="URL">
              <TextInput
                onChange={(value) => {
                  setIsSlugEdited(true);
                  setSlug(value);
                }}
                placeholder="how-to-trade-mm2-knives"
                value={slug}
              />
            </Field>
            {/* The slug is the one field here that outlives the draft — a published URL only
                changes behind a redirect — so it is shown as the address it becomes. */}
            <p className="mt-1.5 truncate font-mono text-[11px] text-foreground/35">
              bloxswaps.com/blog/
              <span className={cn(slug && "text-foreground/70")}>
                {slug || "…"}
              </span>
            </p>
          </div>

          <Field label="Category">
            <SelectField
              label="Category"
              onChange={setCategoryId}
              options={categories.map((category) => ({
                id: category.id,
                label: category.name,
              }))}
              value={categoryId}
            />
          </Field>

          {/* Inside the panel, not below the grid: the byline column is taller, so an action row
              under both would sit in a hole with the form it belongs to well above it. */}
          <div className="-mx-5 -mb-5 mt-1 flex flex-wrap items-center gap-3 border-border/40 border-t px-5 py-4">
            <Button
              isDisabled={!!missing.length || isSaving}
              type="submit"
              variant="primary"
            >
              {isSaving ? "Creating…" : "Create draft"}
            </Button>
            <Link
              className="rounded-md px-2 py-1.5 text-foreground/60 text-xs transition-colors hover:text-foreground"
              href="/posts"
            >
              Cancel
            </Link>
            {missing.length > 0 && (
              <span className="text-foreground/35 text-xs">
                Still needs{" "}
                {missing.join(", ").replace(/, ([^,]*)$/, " and $1")}.
              </span>
            )}
          </div>
        </section>

        <div className="flex flex-col gap-4">
          <section className={cn(PANEL_CLASS, "flex flex-col gap-3 p-5")}>
            <span className={cn(FIELD_LABEL_CLASS, "mb-0")}>Byline</span>
            <BylinePicker
              authors={authors}
              onChange={setAuthorIds}
              selected={authorIds}
            />
            {authorIds.length > 1 && (
              <p className="text-[11px] text-foreground/35">
                The lead author is whoever was picked first. Change the order in
                the editor.
              </p>
            )}
          </section>

          {/* An editor's first post should not require someone to explain the workflow to them. */}
          <section className={cn(PANEL_CLASS, "flex flex-col gap-2.5 p-5")}>
            <span className={cn(FIELD_LABEL_CLASS, "mb-0")}>What happens</span>
            <Step
              index={1}
              label="Creating opens the editor on the English draft."
            />
            <Step
              index={2}
              label="Publishing queues the machine translations."
            />
            <Step
              index={3}
              label="Each locale goes live once it is approved."
            />
          </section>
        </div>
      </div>
    </form>
  );
}

function Step({ index, label }: { index: number; label: string }) {
  return (
    <span className="flex items-baseline gap-2.5">
      <span className="shrink-0 font-bold text-[11px] text-foreground/30 tabular-nums">
        {index}
      </span>
      <span className="text-[11px] text-foreground/55 leading-relaxed">
        {label}
      </span>
    </span>
  );
}
