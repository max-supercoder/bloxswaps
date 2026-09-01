"use client";

import { locales } from "@bloxswaps/common";
import { FaqList } from "@cms/app/(admin)/_components/FaqList";
import {
  CharacterCount,
  Field,
  TextArea,
  TextInput,
} from "@cms/app/(admin)/_components/fields";
import { createFaqAction } from "@cms/app/(admin)/faq-actions";
import { RichTextEditor } from "@cms/app/(admin)/posts/[postId]/_components/RichTextEditor";
import {
  DEFAULT_FAQ_HEADING,
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
} from "@cms/constants/content";
import type { ContentStatus, Page, Prisma } from "@cms/generated/client";
import type { ActionResult } from "@cms/lib/admin/errors";
import type { EditorFaq, FaqOwner } from "@cms/lib/admin/faqs";
import { cn } from "@heroui/react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { type ReactNode, useState, useTransition } from "react";
import { savePageTranslationAction, setPageStatusAction } from "../actions";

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
  faqHeading: string;
}

/// Each area of the page is its own titled card, so a long body does not run into the meta fields
/// with nothing between them.
function Section({
  action,
  children,
  title,
}: {
  action?: ReactNode;
  children: ReactNode;
  title: string;
}) {
  return (
    <section className="flex flex-col gap-3.5 rounded-lg border border-border/40 bg-surface/30 p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-[15px] text-foreground">
          {title}
        </span>
        {action}
      </div>
      {children}
    </section>
  );
}

export function PageContentEditor({
  faqs,
  page,
}: {
  faqs: EditorFaq[];
  page: EditorPage;
}) {
  const owner: FaqOwner | null = page.id ? { kind: "page", id: page.id } : null;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [body, setBody] = useState<Prisma.InputJsonValue>(
    (page.body as Prisma.InputJsonValue) ?? { type: "doc", content: [] },
  );
  const [metaTitle, setMetaTitle] = useState(page.metaTitle);
  const [metaDescription, setMetaDescription] = useState(page.metaDescription);
  const [faqHeading, setFaqHeading] = useState(page.faqHeading);

  const isPublished = page.status === "PUBLISHED";

  // Actions return the reason rather than throw it, because a thrown message is redacted in a
  // production build. A throw that still arrives here is a bug, not a guard, so it is caught too.
  const run = (work: () => Promise<ActionResult>) =>
    startTransition(async () => {
      setError(null);
      try {
        const result = await work();
        if (result?.error) return setError(result.error);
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
        faqHeading: faqHeading || null,
      }),
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-border/40 bg-surface/30 px-4 py-3">
        <span className="font-semibold text-[15px] text-foreground">
          {page.label}
        </span>
        <span className="rounded-md border border-border/50 bg-background px-2 py-0.5 font-mono text-[11px] text-foreground/50">
          {page.path}
        </span>

        <span
          className={cn(
            "rounded-full border px-2 py-0.5 font-bold text-[10px] uppercase tracking-wide",
            isPublished
              ? "border-success/30 bg-success/10 text-success"
              : "border-border/50 bg-default/40 text-foreground/50",
          )}
        >
          {isPublished ? "Published" : "Draft"}
        </span>
        <span className="text-[11px] text-foreground/35">
          {isPublished
            ? "Live on the site"
            : "Saved, but the page still shows the copy it ships with"}
        </span>

        <span className="grow" />

        {/* Only ever offered once there is something to publish. Publishing an empty page would
            replace the route's own copy with nothing. */}
        {page.id && (
          <button
            className={cn(
              "rounded-md px-3.5 py-2 font-bold text-xs transition-colors",
              isPublished
                ? "text-foreground/70 hover:bg-surface hover:text-foreground"
                : "border border-accent bg-accent text-accent-foreground hover:bg-accent-hover",
            )}
            disabled={isPending}
            onClick={() =>
              run(() =>
                setPageStatusAction(
                  page.id as Page["id"],
                  isPublished ? "DRAFT" : "PUBLISHED",
                ),
              )
            }
            type="button"
          >
            {isPublished ? "Unpublish" : "Publish"}
          </button>
        )}
      </div>

      <LocaleBar current={page.locale} path={page.path} />

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-danger text-xs">
          {error}
        </p>
      )}

      <Section title="Page content">
        {/* Pinned to the top of the viewport: this screen has no sticky editor header to clear,
            and the post editor's offset would leave the body scrolling through the gap above. */}
        <RichTextEditor body={page.body} onChange={setBody} stickyTop={0} />
      </Section>

      <Section title="Meta">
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
            rows={3}
            value={metaDescription}
          />
        </Field>

        {/* The heading above the FAQ list, which is a translation field like the two above it and
            is written by the same button. Only where a FAQ list is actually offered. */}
        {page.supportsFaqs && (
          <Field label="FAQ heading">
            <TextInput
              onChange={setFaqHeading}
              placeholder={DEFAULT_FAQ_HEADING}
              value={faqHeading}
            />
          </Field>
        )}

        {/* Body and meta are one write, so the button that saves them sits with them. FAQ rows
            below save a row at a time and are deliberately outside this boundary. */}
        <div className="flex justify-end border-border/40 border-t pt-3.5">
          <button
            className="rounded-md border border-accent bg-accent px-4 py-2.5 font-bold text-accent-foreground text-xs transition-colors hover:bg-accent-hover disabled:opacity-50"
            disabled={isPending}
            onClick={save}
            type="button"
          >
            Save content and meta
          </button>
        </div>
      </Section>

      {page.supportsFaqs && (
        <FaqList
          faqs={faqs}
          locale={page.locale}
          onAdd={owner ? () => run(() => createFaqAction(owner)) : null}
          owner={owner}
        />
      )}
    </div>
  );
}

/**
 * Every locale, not only the ones written: an editor needs to see what is missing as much as what
 * exists, and a page with no row in a locale falls back to the copy its route ships with.
 */
function LocaleBar({ current, path }: { current: string; path: Page["path"] }) {
  const router = useRouter();

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border/40 bg-surface/20 px-3 py-2.5">
      <span className="font-bold text-[11px] text-foreground/50 uppercase tracking-wider">
        Editing
      </span>

      <div className="flex flex-wrap gap-1">
        {locales.map((locale) => (
          <button
            className={cn(
              "rounded-md px-2 py-1 font-extrabold text-[11px] transition-colors",
              locale === current
                ? "bg-accent/10 text-accent"
                : "text-foreground/50 hover:bg-surface hover:text-foreground/80",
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
    </div>
  );
}
