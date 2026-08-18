"use client";

// Runtime values come from common, never from dto — importing a value from dto
// pulls class-validator decorators into the client bundle and crashes on
// Reflect.getMetadata. Type-only dto imports are fine; they are erased.
import {
  CMS_PAGE_SHORTCUTS,
  defaultLocale,
  locales,
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
} from "@bloxswaps/common";
import {
  ContentStatus,
  type Page,
  type PageTranslation,
} from "@bloxswaps/database";
import type { FaqResponseDto, FaqTranslationResponseDto } from "@bloxswaps/dto";
import { Button, Card, cn, Spinner, toast } from "@heroui/react";
import {
  CaretDownIcon,
  CaretUpIcon,
  DotsSixVerticalIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import {
  usePageMutations,
  usePageQuery,
} from "@web/src/hooks/admin/useContentQueries";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import {
  EMPTY_DOC,
  sameDocument,
  type TiptapDocument,
} from "../blog/editor/constants";
import RichTextEditor from "../blog/editor/RichTextEditor";
import {
  CharacterCount,
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
} from "../fields";

/** Tells an editor at a glance which parts of a page still need writing. */
function SectionStatus({ label, filled }: { label: string; filled: boolean }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
        filled ? "bg-success/15 text-success" : "bg-warning/15 text-warning",
      )}
    >
      {label} · {filled ? "Added" : "Not added"}
    </span>
  );
}

function FaqRow({
  faq,
  index,
  total,
  locale,
  lookupKey,
  isDragging,
  onMove,
  onDragStart,
  onDrop,
  onDragEnd,
}: {
  faq: FaqResponseDto;
  index: number;
  total: number;
  locale: FaqTranslationResponseDto["locale"];
  /** The page's cache key — without it a delete never refreshed the list it was deleted from. */
  lookupKey: string | null;
  isDragging: boolean;
  onMove: (from: number, to: number) => void;
  onDragStart: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
}) {
  const { saveFaq, deleteFaq } = usePageMutations(lookupKey);
  // No fallback to another locale: this row edits `locale`, and pre-filling it with English copy
  // would save that English text as the translation the moment anything else on the row changed.
  const translation = faq.translations.find((row) => row.locale === locale);

  const [question, setQuestion] = useState(translation?.question ?? "");
  const [answer, setAnswer] = useState<TiptapDocument>(
    (translation?.answer as TiptapDocument) ?? EMPTY_DOC,
  );

  // The answer is a document, so compare by value — an object identity check would mark the
  // row dirty on every keystroke's re-render.
  const isDirty =
    question !== (translation?.question ?? "") ||
    !sameDocument(answer, (translation?.answer as TiptapDocument) ?? EMPTY_DOC);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: drag is a mouse-only enhancement, and the up/down buttons below are its keyboard-reachable equivalent
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border border-border/30 bg-background p-3.5 transition-opacity",
        isDragging && "opacity-40",
      )}
      draggable
      onDragEnd={onDragEnd}
      // preventDefault is what marks this row as a valid drop target
      onDragOver={(event) => event.preventDefault()}
      onDragStart={onDragStart}
      onDrop={(event) => {
        event.preventDefault();
        onDrop();
      }}
    >
      <div className="flex flex-col gap-0.5 pt-1">
        <span
          aria-hidden
          className="mb-1 cursor-grab text-white/25"
          title="Drag to reorder"
        >
          <DotsSixVerticalIcon size={14} weight="bold" />
        </span>
        <button
          aria-label="Move up"
          className="text-white/40 transition-colors hover:text-white disabled:opacity-30"
          disabled={index === 0}
          type="button"
          onClick={() => onMove(index, index - 1)}
        >
          <CaretUpIcon size={13} weight="bold" />
        </button>
        <button
          aria-label="Move down"
          className="text-white/40 transition-colors hover:text-white disabled:opacity-30"
          disabled={index === total - 1}
          type="button"
          onClick={() => onMove(index, index + 1)}
        >
          <CaretDownIcon size={13} weight="bold" />
        </button>
      </div>

      <div className="flex-1 space-y-2">
        <input
          aria-label="FAQ question"
          className={cn(FIELD_INPUT_CLASS, "font-bold")}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />
        {/* Rich text, so an answer can carry links and lists. Value comes from the query rather
            than state — useEditor reads `content` once per docKey. */}
        <RichTextEditor
          docKey={`${faq.id}-${locale}`}
          value={(translation?.answer as TiptapDocument) ?? EMPTY_DOC}
          onChange={setAnswer}
        />
        {isDirty && (
          <Button
            className="bg-btn-grad border border-accent text-white"
            isPending={saveFaq.isPending}
            size="sm"
            onPress={() =>
              saveFaq.mutate(
                { faqId: faq.id, locale, question, answer },
                { onSuccess: () => toast.success("FAQ saved") },
              )
            }
          >
            Save FAQ
          </Button>
        )}
      </div>

      <button
        aria-label="Delete FAQ"
        className="pt-1 text-white/40 transition-colors hover:text-danger"
        type="button"
        onClick={() =>
          deleteFaq.mutate(faq.id, {
            onSuccess: () => toast.success("FAQ deleted"),
          })
        }
      >
        <TrashIcon size={15} />
      </button>
    </div>
  );
}

