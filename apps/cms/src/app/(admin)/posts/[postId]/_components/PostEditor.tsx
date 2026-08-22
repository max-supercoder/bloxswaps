"use client";

import { Button, Card, cn, Modal } from "@heroui/react";
import { TrashIcon } from "@phosphor-icons/react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Prisma } from "../../../../../../generated/client";
import {
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
  TRANSLATION_STATUS_LABELS,
  TRANSLATION_STATUS_STYLES,
} from "../../../../../constants/admin";
import type {
  AdminAuthorOption,
  AdminCategoryOption,
  AdminTagOption,
} from "../../../../../lib/admin/posts";
import { CharacterCount } from "../../../_components/fields";
import { StatusBadge } from "../../_components/PostTable";
import {
  deletePostAction,
  saveTranslationAction,
  updatePostAction,
  updateStatusAction,
} from "../actions";
import { RichTextEditor } from "./RichTextEditor";

type TranslationStatus = keyof typeof TRANSLATION_STATUS_LABELS;

export interface LocaleStatus {
  locale: string;
  status: TranslationStatus | null;
  isSource: boolean;
}

export interface EditorTranslation {
  locale: string;
  slug: string;
  title: string;
  excerpt: string;
  metaTitle: string;
  metaDescription: string;
  body: Prisma.JsonValue;
  isMachineTranslated: boolean;
  lastSaved: string | null;
}

export interface EditorPost {
  id: string;
  status: "DRAFT" | "IN_REVIEW" | "SCHEDULED" | "PUBLISHED";
  categoryId: string;
  authorIds: string[];
  isFeatured: boolean;
  tagIds: string[];
  scheduledFor: string | null;
  featuredImageUrl: string;
  featuredImageAlt: string;
  locales: LocaleStatus[];
}

// Google truncates around these, so the counters warn rather than hard-limit.
const META_TITLE_MAX_LENGTH = 60;
const META_DESCRIPTION_MAX_LENGTH = 160;

const SIDEBAR_CARD = "border border-border/30 bg-overlay p-4";
const CARD_TITLE = "mb-3 font-semibold text-foreground text-sm";

