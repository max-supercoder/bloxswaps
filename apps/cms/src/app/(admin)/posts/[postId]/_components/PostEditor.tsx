"use client";

import { Button, cn } from "@heroui/react";
import type { Route } from "next";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { Prisma } from "../../../../../../generated/client";
import {
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
} from "../../../../../constants/admin";
import type {
  AdminAuthorOption,
  AdminCategoryOption,
} from "../../../../../lib/admin/posts";
import {
  CharacterCount,
  Field,
  TextArea,
  TextInput,
} from "../../../_components/fields";
import { StatusBadge } from "../../_components/PostTable";
import {
  saveTranslationAction,
  updatePostAction,
  updateStatusAction,
} from "../actions";
import { RichTextEditor } from "./RichTextEditor";

export interface EditorTranslation {
  locale: string;
  slug: string;
  title: string;
  excerpt: string;
  metaTitle: string;
  metaDescription: string;
  body: Prisma.JsonValue;
  lastSaved: string | null;
}

export interface EditorPost {
  id: string;
  status: "DRAFT" | "IN_REVIEW" | "SCHEDULED" | "PUBLISHED";
  categoryId: string;
  authorIds: string[];
  isFeatured: boolean;
  locales: { locale: string; isApproved: boolean }[];
}

// Google truncates around these, so the counters warn rather than hard-limit.
const META_TITLE_LIMIT = 60;
const META_DESCRIPTION_LIMIT = 160;

export function PostEditor({
  authors,
  categories,
  post,
  translation,
}: {
  authors: AdminAuthorOption[];
  categories: AdminCategoryOption[];
  post: EditorPost;
  translation: EditorTranslation;
}) {
  const [form, setForm] = useState(translation);
  const [settings, setSettings] = useState({
    categoryId: post.categoryId,
    authorIds: post.authorIds,
    isFeatured: post.isFeatured,
  });
  const [body, setBody] = useState<Prisma.InputJsonValue>(
    (translation.body as Prisma.InputJsonValue) ?? { type: "doc", content: [] },
  );
  const [error, setError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  const set = (key: keyof EditorTranslation, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const run = (action: () => Promise<void>) =>
    startSaving(async () => {
      setError(null);
      try {
        await action();
      } catch (caught) {
        setError((caught as Error).message);
      }
    });

  const translationInput = () => ({
    slug: form.slug,
    title: form.title,
    excerpt: form.excerpt || null,
    metaTitle: form.metaTitle || null,
    metaDescription: form.metaDescription || null,
    body,
  });

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            className="flex-shrink-0 rounded-md border border-border/50 px-3 py-2 font-bold text-foreground/70 text-xs transition-colors hover:border-accent/70 hover:text-accent"
            href="/posts"
          >
            ← Blog
          </Link>
          <div className="min-w-0">
            <h1 className="truncate font-bold text-lg">
              {form.title || "Untitled"}
            </h1>
            <p className="truncate text-foreground/50 text-xs">
              bloxswaps.com/blog/{form.slug}
              {form.lastSaved && ` · last saved ${form.lastSaved}`}
            </p>
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-2">
          <StatusBadge status={post.status} />
          <Button
            isDisabled={isSaving}
            onPress={() =>
              run(() =>
                saveTranslationAction(post.id, form.locale, translationInput()),
              )
            }
            size="sm"
            variant="ghost"
          >
            Save draft
          </Button>
          <Button
            className="border border-accent bg-accent text-accent-foreground"
            isDisabled={isSaving}
            onPress={() =>
              run(async () => {
                await saveTranslationAction(
                  post.id,
                  form.locale,
                  translationInput(),
                );
                await updateStatusAction(post.id, "PUBLISHED");
              })
            }
            size="sm"
          >
            Publish
          </Button>
        </div>
      </header>

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-danger text-xs">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {post.locales.map(({ locale, isApproved }) => (
          <Link
            className={cn(
              "rounded-md px-2 py-1 font-bold text-[11px] tracking-wide transition-colors",
              locale === form.locale
                ? "bg-accent/15 text-accent"
                : "text-foreground/50 hover:bg-surface/50",
            )}
            href={`/posts/${post.id}?locale=${locale}` as Route}
            key={locale}
          >
            {locale.toUpperCase()}
            {!isApproved && <span className="ml-1 text-warning">•</span>}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex min-w-0 flex-col gap-3">
          <Field label="Title">
            <TextInput
              onChange={(value) => set("title", value)}
              placeholder="Post title"
              value={form.title}
            />
          </Field>

          <Field label="Slug">
            <TextInput
              onChange={(value) => set("slug", value)}
              placeholder="post-slug"
              value={form.slug}
            />
          </Field>

          <RichTextEditor body={translation.body} onChange={setBody} />
        </div>

        <aside className="flex flex-col gap-4 rounded-md border border-border/30 bg-overlay p-4">
          <Field label="Category">
            <select
              className={FIELD_INPUT_CLASS}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  categoryId: event.target.value,
                }))
              }
              value={settings.categoryId}
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.game}
                </option>
              ))}
            </select>
          </Field>

          <div>
            <span className={FIELD_LABEL_CLASS}>Byline</span>
            <div className="flex flex-col gap-1.5">
              {authors.map((author) => (
                <label
                  className="flex items-center gap-2 text-foreground/80 text-xs"
                  key={author.id}
                >
                  <input
                    checked={settings.authorIds.includes(author.id)}
                    onChange={(event) =>
                      setSettings((current) => ({
                        ...current,
                        authorIds: event.target.checked
                          ? [...current.authorIds, author.id]
                          : current.authorIds.filter((id) => id !== author.id),
                      }))
                    }
                    type="checkbox"
                  />
                  {author.name}
                </label>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-foreground/80 text-xs">
            <input
              checked={settings.isFeatured}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  isFeatured: event.target.checked,
                }))
              }
              type="checkbox"
            />
            Featured on the blog index
          </label>

          <Button
            isDisabled={isSaving}
            onPress={() => run(() => updatePostAction(post.id, settings))}
            size="sm"
            variant="ghost"
          >
            Save settings
          </Button>

          <Field label="Excerpt">
            <TextArea
              onChange={(value) => set("excerpt", value)}
              placeholder="Card summary"
              value={form.excerpt}
            />
          </Field>

          <Field
            label="Meta title"
            trailing={
              <CharacterCount
                length={form.metaTitle.length}
                max={META_TITLE_LIMIT}
              />
            }
          >
            <TextInput
              onChange={(value) => set("metaTitle", value)}
              placeholder="Search result title"
              value={form.metaTitle}
            />
          </Field>

          <Field
            label="Meta description"
            trailing={
              <CharacterCount
                length={form.metaDescription.length}
                max={META_DESCRIPTION_LIMIT}
              />
            }
          >
            <TextArea
              onChange={(value) => set("metaDescription", value)}
              placeholder="Search result snippet"
              rows={4}
              value={form.metaDescription}
            />
          </Field>
        </aside>
      </div>
    </div>
  );
}