export default function PageContent() {
  const [urlInput, setUrlInput] = useState("");
  const [lookupUrl, setLookupUrl] = useState<string | null>(null);

  const { data: lookup, isPending, isError, error } = usePageQuery(lookupUrl);
  const page = lookup?.page ?? null;
  const supportsFaqs = lookup?.supportsFaqs ?? false;

  const {
    createPage,
    updatePageStatus,
    savePageTranslation,
    translatePage,
    createFaq,
    reorderFaqs,
  } = usePageMutations(lookupUrl);

  // Seeded from the pasted URL — /pt/mm2-values opens the Portuguese copy — and switchable
  // afterwards so an editor can move between locales without retyping the address.
  const [activeLocale, setActiveLocale] =
    useState<PageTranslation["locale"]>(defaultLocale);

  useEffect(() => {
    if (lookup) setActiveLocale(lookup.locale);
  }, [lookup]);

  const translation = page?.translations.find(
    (row) => row.locale === activeLocale,
  );
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [body, setBody] = useState<TiptapDocument>(EMPTY_DOC);

  // Read from the saved translation, not the form state — the badges report what is live in the
  // selected locale, which is the question an editor is asking when they look one up.
  const hasBody = Boolean(
    (translation?.body as { content?: unknown[] } | undefined)?.content?.length,
  );
  const hasMeta = Boolean(
    translation?.metaTitle || translation?.metaDescription,
  );
  const hasFaqs = Boolean(
    page?.faqs.some((faq) =>
      faq.translations.some((row) => row.locale === activeLocale),
    ),
  );
  const isPublished = page?.status === ContentStatus.PUBLISHED;

  // Failures are reported by the mutations' shared onError, so these only say what went right.
  const onStatusChange = (status: Page["status"]) => {
    if (!page) return;

    updatePageStatus.mutate(
      { pageId: page.id, status },
      {
        onSuccess: () =>
          toast.success(
            status === ContentStatus.PUBLISHED
              ? "Page published"
              : "Page unpublished",
          ),
      },
    );
  };

  const onTranslate = () => {
    if (!page) return;

    translatePage.mutate(
      { pageId: page.id },
      {
        onSuccess: (result) =>
          toast.success(`Translated into ${result.translated.length} locales`, {
            description: result.skipped.length
              ? `${result.skipped.length} left alone — already written by hand or unsupported by DeepL.`
              : undefined,
          }),
      },
    );
  };

  // Reload the form whenever a different page or locale is looked up — keyed on what was asked
  // for, not on the fetched object. `translation` is a fresh object on every refetch, and the
  // query sets no staleTime, so a window refocus used to reset the form over unsaved edits.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the effect must reload when a different row loads, not when its fields change under a refetch
  useEffect(() => {
    const current = page?.translations.find(
      (row) => row.locale === activeLocale,
    );

    setMetaTitle(current?.metaTitle ?? "");
    setMetaDescription(current?.metaDescription ?? "");
    setBody((current?.body as TiptapDocument) ?? EMPTY_DOC);
  }, [lookupUrl, activeLocale, page?.id]);

  // Meta and copy share one endpoint, so both buttons send the whole translation — saving one
  // must not blank the other.
  const onSaveTranslation = (message: string) => {
    if (!page) return;

    savePageTranslation.mutate(
      {
        pageId: page.id,
        locale: activeLocale,
        metaTitle,
        metaDescription,
        body,
      },
      { onSuccess: () => toast.success(message) },
    );
  };

  const onMoveFaq = (from: number, to: number) => {
    if (!page || from === to) return;
    const ordered = [...page.faqs];
    const [moved] = ordered.splice(from, 1);
    if (!moved) return;
    ordered.splice(to, 0, moved);

    reorderFaqs.mutate({
      pageId: page.id,
      faqIds: ordered.map((faq) => faq.id),
    });
  };

  // Which row is being dragged. The reorder only fires on drop, so an abandoned drag costs
  // nothing; the dragged row dims to show what is moving.
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  return (
    <motion.div
      animate="show"
      className="flex flex-col gap-4"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/30 bg-overlay p-5">
          <div className={cn(FIELD_LABEL_CLASS, "mb-2")}>Page URL</div>
          <div className="flex gap-2.5">
            <input
              aria-label="Page URL"
              className={FIELD_INPUT_CLASS}
              placeholder="https://bloxswaps.com/mm2-values/treat"
              value={urlInput}
              onChange={(event) => setUrlInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") setLookupUrl(urlInput.trim());
              }}
            />
            <Button
              className="bg-btn-grad border border-accent shrink-0 text-white"
              onPress={() => setLookupUrl(urlInput.trim())}
            >
              Look up
            </Button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-white/30">Or jump to</span>
            {CMS_PAGE_SHORTCUTS.map((shortcut) => (
              <button
                key={shortcut.pattern}
                className="rounded-md border border-border/50 px-2 py-1 text-[11px] text-white/60 transition-colors hover:border-accent/40 hover:text-white"
                type="button"
                onClick={() => {
                  setUrlInput(shortcut.pattern);
                  setLookupUrl(shortcut.pattern);
                }}
              >
                {shortcut.label}
              </button>
            ))}
          </div>

          {lookup && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/30 pt-3">
              <span className="font-mono text-xs text-white/70">
                {lookup.path}
              </span>
              <span className="text-[11px] text-white/30">{lookup.label}</span>
              {/* Every locale is offered, not only the ones already written — creating a
                  translation is the point of switching to an empty one. */}
              <select
                aria-label="Locale"
                className="rounded-md border border-border/50 bg-background px-2 py-1 text-[11px] font-bold text-white outline-none focus:border-accent/70"
                value={activeLocale}
                onChange={(event) => setActiveLocale(event.target.value)}
              >
                {locales.map((code) => (
                  <option key={code} value={code}>
                    {code.toUpperCase()}
                    {code === defaultLocale ? " (source)" : ""}
                  </option>
                ))}
              </select>
              <span className="grow" />
              <SectionStatus label="Content" filled={hasBody} />
              <SectionStatus label="Metadata" filled={hasMeta} />
              {supportsFaqs && <SectionStatus label="FAQs" filled={hasFaqs} />}
            </div>
          )}

          {page && (
            <div className="mt-3 flex items-center gap-2">
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                  isPublished
                    ? "bg-success/15 text-success"
                    : "bg-warning/15 text-warning",
                )}
              >
                {isPublished ? "Published" : "Draft"}
              </span>
              <span className="text-[11px] text-white/30">
                {isPublished
                  ? "Live on the site"
                  : "Saved, but the page still shows the copy it ships with"}
              </span>
              <span className="grow" />
              {/* Unpublishing is the secondary action once a page is live — the primary one is
                  Update, below. A draft gets Translate here instead, so its locales can be
                  written before it goes anywhere near the site. */}
              <Button
                isPending={
                  isPublished
                    ? updatePageStatus.isPending
                    : translatePage.isPending
                }
                size="sm"
                variant="ghost"
                onPress={() =>
                  isPublished
                    ? onStatusChange(ContentStatus.DRAFT)
                    : onTranslate()
                }
              >
                {isPublished ? "Unpublish" : "Translate"}
              </Button>
              {/* One button, two jobs, matching the post editor: Publish takes a draft live and
                  fans out on the queue, Update re-runs that fan-out for an English edit that left
                  the status alone. A page has no slug, so neither one can move the URL. */}
              <Button
                className="bg-btn-grad border border-accent text-white"
                isPending={
                  isPublished
                    ? translatePage.isPending
                    : updatePageStatus.isPending
                }
                size="sm"
                onPress={() =>
                  isPublished
                    ? onTranslate()
                    : onStatusChange(ContentStatus.PUBLISHED)
                }
              >
                {isPublished ? "Update" : "Publish"}
              </Button>
            </div>
          )}
        </Card>
      </motion.div>

      {isPending && lookupUrl && (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )}

      {isError && (
        <Card className="border border-danger/30 bg-danger/5 p-5 text-sm text-danger">
          {(error as Error).message}
        </Card>
      )}

      {lookup && !page && (
        <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
          <Card className="border border-border/30 bg-overlay p-5">
            <div className="mb-1 text-sm font-semibold text-white">
              Not in the CMS yet
            </div>
            <div className="mb-4 text-xs text-white/50">
              <span className="font-mono">{lookup.path}</span> is a managed page
              but has no entry. Creating one lets you write its copy, metadata
              and FAQs — until then the page shows the copy it ships with.
            </div>
            <Button
              className="bg-btn-grad border border-accent text-white"
              isPending={createPage.isPending}
              onPress={() =>
                createPage.mutate(
                  { path: lookup.path },
                  { onSuccess: () => toast.success("Page created") },
                )
              }
            >
              Create entry
            </Button>
          </Card>
        </motion.div>
      )}

      {page && (
        <>
          <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
            <Card className="border border-border/30 bg-overlay p-5">
              <div className="mb-4 font-semibold text-white">Meta</div>

              <div className="mb-1.5 flex items-baseline justify-between">
                <label className={FIELD_LABEL_CLASS} htmlFor="meta-title">
                  Meta title
                </label>
                <CharacterCount
                  length={metaTitle.length}
                  max={META_TITLE_MAX_LENGTH}
                />
              </div>
              <input
                className={cn(FIELD_INPUT_CLASS, "mb-4")}
                id="meta-title"
                value={metaTitle}
                onChange={(event) => setMetaTitle(event.target.value)}
              />

              <div className="mb-1.5 flex items-baseline justify-between">
                <label className={FIELD_LABEL_CLASS} htmlFor="meta-description">
                  Meta description
                </label>
                <CharacterCount
                  length={metaDescription.length}
                  max={META_DESCRIPTION_MAX_LENGTH}
                />
              </div>
              {/* Single line, like the title and like the category editor: a meta description is
                  one plain sentence, and a textarea let an editor press Enter and store a newline
                  Google only collapses back out. */}
              <input
                className={FIELD_INPUT_CLASS}
                id="meta-description"
                value={metaDescription}
                onChange={(event) => setMetaDescription(event.target.value)}
              />

              <div className="mt-4 flex justify-end">
                <Button
                  className="bg-btn-grad border border-accent text-white"
                  isPending={savePageTranslation.isPending}
                  onPress={() => onSaveTranslation("Meta saved")}
                >
                  Save meta
                </Button>
              </div>
            </Card>
          </motion.div>

          <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
            <Card className="border border-border/30 bg-overlay p-5">
              <div className="mb-1 font-semibold text-white">Page copy</div>
              <div className="mb-4 text-[11px] text-white/30">
                Replaces the section this page ships with. Leave it empty to
                keep the built-in copy.
                {activeLocale !== defaultLocale &&
                  " Saving here marks this locale as hand-written, so a later translation run will leave it alone."}
              </div>
              {/* Derived from the query, not `body` state — see PostEditor: useEditor reads
                  `content` once per docKey and the state is only filled by an effect. */}
              <RichTextEditor
                docKey={`${page.id}-${activeLocale}`}
                value={(translation?.body as TiptapDocument) ?? EMPTY_DOC}
                onChange={setBody}
              />
              <div className="mt-4 flex justify-end">
                <Button
                  className="bg-btn-grad border border-accent text-white"
                  isPending={savePageTranslation.isPending}
                  onPress={() => onSaveTranslation("Page copy saved")}
                >
                  Save copy
                </Button>
              </div>
            </Card>
          </motion.div>

          {supportsFaqs && (
            <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
              <Card className="border border-border/30 bg-overlay p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-semibold text-white">FAQs</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onPress={() =>
                      createFaq.mutate({
                        pageId: page.id,
                        locale: activeLocale,
                        question: "New question",
                        answer: EMPTY_DOC,
                      })
                    }
                  >
                    <PlusIcon size={14} weight="bold" />
                    Add FAQ
                  </Button>
                </div>

                <div className="flex flex-col gap-2.5">
                  {page.faqs.map((faq, index) => (
                    <FaqRow
                      // Locale in the key so switching one reloads every row's draft state.
                      key={`${faq.id}-${activeLocale}`}
                      faq={faq}
                      index={index}
                      isDragging={dragFrom === index}
                      locale={activeLocale}
                      lookupKey={lookupUrl}
                      onDragEnd={() => {
                        setDragFrom(null);
                      }}
                      onDragStart={() => setDragFrom(index)}
                      onDrop={() => {
                        if (dragFrom !== null) onMoveFaq(dragFrom, index);
                        setDragFrom(null);
                      }}
                      onMove={onMoveFaq}
                      total={page.faqs.length}
                    />
                  ))}
                  {page.faqs.length === 0 && (
                    <div className="py-6 text-center text-sm text-white/40">
                      No FAQs on this page yet.
                    </div>
                  )}
                </div>
              </Card>
            </motion.div>
          )}

          {!supportsFaqs && (
            <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
              <Card className="border border-border/30 bg-overlay p-5 text-xs text-white/50">
                This page renders its own categorised, searchable FAQ list, so
                FAQs are not editable here — only its copy and metadata.
              </Card>
            </motion.div>
          )}
        </>
      )}
    </motion.div>
  );
}
