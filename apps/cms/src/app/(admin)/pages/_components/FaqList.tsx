"use client";

import { Field, TextInput } from "@cms/app/(admin)/_components/fields";
import { RichTextEditor } from "@cms/app/(admin)/posts/[postId]/_components/RichTextEditor";
import type { Faq, Page, Prisma } from "@cms/generated/client";
import { Button, cn } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteFaqAction, reorderFaqsAction, saveFaqAction } from "../actions";
import type { EditorFaq } from "./PageContentEditor";

export function FaqList({
  faqs,
  locale,
  onAdd,
  pageId,
}: {
  faqs: EditorFaq[];
  locale: string;
  /// Null before the page exists — there is nothing to hang a FAQ off until copy has been saved.
  onAdd: (() => void) | null;
  pageId: Page["id"] | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const move = (from: number, to: number) => {
    if (!pageId || to < 0 || to >= faqs.length) return;

    const ordered = faqs.map((faq) => faq.id);
    const [moved] = ordered.splice(from, 1);
    if (!moved) return;
    ordered.splice(to, 0, moved);

    startTransition(async () => {
      await reorderFaqsAction(pageId, ordered);
      router.refresh();
    });
  };

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border/60 bg-surface/40 p-3.5">
      <div className="flex items-center justify-between">
        <span className="font-bold text-sm">FAQs</span>
        {onAdd ? (
          <Button
            isPending={isPending}
            onPress={onAdd}
            size="sm"
            variant="ghost"
          >
            Add question
          </Button>
        ) : (
          <span className="text-[11px] text-foreground/40">
            Save the page first
          </span>
        )}
      </div>

      {faqs.length === 0 && (
        <p className="text-[11px] text-foreground/40">
          No questions yet. These render on the page and as FAQPage structured
          data.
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
        />
      ))}
    </section>
  );
}

function FaqRow({
  faq,
  index,
  isFirst,
  isLast,
  locale,
  onMove,
}: {
  faq: EditorFaq;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  locale: string;
  onMove: (from: number, to: number) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // No fallback to another locale: this row edits `locale`, and pre-filling it with English copy
  // would save that English text as the translation the moment anything else changed.
  const [question, setQuestion] = useState(faq.question);
  const [answer, setAnswer] = useState<Prisma.InputJsonValue>(
    faq.answer as Prisma.InputJsonValue,
  );

  const run = (work: () => Promise<unknown>) =>
    startTransition(async () => {
      await work();
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-2.5 rounded-md border border-border/40 p-3">
      <div className="flex items-center gap-1.5">
        <span className="w-6 font-extrabold text-[11px] text-foreground/40">
          {index + 1}
        </span>
        <span className="grow" />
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
        <Button
          isPending={isPending}
          onPress={() => run(() => deleteFaqAction(faq.id as Faq["id"]))}
          size="sm"
          variant="ghost"
        >
          Delete
        </Button>
      </div>

      <Field label="Question">
        <TextInput
          onChange={setQuestion}
          placeholder="What the reader is asking"
          value={question}
        />
      </Field>

      <Field label="Answer">
        <RichTextEditor body={faq.answer} onChange={setAnswer} />
      </Field>

      <div className="flex justify-end">
        <Button
          isPending={isPending}
          onPress={() =>
            run(() =>
              saveFaqAction(faq.id as Faq["id"], locale, { question, answer }),
            )
          }
          size="sm"
        >
          Save answer
        </Button>
      </div>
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
        "rounded-md px-2 py-1 font-bold text-[11px] transition-colors",
        isDisabled
          ? "text-foreground/20"
          : "text-foreground/60 hover:bg-surface/60",
      )}
      disabled={isDisabled}
      onClick={onPress}
      type="button"
    >
      {label === "Move up" ? "↑" : "↓"}
    </button>
  );
}
