"use client";

import {
  defaultLocale,
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
  slugifyName,
} from "@bloxswaps/common";
import { ContentStatus, TranslationStatus } from "@bloxswaps/database";
import type { LocaleTranslationStatusResponseDto } from "@bloxswaps/dto";
import { Button, Card, cn, Spinner, toast } from "@heroui/react";
import { CaretLeftIcon, TranslateIcon } from "@phosphor-icons/react";
import {
  useAuthorsQuery,
  useCategoriesQuery,
  usePostQuery,
  usePostTranslationMutations,
  usePostTranslationsQuery,
  useUpdatePostStatus,
} from "@web/src/hooks/admin/useContentQueries";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  TRANSLATION_STATUS_LABELS,
  TRANSLATION_STATUS_STYLES,
} from "../constants";
import StatusBadge from "../StatusBadge";
import { EMPTY_DOC } from "./constants";
import RichTextEditor from "./RichTextEditor";

const INPUT =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2 text-xs text-white placeholder:text-gray-500/70 outline-none transition-colors focus:border-accent/70";
const LABEL =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-white/50";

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

/** One row of the locale switcher. */
function LocaleRow({
  status,
  isSelected,
  onSelect,
  onApprove,
}: {
  status: LocaleTranslationStatusResponseDto;
  isSelected: boolean;
  onSelect: () => void;
  onApprove: () => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors",
        isSelected ? "bg-accent/10" : "hover:bg-surface/60",
      )}
    >
      <button
        className="flex flex-1 items-center gap-2 text-left"
        type="button"
        onClick={onSelect}
      >
        <span
          className={cn(
            "w-7 text-[11px] font-extrabold",
            isSelected ? "text-accent" : "text-white/70",
          )}
        >
          {status.locale.toUpperCase()}
        </span>
        <span
          className={cn(
            "rounded-full border px-2 py-0.5 text-[10px] font-bold",
            status.status
              ? TRANSLATION_STATUS_STYLES[status.status]
              : "border-border/50 bg-default/40 text-white/40",
          )}
        >
          {status.isSource
            ? "Source"
            : status.status
              ? TRANSLATION_STATUS_LABELS[status.status]
              : "Not translated"}
        </span>
      </button>

      {status.status === TranslationStatus.MACHINE_TRANSLATED && (
        <button
          className="text-[10px] font-bold text-accent hover:underline"
          type="button"
          onClick={onApprove}
        >
          Approve
        </button>
      )}
    </div>
  );
}