export function PostEditor({
  authors,
  categories,
  post,
  tags,
  translation,
}: {
  authors: AdminAuthorOption[];
  categories: AdminCategoryOption[];
  post: EditorPost;
  tags: AdminTagOption[];
  translation: EditorTranslation;
}) {
  const router = useRouter();
  const [form, setForm] = useState(translation);
  const [settings, setSettings] = useState({
    categoryId: post.categoryId,
    authorIds: post.authorIds,
    isFeatured: post.isFeatured,
    tagIds: post.tagIds,
    featuredImageUrl: post.featuredImageUrl,
    featuredImageAlt: post.featuredImageAlt,
  });
  const [body, setBody] = useState<Prisma.InputJsonValue>(
    (translation.body as Prisma.InputJsonValue) ?? { type: "doc", content: [] },
  );
  const [scheduledFor, setScheduledFor] = useState(post.scheduledFor ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isLive = post.status === "PUBLISHED";

  const set = (key: keyof EditorTranslation, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const setSetting = <K extends keyof typeof settings>(
    key: K,
    value: (typeof settings)[K],
  ) => setSettings((current) => ({ ...current, [key]: value }));

  const run = (action: () => Promise<void>) =>
    startTransition(async () => {
      setError(null);
      try {
        await action();
      } catch (caught) {
        setError((caught as Error).message);
      }
    });

  // Both halves of a save: the translation carries the words, the post carries what is the same
  // in every language. The editor presents them as one action.
  const saveEverything = async () => {
    await saveTranslationAction(post.id, form.locale, {
      slug: form.slug,
      title: form.title,
      excerpt: form.excerpt || null,
      metaTitle: form.metaTitle || null,
      metaDescription: form.metaDescription || null,
      body,
    });
    await updatePostAction(post.id, {
      ...settings,
      // Cleared fields go as null so a cover can actually be removed.
      featuredImageUrl: settings.featuredImageUrl.trim() || null,
      featuredImageAlt: settings.featuredImageAlt.trim() || null,
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            onPress={() => router.push("/posts")}
            size="sm"
            variant="outline"
          >
            ‹ Blog
          </Button>
          <div className="min-w-0">
            <div className="truncate font-bold text-foreground">
              {form.title || "Untitled post"}
            </div>
            <div className="truncate text-[11px] text-foreground/40">
              bloxswaps.com/blog/{form.slug || "…"}
              {form.lastSaved && ` · last saved ${form.lastSaved}`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={post.status} />
          {post.status === "DRAFT" && (
            <Button
              isDisabled={isPending}
              onPress={() =>
                run(() => updateStatusAction(post.id, "IN_REVIEW"))
              }
              size="sm"
              variant="ghost"
            >
              Submit for review
            </Button>
          )}
          <Button
            isDisabled={isPending}
            onPress={() => run(saveEverything)}
            size="sm"
            variant="outline"
          >
            Save draft
          </Button>
          {/* One button, two labels: on a live post there is no status left to change, so it
              simply saves the edit. */}
          <Button
            className="border border-accent bg-accent text-accent-foreground"
            isDisabled={isPending}
            onPress={() =>
              run(async () => {
                await saveEverything();
                if (!isLive) await updateStatusAction(post.id, "PUBLISHED");
              })
            }
            size="sm"
          >
            {isLive ? "Update" : "Publish"}
          </Button>
          {isLive && (
            <Button
              isDisabled={isPending}
              onPress={() => run(() => updateStatusAction(post.id, "DRAFT"))}
              size="sm"
              variant="ghost"
            >
              Unpublish
            </Button>
          )}
          {/* Deleting takes every locale and the revision history with it, so it asks first. */}
          <Modal>
            <Modal.Trigger>
              <Button aria-label="Delete post" size="sm" variant="ghost">
                <TrashIcon size={14} />
              </Button>
            </Modal.Trigger>
            <Modal.Backdrop className="bg-black/80" variant="opaque">
              <Modal.Container className="w-full max-w-md" placement="center">
                <Modal.Dialog>
                  {({ close }) => (
                    <>
                      <Modal.CloseTrigger />
                      <Modal.Header>
                        <Modal.Heading className="font-bold text-foreground text-lg">
                          Delete this post?
                        </Modal.Heading>
                      </Modal.Header>
                      <Modal.Body className="text-foreground/70 text-sm">
                        “{form.title || "Untitled post"}” and all{" "}
                        {post.locales.filter((locale) => locale.status).length}{" "}
                        of its translations will be removed, along with their
                        revision history. Published URLs will start returning
                        404s.
                      </Modal.Body>
                      <Modal.Footer className="justify-end gap-2">
                        <Button onPress={close} size="sm" variant="ghost">
                          Cancel
                        </Button>
                        <Button
                          className="bg-danger text-danger-foreground"
                          isDisabled={isPending}
                          onPress={() => run(() => deletePostAction(post.id))}
                          size="sm"
                        >
                          Delete
                        </Button>
                      </Modal.Footer>
                    </>
                  )}
                </Modal.Dialog>
              </Modal.Container>
            </Modal.Backdrop>
          </Modal>
        </div>
      </div>

      {error && (
        <Card className="border border-danger/30 bg-danger/5 px-4 py-2.5 text-danger text-xs">
          {error}
        </Card>
      )}

      {form.isMachineTranslated && (
        <Card className="border border-warning/30 bg-warning/5 px-4 py-2.5 text-warning text-xs">
          This {form.locale.toUpperCase()} translation was generated by DeepL
          and has not been reviewed. It will not be served publicly until
          approved.
        </Card>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <RichTextEditor body={translation.body} onChange={setBody} />

        <div className="flex flex-col gap-4">
          <Card className={SIDEBAR_CARD}>
            <div className={CARD_TITLE}>Page title</div>
            <textarea
              aria-label="Page title"
              className={cn(FIELD_INPUT_CLASS, "mb-3 resize-y text-sm")}
              onChange={(event) => set("title", event.target.value)}
              rows={2}
              value={form.title}
            />
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className={cn(FIELD_LABEL_CLASS, "mb-0")}>Slug</span>
              <span className="truncate text-[10px] text-foreground/30">
                bloxswaps.com/blog/
              </span>
            </div>
            <input
              aria-label="Slug"
              className={cn(FIELD_INPUT_CLASS, "font-mono")}
              onChange={(event) => set("slug", event.target.value)}
              value={form.slug}
            />
          </Card>

          <Card className={SIDEBAR_CARD}>
            <div className={CARD_TITLE}>Featured image</div>
            {settings.featuredImageUrl ? (
              // biome-ignore lint/performance/noImgElement: an arbitrary editor-supplied URL
              <img
                alt={settings.featuredImageAlt}
                className="mb-3 aspect-video w-full rounded-md border border-border/40 object-cover"
                src={settings.featuredImageUrl}
              />
            ) : (
              <div className="mb-3 flex aspect-video w-full flex-col items-center justify-center gap-1 rounded-md border border-border/50 border-dashed text-center">
                <span className="text-foreground/40 text-xs">
                  Paste an image URL below
                </span>
                <span className="text-[10px] text-foreground/25">
                  1920×1080 recommended
                </span>
              </div>
            )}
            {/* Upload lands with the media endpoint; until then a URL can still be pasted, which
                is how every cover in the migrated content already got here. */}
            <input
              aria-label="Featured image URL"
              className={cn(FIELD_INPUT_CLASS, "mb-3")}
              onChange={(event) =>
                setSetting("featuredImageUrl", event.target.value)
              }
              placeholder="https://…"
              value={settings.featuredImageUrl}
            />
            <span className={FIELD_LABEL_CLASS}>Alt text</span>
            <input
              aria-label="Alt text"
              className={FIELD_INPUT_CLASS}
              onChange={(event) =>
                setSetting("featuredImageAlt", event.target.value)
              }
              value={settings.featuredImageAlt}
            />
          </Card>

          <Card className={SIDEBAR_CARD}>
            <div className={CARD_TITLE}>Organisation</div>

            <span className={FIELD_LABEL_CLASS}>Category</span>
            <select
              aria-label="Category"
              className={cn(FIELD_INPUT_CLASS, "mb-4")}
              onChange={(event) => setSetting("categoryId", event.target.value)}
              value={settings.categoryId}
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.game}
                </option>
              ))}
            </select>

            <span className={FIELD_LABEL_CLASS}>Author</span>
            <div className="mb-4 flex flex-col gap-1.5">
              {authors.map((author) => (
                <label
                  className="flex items-center gap-2 text-foreground/80 text-xs"
                  key={author.id}
                >
                  <input
                    checked={settings.authorIds.includes(author.id)}
                    onChange={(event) =>
                      setSetting(
                        "authorIds",
                        event.target.checked
                          ? [...settings.authorIds, author.id]
                          : settings.authorIds.filter((id) => id !== author.id),
                      )
                    }
                    type="checkbox"
                  />
                  {author.name}
                </label>
              ))}
            </div>

            <span className={FIELD_LABEL_CLASS}>Tags</span>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {settings.tagIds.length === 0 && (
                <span className="text-[11px] text-foreground/30">No tags</span>
              )}
              {settings.tagIds.map((tagId) => (
                <button
                  className="flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 font-bold text-[11px] text-accent"
                  key={tagId}
                  onClick={() =>
                    setSetting(
                      "tagIds",
                      settings.tagIds.filter((id) => id !== tagId),
                    )
                  }
                  title="Remove tag"
                  type="button"
                >
                  {tags.find((tag) => tag.id === tagId)?.name ?? tagId} ×
                </button>
              ))}
            </div>
            <div className="mb-4 flex flex-wrap gap-1.5">
              {tags
                .filter((tag) => !settings.tagIds.includes(tag.id))
                .map((tag) => (
                  <button
                    className="rounded-full border border-border/50 px-2 py-0.5 font-bold text-[11px] text-foreground/60 transition-colors hover:border-accent/40 hover:text-foreground"
                    key={tag.id}
                    onClick={() =>
                      setSetting("tagIds", [...settings.tagIds, tag.id])
                    }
                    type="button"
                  >
                    + {tag.name}
                  </button>
                ))}
            </div>

            <label className="mb-4 flex items-center gap-2 text-foreground/70 text-xs">
              <input
                checked={settings.isFeatured}
                onChange={(event) =>
                  setSetting("isFeatured", event.target.checked)
                }
                type="checkbox"
              />
              Feature in the blog carousel
            </label>

            {/* Scheduling is the only way to reach SCHEDULED, and it makes no sense once a post
                is already live. */}
            {!isLive && (
              <>
                <span className={FIELD_LABEL_CLASS}>Publish at</span>
                <input
                  aria-label="Publish at"
                  className={cn(FIELD_INPUT_CLASS, "mb-2")}
                  onChange={(event) => setScheduledFor(event.target.value)}
                  type="datetime-local"
                  value={scheduledFor}
                />
                <Button
                  className="w-full"
                  isDisabled={isPending || !scheduledFor}
                  onPress={() =>
                    run(async () => {
                      await saveEverything();
                      await updateStatusAction(
                        post.id,
                        "SCHEDULED",
                        scheduledFor,
                      );
                    })
                  }
                  size="sm"
                  variant="outline"
                >
                  Schedule
                </Button>
              </>
            )}
          </Card>

          <Card className={SIDEBAR_CARD}>
            <div className={CARD_TITLE}>SEO</div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className={cn(FIELD_LABEL_CLASS, "mb-0")}>Meta title</span>
              <CharacterCount
                length={form.metaTitle.length}
                max={META_TITLE_MAX_LENGTH}
              />
            </div>
            <input
              aria-label="Meta title"
              className={cn(FIELD_INPUT_CLASS, "mb-3")}
              onChange={(event) => set("metaTitle", event.target.value)}
              value={form.metaTitle}
            />
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className={cn(FIELD_LABEL_CLASS, "mb-0")}>
                Meta description
              </span>
              <CharacterCount
                length={form.metaDescription.length}
                max={META_DESCRIPTION_MAX_LENGTH}
              />
            </div>
            <textarea
              aria-label="Meta description"
              className={cn(FIELD_INPUT_CLASS, "mb-3 resize-y")}
              onChange={(event) => set("metaDescription", event.target.value)}
              rows={4}
              value={form.metaDescription}
            />
            <span className={FIELD_LABEL_CLASS}>Excerpt</span>
            <textarea
              aria-label="Excerpt"
              className={cn(FIELD_INPUT_CLASS, "resize-y")}
              onChange={(event) => set("excerpt", event.target.value)}
              rows={3}
              value={form.excerpt}
            />
          </Card>

          {/* Not in the mockup, kept from the panel this replaces: it is the only place an editor
              can see which locales are missing or awaiting review. */}
          <Card className={SIDEBAR_CARD}>
            <div className={CARD_TITLE}>Locales</div>
            <div className="max-h-72 overflow-y-auto pr-1">
              {post.locales.map((status) => (
                <LocaleRow
                  isSelected={status.locale === form.locale}
                  key={status.locale}
                  postId={post.id}
                  status={status}
                />
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function LocaleRow({
  isSelected,
  postId,
  status,
}: {
  isSelected: boolean;
  postId: string;
  status: LocaleStatus;
}) {
  const router = useRouter();

  return (
    <button
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
        isSelected ? "bg-accent/10" : "hover:bg-surface/60",
      )}
      onClick={() =>
        router.push(`/posts/${postId}?locale=${status.locale}` as Route)
      }
      type="button"
    >
      <span
        className={cn(
          "w-7 font-extrabold text-[11px]",
          isSelected ? "text-accent" : "text-foreground/70",
        )}
      >
        {status.locale.toUpperCase()}
      </span>
      <span
        className={cn(
          "rounded-full border px-2 py-0.5 font-bold text-[10px]",
          status.status
            ? TRANSLATION_STATUS_STYLES[status.status]
            : "border-border/50 bg-default/40 text-foreground/40",
        )}
      >
        {status.isSource
          ? "Source"
          : status.status
            ? TRANSLATION_STATUS_LABELS[status.status]
            : "Not translated"}
      </span>
    </button>
  );
}
