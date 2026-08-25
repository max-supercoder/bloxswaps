"use client";

import { locales } from "@bloxswaps/common";
import {
  CharacterCount,
  Field,
  TextArea,
  TextInput,
} from "@cms/app/(admin)/_components/fields";
import { RichTextEditor } from "@cms/app/(admin)/posts/[postId]/_components/RichTextEditor";
import { FIELD_LABEL_CLASS } from "@cms/constants/admin";
import {
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
} from "@cms/constants/content";
import type { ContentStatus, Page, Prisma } from "@cms/generated/client";
import { Button, cn } from "@heroui/react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  createFaqAction,
  savePageTranslationAction,
  setPageStatusAction,
} from "../actions";
import { FaqList } from "./FaqList";

export interface EditorPage {
  /// Null until the first save — a page row is created when copy is written, not when it is opened.
  id: Page["id"] | null;
  path: Page["path"];
  label: string;
  supportsFaqs: boolean;
  status: ContentStatus;
  locale: string;
  body: Prisma.JsonValue;
  metaTitle: string;
  metaDescription: string;
}

export interface EditorFaq {
  id: string;
  question: string;
  answer: Prisma.JsonValue;
}

export function PageContentEditor({
  faqs,
  page,
}: {
  faqs: EditorFaq[];
  page: EditorPage;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [body, setBody] = useState<Prisma.InputJsonValue>(
    (page.body as Prisma.InputJsonValue) ?? { type: "doc", content: [] },
  );
  const [metaTitle, setMetaTitle] = useState(page.metaTitle);
  const [metaDescription, setMetaDescription] = useState(page.metaDescription);

  const isPublished = page.status === "PUBLISHED";

  const run = (work: () => Promise<unknown>) =>
    startTransition(async () => {
      setError(null);
      try {
        await work();
        router.refresh();
      } catch (cause) {
        setError((cause as Error).message);
      }
    });

  // Copy and metadata share one write, so both buttons send the whole translation — saving one
  // must not blank the other.
  const save = () =>
    run(() =>
      savePageTranslationAction(page.path, page.locale, {
        body,
        metaTitle: metaTitle || null,
        metaDescription: metaDescription || null,
      }),
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-border/60 bg-surface/40 px-3.5 py-3">
        <span className="font-bold text-sm">{page.label}</span>
        <span className="text-[11px] text-foreground/40">{page.path}</span>

        <span
          className={cn(
            "rounded-full border px-2 py-0.5 font-bold text-[10px]",
            isPublished
              ? "border-success/30 bg-success/10 text-success"
              : "border-border/50 bg-default/40 text-foreground/50",
          )}
        >
          {isPublished ? "Published" : "Draft"}
        </span>
        <span className="text-[11px] text-foreground/30">
          {isPublished
            ? "Live on the site"
            : "Saved, but the page still shows the copy it ships with"}
        </span>

        <span className="grow" />

        {/* Only ever offered once there is something to publish. Publishing an empty page would
            replace the route's own copy with nothing. */}
        {page.id && (
          <Button
            className={cn(
              !isPublished &&
                "border border-accent bg-accent text-accent-foreground",
            )}
            isPending={isPending}
            onPress={() =>
              run(() =>
                setPageStatusAction(
                  page.id as Page["id"],
                  isPublished ? "DRAFT" : "PUBLISHED",
                ),
              )
            }
            size="sm"
            variant={isPublished ? "ghost" : undefined}
          >
            {isPublished ? "Unpublish" : "Publish"}
          </Button>
        )}
      </div>

      <LocaleBar current={page.locale} path={page.path} />

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-danger text-xs">
          {error}
        </p>
      )}

      <section className="rounded-lg border border-border/60 bg-surface/40 p-3.5">
        <span className={FIELD_LABEL_CLASS}>Content</span>
        <RichTextEditor body={page.body} onChange={setBody} />
      </section>

      <section className="flex flex-col gap-3 rounded-lg border border-border/60 bg-surface/40 p-3.5">
        <Field
          label="Meta title"
          trailing={
            <CharacterCount
              length={metaTitle.length}
              max={META_TITLE_MAX_LENGTH}
            />
          }
        >
          <TextInput
            onChange={setMetaTitle}
            placeholder="Overrides the title the route ships with"
            value={metaTitle}
          />
        </Field>

        <Field
          label="Meta description"
          trailing={
            <CharacterCount
              length={metaDescription.length}
              max={META_DESCRIPTION_MAX_LENGTH}
            />
          }
        >
          <TextArea
            onChange={setMetaDescription}
            placeholder="Overrides the description the route ships with"
            value={metaDescription}
          />
        </Field>
      </section>

      <div className="flex justify-end">
        <Button
          className="border border-accent bg-accent text-accent-foreground"
          isPending={isPending}
          onPress={save}
          size="sm"
        >
          Save {page.locale.toUpperCase()}
        </Button>
      </div>

      {page.supportsFaqs && (
        <FaqList
          faqs={faqs}
          locale={page.locale}
          onAdd={
            page.id
              ? () => run(() => createFaqAction(page.id as Page["id"]))
              : null
          }
          pageId={page.id}
        />
      )}
    </div>
  );
}

/// Every locale, not only the ones written — an editor needs to see what is missing as much as
/// what exists, and a page with no row in a locale simply falls back to the copy it ships with.
function LocaleBar({ current, path }: { current: string; path: Page["path"] }) {
  const router = useRouter();

  return (
    <div className="flex flex-wrap gap-1">
      {locales.map((locale) => (
        <button
          className={cn(
            "rounded-md px-2 py-1 font-extrabold text-[11px] transition-colors",
            locale === current
              ? "bg-accent/10 text-accent"
              : "text-foreground/50 hover:bg-surface/60",
          )}
          key={locale}
          onClick={() =>
            router.push(
              `/pages?url=${encodeURIComponent(path)}&locale=${locale}` as Route,
            )
          }
          type="button"
        >
          {locale.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