export default function PostEditor({ postId }: { postId: string }) {
  const router = useRouter();
  const { data: post, isPending } = usePostQuery(postId);
  const { data: localeStatuses } = usePostTranslationsQuery(postId);
  const { data: authors } = useAuthorsQuery();
  const { data: categories } = useCategoriesQuery();
  const { saveTranslation, translate, approve } =
    usePostTranslationMutations(postId);
  const updateStatus = useUpdatePostStatus(postId);

  const [activeLocale, setActiveLocale] = useState(defaultLocale);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [body, setBody] = useState<object>(EMPTY_DOC);

  const translation = post?.translations.find(
    (row) => row.locale === activeLocale,
  );

  // Load the selected locale's translation into the form.
  useEffect(() => {
    setTitle(translation?.title ?? "");
    setSlug(translation?.slug ?? "");
    setExcerpt(translation?.excerpt ?? "");
    setMetaTitle(translation?.metaTitle ?? "");
    setMetaDescription(translation?.metaDescription ?? "");
    setBody((translation?.body as object) ?? EMPTY_DOC);
  }, [translation]);

  if (isPending)
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );

  if (!post)
    return (
      <Card className="border border-border/30 bg-overlay py-10 text-center text-sm text-white/50">
        Post not found.
      </Card>
    );

  const onSave = async () => {
    try {
      await saveTranslation.mutateAsync({
        locale: activeLocale,
        slug: slug || slugifyName(title),
        title,
        excerpt,
        body: body as never,
        metaTitle,
        metaDescription,
      });
      toast.success(`Saved ${activeLocale.toUpperCase()}`);
    } catch (error) {
      toast.danger((error as Error).message);
    }
  };

  const onStatusChange = async (status: ContentStatus) => {
    try {
      await updateStatus.mutateAsync({ status });
      toast.success(`Post moved to ${status}`);
    } catch (error) {
      toast.danger((error as Error).message);
    }
  };

  const onTranslateAll = async () => {
    try {
      const result = await translate.mutateAsync({});
      toast.success(
        `Translated ${result.translated.length}, skipped ${result.skipped.length}, failed ${result.failed.length}`,
      );
    } catch (error) {
      toast.danger((error as Error).message);
    }
  };

  const isMachine = translation?.isMachineTranslated;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            size="sm"
            variant="ghost"
            onPress={() => router.push("/admin/blog")}
          >
            <CaretLeftIcon size={14} weight="bold" />
            Blog
          </Button>
          <div className="min-w-0">
            <div className="truncate font-semibold text-white">
              {title || "Untitled post"}
            </div>
            <div className="text-[11px] text-white/40">
              /blog/{slug || "…"} · {post.author.name} · {post.category.game}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={post.status} />
          <Button
            isPending={saveTranslation.isPending}
            size="sm"
            variant="ghost"
            onPress={onSave}
          >
            Save
          </Button>
          {post.status === ContentStatus.DRAFT && (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => onStatusChange(ContentStatus.IN_REVIEW)}
            >
              Submit for review
            </Button>
          )}
          {post.status !== ContentStatus.PUBLISHED && (
            <Button
              className="bg-btn-grad border border-accent text-white"
              isPending={updateStatus.isPending}
              size="sm"
              onPress={() => onStatusChange(ContentStatus.PUBLISHED)}
            >
              Publish
            </Button>
          )}
          {post.status === ContentStatus.PUBLISHED && (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => onStatusChange(ContentStatus.DRAFT)}
            >
              Unpublish
            </Button>
          )}
        </div>
      </div>

      {isMachine && (
        <Card className="border border-warning/30 bg-warning/5 px-4 py-2.5 text-xs text-warning">
          This {activeLocale.toUpperCase()} translation was generated by DeepL
          and has not been reviewed. It will not be served publicly until
          approved.
        </Card>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        {/* Derived, not the `body` state: useEditor reads `content` once per
            docKey, and the state is only populated by an effect after the
            first render — passing it would mount the editor empty. */}
        <RichTextEditor
          docKey={`${postId}-${activeLocale}`}
          value={(translation?.body as object) ?? EMPTY_DOC}
          onChange={setBody}
        />

        <div className="flex flex-col gap-4">
          <Card className="border border-border/30 bg-overlay p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Locales</span>
              <Button
                isPending={translate.isPending}
                size="sm"
                variant="ghost"
                onPress={onTranslateAll}
              >
                <TranslateIcon size={14} />
                Translate all
              </Button>
            </div>
            <div className="max-h-72 overflow-y-auto pr-1">
              {localeStatuses?.map((status) => (
                <LocaleRow
                  key={status.locale}
                  isSelected={status.locale === activeLocale}
                  onApprove={async () => {
                    try {
                      await approve.mutateAsync(status.locale);
                      toast.success(`${status.locale.toUpperCase()} approved`);
                    } catch (error) {
                      toast.danger((error as Error).message);
                    }
                  }}
                  onSelect={() => setActiveLocale(status.locale)}
                  status={status}
                />
              ))}
            </div>
          </Card>

          <Card className="border border-border/30 bg-overlay p-4">
            <div className="mb-3 text-sm font-semibold text-white">Details</div>
            <label className={LABEL} htmlFor="post-title">
              Title
            </label>
            <textarea
              className={cn(INPUT, "mb-3 resize-y")}
              id="post-title"
              rows={2}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <label className={LABEL} htmlFor="post-slug">
              Slug
            </label>
            <input
              className={cn(INPUT, "mb-3 font-mono")}
              id="post-slug"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
            />
            <label className={LABEL} htmlFor="post-excerpt">
              Excerpt
            </label>
            <textarea
              className={cn(INPUT, "resize-y")}
              id="post-excerpt"
              rows={3}
              value={excerpt}
              onChange={(event) => setExcerpt(event.target.value)}
            />
          </Card>

          <Card className="border border-border/30 bg-overlay p-4">
            <div className="mb-3 text-sm font-semibold text-white">SEO</div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className={cn(LABEL, "mb-0")}>Meta title</span>
              <CharacterCount
                length={metaTitle.length}
                max={META_TITLE_MAX_LENGTH}
              />
            </div>
            <input
              aria-label="Meta title"
              className={cn(INPUT, "mb-3")}
              value={metaTitle}
              onChange={(event) => setMetaTitle(event.target.value)}
            />
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className={cn(LABEL, "mb-0")}>Meta description</span>
              <CharacterCount
                length={metaDescription.length}
                max={META_DESCRIPTION_MAX_LENGTH}
              />
            </div>
            <textarea
              aria-label="Meta description"
              className={cn(INPUT, "resize-y")}
              rows={4}
              value={metaDescription}
              onChange={(event) => setMetaDescription(event.target.value)}
            />
          </Card>

          <Card className="border border-border/30 bg-overlay p-4 text-[11px] text-white/40">
            {authors?.length ?? 0} authors · {categories?.length ?? 0}{" "}
            categories
          </Card>
        </div>
      </div>
    </div>
  );
}
