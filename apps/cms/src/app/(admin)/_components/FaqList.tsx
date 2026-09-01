"use client";

import { Field, TextInput } from "@cms/app/(admin)/_components/fields";
import {
  deleteFaqAction,
  reorderFaqsAction,
  saveFaqAction,
} from "@cms/app/(admin)/faq-actions";
import { RichTextEditor } from "@cms/app/(admin)/posts/[postId]/_components/RichTextEditor";
import { DEFAULT_FAQ_HEADING } from "@cms/constants/content";
import type { Faq, FaqTranslation, Prisma } from "@cms/generated/client";
import type { ActionResult } from "@cms/lib/admin/errors";
import type { EditorFaq, FaqOwner } from "@cms/lib/admin/faqs";
import { cn } from "@heroui/react";
import { TrashIcon } from "@phosphor-icons/react/dist/ssr";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/**
 * The FAQ block for a page or a post. Rows save one at a time through their own actions; the
 * heading rides along with the owner's translation, so it is a controlled field the parent saves.
 */
export function FaqList({
  faqs,
  heading,
  locale,
  onAdd,
  onHeadingChange,
  owner,
}: {
  faqs: EditorFaq[];
  heading: string;
  locale: FaqTranslation["locale"];
  /// Null before the owner exists — there is nothing to hang a FAQ off until it has been saved.
  onAdd: (() => void) | null;
  onHeadingChange: (heading: string) => void;
  owner: FaqOwner | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const move = (from: number, to: number) => {
    if (!owner || to < 0 || to >= faqs.length) return;

    const ordered = faqs.map((faq) => faq.id);
    const [moved] = ordered.splice(from, 1);
    if (!moved) return;
    ordered.splice(to, 0, moved);

    startTransition(async () => {
      await reorderFaqsAction(owner, ordered);
      router.refresh();
    });
  };

  return (
    <section className="flex flex-col gap-3.5 rounded-lg border border-border/40 bg-surface/30 p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-[15px] text-foreground">FAQs</span>
        {onAdd ? (
          <button
            className="rounded-md border border-border/50 px-3 py-1.5 font-bold text-[11px] text-foreground/70 transition-colors hover:bg-surface hover:text-foreground disabled:opacity-50"
            disabled={isPending}
            onClick={onAdd}
            type="button"
          >
            + Add FAQ
          </button>
        ) : (
          // Only a page can be open before it exists; a post always has a row behind it.
          <span className="text-[11px] text-foreground/40">
            Save the page first
          </span>
        )}
      </div>

      <Field
        label="Heading"
        trailing={
          <span className="font-normal text-[10px] text-foreground/35 normal-case">
            Saved with the rest of this locale
          </span>
        }
      >
        <TextInput
          onChange={onHeadingChange}
          placeholder={DEFAULT_FAQ_HEADING}
          value={heading}
        />
      </Field>

      {faqs.length === 0 && (
        <p className="rounded-md border border-border/40 border-dashed px-4 py-6 text-center text-[11px] text-foreground/40">
          No questions yet. These render below the content and as FAQPage
          structured data.
        </p>
      )}

      {faqs.map((faq, index) => (
        <FaqRow
          faq={faq}
          index={index}
          isFirst={index === 0}
          isLast={index === faqs.length - 1}
          // Locale in the key so switching one reloads every row's draft state rather than
          // leaving the previous locale's answer in the box.
          key={`${faq.id}:${locale}`}
          locale={locale}
          onMove={move}
          owner={owner}
        />
      ))}
    </section>
  );
}

/// Tiptap's empty document is a doc with one empty paragraph, so a blank answer has to be found by
/// walking for text. Mirrors the check in lib/admin/faqs.ts.
const hasText = (node: unknown): boolean => {
  if (!node || typeof node !== "object") return false;

  const candidate = node as { text?: unknown; content?: unknown };
  if (typeof candidate.text === "string" && candidate.text.trim()) return true;

  return Array.isArray(candidate.content) && candidate.content.some(hasText);
};

/// Reorder rail, then the copy, then delete — the mockup's row, which keeps the two controls that
/// act on the whole row off to the sides rather than stacked above the fields.
function FaqRow({
  faq,
  index,
  isFirst,
  isLast,
  locale,
  onMove,
  owner,
}: {
  faq: EditorFaq;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  locale: FaqTranslation["locale"];
  onMove: (from: number, to: number) => void;
  owner: FaqOwner | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // No fallback to another locale: this row edits `locale`, and pre-filling it with English copy
  // would save that English text as the translation the moment anything else changed.
  const [question, setQuestion] = useState(faq.question);
  const [answer, setAnswer] = useState<Prisma.InputJsonValue>(
    faq.answer as Prisma.InputJsonValue,
  );

  const canSave = Boolean(question.trim()) && hasText(answer);
  const [error, setError] = useState<string | null>(null);

  // The server rejects a blank FAQ even though the button above is disabled, because an action is
  // a public endpoint. It returns the reason rather than throwing it — a thrown message is redacted
  // in a production build. A throw that still arrives here is a bug, not a guard, so it is caught
  // too.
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

  return (
    <div className="flex gap-3 rounded-md border border-border/40 bg-background/30 p-3.5">
      <div className="flex shrink-0 flex-col items-center gap-1 pt-1">
        <span className="font-extrabold text-[11px] text-foreground/30 tabular-nums">
          {index + 1}
        </span>
        <ReorderButton
          isDisabled={isFirst || isPending}
          label="Move up"
          onPress={() => onMove(index, index - 1)}
        />
        <ReorderButton
          isDisabled={isLast || isPending}
          label="Move down"
          onPress={() => onMove(index, index + 1)}
        />
      </div>

      <div className="flex min-w-0 grow flex-col gap-2.5">
        {error && (
          <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-danger text-[11px]">
            {error}
          </p>
        )}

        <Field label="Question">
          <TextInput
            onChange={setQuestion}
            placeholder="What the reader is asking"
            value={question}
          />
        </Field>

        <Field label="Answer">
          <RichTextEditor
            body={faq.answer}
            onChange={setAnswer}
            size="compact"
          />
        </Field>

        <div className="flex items-center justify-end gap-3">
          {!canSave && (
            <span className="text-[11px] text-foreground/40">
              {question.trim()
                ? "Write an answer to save"
                : "Write a question to save"}
            </span>
          )}
          <button
            className="rounded-md border border-accent bg-accent px-3.5 py-2 font-bold text-accent-foreground text-[11px] transition-colors hover:bg-accent-hover disabled:opacity-50"
            disabled={isPending || !canSave || !owner}
            onClick={() =>
              owner &&
              run(() =>
                saveFaqAction(owner, faq.id as Faq["id"], locale, {
                  question,
                  answer,
                }),
              )
            }
            type="button"
          >
            Save answer
          </button>
        </div>
      </div>

      <button
        aria-label="Delete FAQ"
        className="h-fit shrink-0 rounded-md p-1.5 text-foreground/40 transition-colors hover:bg-danger/10 hover:text-danger"
        disabled={isPending || !owner}
        onClick={() =>
          owner && run(() => deleteFaqAction(owner, faq.id as Faq["id"]))
        }
        type="button"
      >
        <TrashIcon size={15} />
      </button>
    </div>
  );
}

function ReorderButton({
  isDisabled,
  label,
  onPress,
}: {
  isDisabled: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <button
      aria-label={label}
      className={cn(
        "rounded-md px-1.5 py-0.5 text-[11px] transition-colors",
        isDisabled
          ? "text-foreground/15"
          : "text-foreground/50 hover:bg-surface hover:text-foreground",
      )}
      disabled={isDisabled}
      onClick={onPress}
      type="button"
    >
      {label === "Move up" ? "▲" : "▼"}
    </button>
  );
}
