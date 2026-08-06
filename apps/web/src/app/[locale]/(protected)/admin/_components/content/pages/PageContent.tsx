"use client";

// Runtime values come from common, never from dto — importing a value from dto
// pulls class-validator decorators into the client bundle and crashes on
// Reflect.getMetadata. Type-only dto imports are fine; they are erased.
import {
  defaultLocale,
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
} from "@bloxswaps/common";
import type { FaqResponseDto } from "@bloxswaps/dto";
import { Button, Card, cn, Spinner, toast } from "@heroui/react";
import {
  CaretDownIcon,
  CaretUpIcon,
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

const INPUT_CLASSNAME =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 outline-none transition-colors focus:border-accent/70";

const LABEL_CLASSNAME =
  "text-[11px] font-bold uppercase tracking-wide text-white/50";

function CharacterCount({ length, max }: { length: number; max: number }) {
  return (
    <span
      className={cn(
        "text-[11px] font-bold tabular-nums",
        length > max ? "text-danger" : "text-white/40",
      )}
    >
      {length} / {max}
    </span>
  );
}

function FaqRow({
  faq,
  index,
  total,
  onMove,
}: {
  faq: FaqResponseDto;
  index: number;
  total: number;
  onMove: (from: number, to: number) => void;
}) {
  const { saveFaq, deleteFaq } = usePageMutations(null);
  const translation =
    faq.translations.find((row) => row.locale === defaultLocale) ??
    faq.translations[0];

  const [question, setQuestion] = useState(translation?.question ?? "");
  const [answer, setAnswer] = useState(translation?.answer ?? "");

  const isDirty =
    question !== (translation?.question ?? "") ||
    answer !== (translation?.answer ?? "");

  return (
    <div className="flex items-start gap-3 rounded-lg border border-border/30 bg-background p-3.5">
      <div className="flex flex-col gap-0.5 pt-1">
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
          className={cn(INPUT_CLASSNAME, "font-bold")}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <textarea
          aria-label="FAQ answer"
          className={cn(INPUT_CLASSNAME, "resize-y")}
          rows={2}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
        />
        {isDirty && (
          <Button
            className="bg-btn-grad border border-accent text-white"
            isPending={saveFaq.isPending}
            size="sm"
            onPress={async () => {
              try {
                await saveFaq.mutateAsync({
                  faqId: faq.id,
                  locale: defaultLocale,
                  question,
                  answer,
                });
                toast.success("FAQ saved");
              } catch (error) {
                toast.danger((error as Error).message);
              }
            }}
          >
            Save FAQ
          </Button>
        )}
      </div>

      <button
        aria-label="Delete FAQ"
        className="pt-1 text-white/40 transition-colors hover:text-danger"
        type="button"
        onClick={async () => {
          try {
            await deleteFaq.mutateAsync(faq.id);
            toast.success("FAQ deleted");
          } catch (error) {
            toast.danger((error as Error).message);
          }
        }}
      >
        <TrashIcon size={15} />
      </button>
    </div>
  );
}

export default function PageContent() {
  const [pathInput, setPathInput] = useState("/mm2/value-list");
  const [lookupPath, setLookupPath] = useState<string | null>(null);

  const { data: page, isPending, isError, error } = usePageQuery(lookupPath);
  const { savePageTranslation, createFaq, reorderFaqs } =
    usePageMutations(lookupPath);

  const translation = page?.translations.find(
    (row) => row.locale === defaultLocale,
  );
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");

  // Reload the form whenever a different page is looked up.
  useEffect(() => {
    setMetaTitle(translation?.metaTitle ?? "");
    setMetaDescription(translation?.metaDescription ?? "");
  }, [translation?.metaTitle, translation?.metaDescription]);

  const onMoveFaq = async (from: number, to: number) => {
    if (!page) return;
    const ordered = [...page.faqs];
    const [moved] = ordered.splice(from, 1);
    if (!moved) return;
    ordered.splice(to, 0, moved);

    try {
      await reorderFaqs.mutateAsync({
        pageId: page.id,
        faqIds: ordered.map((faq) => faq.id),
      });
    } catch (mutationError) {
      toast.danger((mutationError as Error).message);
    }
  };

  return (
    <motion.div
      animate="show"
      className="flex flex-col gap-4"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/30 bg-overlay p-5">
          <div className={cn(LABEL_CLASSNAME, "mb-2")}>Enter page path</div>
          <div className="flex gap-2.5">
            <input
              aria-label="Page path"
              className={INPUT_CLASSNAME}
              placeholder="/mm2/value-list"
              value={pathInput}
              onChange={(event) => setPathInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") setLookupPath(pathInput.trim());
              }}
            />
            <Button
              className="bg-btn-grad border border-accent shrink-0 text-white"
              onPress={() => setLookupPath(pathInput.trim())}
            >
              Look up
            </Button>
          </div>
        </Card>
      </motion.div>

      {isPending && lookupPath && (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )}

      {isError && (
        <Card className="border border-danger/30 bg-danger/5 p-5 text-sm text-danger">
          {(error as Error).message}
        </Card>
      )}

      {page && (
        <>
          <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
            <Card className="border border-border/30 bg-overlay p-5">
              <div className="mb-4 font-semibold text-white">Meta</div>

              <div className="mb-1.5 flex items-baseline justify-between">
                <label className={LABEL_CLASSNAME} htmlFor="meta-title">
                  Meta title
                </label>
                <CharacterCount
                  length={metaTitle.length}
                  max={META_TITLE_MAX_LENGTH}
                />
              </div>
              <input
                className={cn(INPUT_CLASSNAME, "mb-4")}
                id="meta-title"
                value={metaTitle}
                onChange={(event) => setMetaTitle(event.target.value)}
              />

              <div className="mb-1.5 flex items-baseline justify-between">
                <label className={LABEL_CLASSNAME} htmlFor="meta-description">
                  Meta description
                </label>
                <CharacterCount
                  length={metaDescription.length}
                  max={META_DESCRIPTION_MAX_LENGTH}
                />
              </div>
              <textarea
                className={cn(INPUT_CLASSNAME, "resize-y")}
                id="meta-description"
                rows={3}
                value={metaDescription}
                onChange={(event) => setMetaDescription(event.target.value)}
              />

              <div className="mt-4 flex justify-end">
                <Button
                  className="bg-btn-grad border border-accent text-white"
                  isPending={savePageTranslation.isPending}
                  onPress={async () => {
                    try {
                      await savePageTranslation.mutateAsync({
                        pageId: page.id,
                        locale: defaultLocale,
                        metaTitle,
                        metaDescription,
                      });
                      toast.success("Meta saved");
                    } catch (mutationError) {
                      toast.danger((mutationError as Error).message);
                    }
                  }}
                >
                  Save meta
                </Button>
              </div>
            </Card>
          </motion.div>

          <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
            <Card className="border border-border/30 bg-overlay p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-semibold text-white">FAQs</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={async () => {
                    try {
                      await createFaq.mutateAsync({
                        pageId: page.id,
                        locale: defaultLocale,
                        question: "New question",
                        answer: "Answer…",
                      });
                    } catch (mutationError) {
                      toast.danger((mutationError as Error).message);
                    }
                  }}
                >
                  <PlusIcon size={14} weight="bold" />
                  Add FAQ
                </Button>
              </div>

              <div className="flex flex-col gap-2.5">
                {page.faqs.map((faq, index) => (
                  <FaqRow
                    key={faq.id}
                    faq={faq}
                    index={index}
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
        </>
      )}
    </motion.div>
  );
}
