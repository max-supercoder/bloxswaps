"use client";

import { Button, Chip, Input, Label, TextArea, TextField } from "@heroui/react";
import type { Route } from "next";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { Prisma } from "../../../../../../generated/client";
import { saveTranslationAction, updateStatusAction } from "../actions";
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
  category: string;
  byline: string;
  isFeatured: boolean;
  locales: { locale: string; isApproved: boolean }[];
}

const STATUS_COLOR = {
  DRAFT: "default",
  IN_REVIEW: "warning",
  SCHEDULED: "accent",
  PUBLISHED: "success",
} as const;

// Google truncates around these, so the counters turn amber rather than hard-limiting.
const META_TITLE_LIMIT = 60;
const META_DESCRIPTION_LIMIT = 160;

export function PostEditor({
  post,
  translation,
}: {
  post: EditorPost;
  translation: EditorTranslation;
}) {
  const [form, setForm] = useState(translation);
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

  const save = () =>
    run(() =>
      saveTranslationAction(post.id, form.locale, {
        slug: form.slug,
        title: form.title,
        excerpt: form.excerpt || null,
        metaTitle: form.metaTitle || null,
        metaDescription: form.metaDescription || null,
        body,
      }),
    );

  const publish = () =>
    run(async () => {
      await saveTranslationAction(post.id, form.locale, {
        slug: form.slug,
        title: form.title,
        excerpt: form.excerpt || null,
        metaTitle: form.metaTitle || null,
        metaDescription: form.metaDescription || null,
        body,
      });
      await updateStatusAction(post.id, "PUBLISHED");
    });

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {/* A Link rather than a Button: HeroUI's render prop hands down button attributes an anchor rejects. */}
          <Link
            className="flex-shrink-0 rounded-md border border-white/15 px-3 py-1.5 font-semibold text-white/70 text-xs transition-colors hover:border-white/30 hover:text-white"
            href="/posts"
          >
            ← Blog
          </Link>
          <div className="min-w-0">
            <h1 className="truncate font-semibold text-lg">
              {form.title || "Untitled"}
            </h1>
            <p className="truncate text-white/40 text-xs">
              bloxswaps.com/blog/{form.slug}
              {form.lastSaved && ` · last saved ${form.lastSaved}`}
            </p>
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-2">
          <Chip color={STATUS_COLOR[post.status]} size="sm">
            {post.status.replace("_", " ")}
          </Chip>
          <Button
            isDisabled={isSaving}
            onPress={save}
            size="sm"
            variant="outline"
          >
            Save draft
          </Button>
          <Button isDisabled={isSaving} onPress={publish} size="sm">
            Publish
          </Button>
        </div>
      </header>

      {error && (
        <p className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-danger text-sm">
          {error}
        </p>
      )}

      <LocaleSwitcher current={form.locale} post={post} />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex min-w-0 flex-col gap-3">
          <TextField
            className="w-full"
            onChange={(value) => set("title", value)}
            value={form.title}
          >
            <Label className="text-white/60 text-xs">Title</Label>
            <Input placeholder="Post title" />
          </TextField>

          <TextField
            className="w-full"
            onChange={(value) => set("slug", value)}
            value={form.slug}
          >
            <Label className="text-white/60 text-xs">Slug</Label>
            <Input placeholder="post-slug" />
          </TextField>

          <RichTextEditor body={translation.body} onChange={setBody} />
        </div>

        <aside className="flex flex-col gap-4 rounded-xl border border-white/10 p-4">
          <Field label="Category" value={post.category} />
          <Field label="Byline" value={post.byline} />
          <Field label="Featured" value={post.isFeatured ? "Yes" : "No"} />

          <TextField
            className="w-full"
            onChange={(value) => set("excerpt", value)}
            value={form.excerpt}
          >
            <Label className="text-white/60 text-xs">Excerpt</Label>
            <TextArea className="h-20" placeholder="Card summary" />
          </TextField>

          <TextField
            className="w-full"
            onChange={(value) => set("metaTitle", value)}
            value={form.metaTitle}
          >
            <Label className="text-white/60 text-xs">
              Meta title
              <Count limit={META_TITLE_LIMIT} value={form.metaTitle} />
            </Label>
            <Input placeholder="Search result title" />
          </TextField>

          <TextField
            className="w-full"
            onChange={(value) => set("metaDescription", value)}
            value={form.metaDescription}
          >
            <Label className="text-white/60 text-xs">
              Meta description
              <Count
                limit={META_DESCRIPTION_LIMIT}
                value={form.metaDescription}
              />
            </Label>
            <TextArea className="h-24" placeholder="Search result snippet" />
          </TextField>
        </aside>
      </div>
    </div>
  );
}

function LocaleSwitcher({
  current,
  post,
}: {
  current: string;
  post: EditorPost;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {post.locales.map(({ locale, isApproved }) => (
        <Link
          className={
            locale === current
              ? "rounded-md bg-white/15 px-2 py-1 font-semibold text-xs"
              : "rounded-md px-2 py-1 text-white/50 text-xs hover:bg-white/5"
          }
          href={`/posts/${post.id}?locale=${locale}` as Route}
          key={locale}
        >
          {locale.toUpperCase()}
          {!isApproved && <span className="ml-1 text-warning">•</span>}
        </Link>
      ))}
    </div>
  );
}

const Field = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col gap-0.5">
    <span className="text-white/40 text-xs">{label}</span>
    <span className="text-sm">{value}</span>
  </div>
);

/// Over the limit is a warning, not an error — Google truncates, it does not reject.
const Count = ({ limit, value }: { limit: number; value: string }) => (
  <span
    className={
      value.length > limit ? "ml-2 text-warning" : "ml-2 text-white/30"
    }
  >
    {value.length}/{limit}
  </span>
);
