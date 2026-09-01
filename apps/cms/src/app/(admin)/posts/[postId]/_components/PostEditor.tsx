"use client";

import { BylinePicker } from "@cms/app/(admin)/_components/BylinePicker";
import { FaqList } from "@cms/app/(admin)/_components/FaqList";
import {
  CharacterCount,
  SelectField,
} from "@cms/app/(admin)/_components/fields";
import { ImageUploadField } from "@cms/app/(admin)/_components/ImageUploadField";
import { createFaqAction } from "@cms/app/(admin)/faq-actions";
import { StatusBadge } from "@cms/app/(admin)/posts/_components/PostTable";
import {
  deletePostAction,
  saveTranslationAction,
  updatePostAction,
  updateStatusAction,
} from "@cms/app/(admin)/posts/[postId]/actions";
import {
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
  PANEL_CLASS,
  TRANSLATION_STATUS_LABELS,
  TRANSLATION_STATUS_STYLES,
} from "@cms/constants/admin";
import {
  DEFAULT_FAQ_HEADING,
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
} from "@cms/constants/content";
import {
  ADMIN_MAIN_PADDING_BOTTOM,
  EDITOR_CONTENT_GAP,
  EDITOR_HEADER_HEIGHT_VAR,
  EDITOR_STICKY_TOP,
  EDITOR_TOOLBAR_TOP,
} from "@cms/constants/editor";
import type {
  Author,
  Post,
  PostTranslation,
  Prisma,
  Tag,
} from "@cms/generated/client";
import type { ActionResult } from "@cms/lib/admin/errors";
import type { EditorFaq, FaqOwner } from "@cms/lib/admin/faqs";
import type {
  AdminAuthorOption,
  AdminCategoryOption,
  AdminTagOption,
} from "@cms/lib/admin/posts";
import { Button, Card, cn, Modal, Switch, Tabs } from "@heroui/react";
import {
  ArrowLeftIcon,
  PlusIcon,
  TrashIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { RichTextEditor } from "./RichTextEditor";

type TranslationStatus = keyof typeof TRANSLATION_STATUS_LABELS;

export interface LocaleStatus {
  locale: PostTranslation["locale"];
  status: TranslationStatus | null;
  isSource: boolean;
}

export interface EditorTranslation {
  locale: PostTranslation["locale"];
  slug: PostTranslation["slug"];
  title: PostTranslation["title"];
  excerpt: string;
  metaTitle: string;
  metaDescription: string;
  faqHeading: string;
  body: Prisma.JsonValue;
  isMachineTranslated: PostTranslation["isMachineTranslated"];
  /// Already formatted — the editor renders it, it does not reason about it.
  lastSaved: string | null;
}

export interface EditorPost {
  id: Post["id"];
  status: Post["status"];
  categoryId: Post["categoryId"];
  authorIds: Author["id"][];
  isFeatured: Post["isFeatured"];
  tagIds: Tag["id"][];
  /// `datetime-local` shape, not a Date — the input owns the format.
  scheduledFor: string | null;
  /// Scheduled, and the date has passed. Derived on the server: the browser clock is not the one
  /// the schedule runs on.
  isOverdue: boolean;
  featuredImageUrl: string;
  featuredImageAlt: string;
  locales: LocaleStatus[];
}

export function PostEditor({
  authors,
  categories,
  faqs,
  post,
  tags,
  translation,
}: {
  authors: AdminAuthorOption[];
  categories: AdminCategoryOption[];
  faqs: EditorFaq[];
  post: EditorPost;
  tags: AdminTagOption[];
  translation: EditorTranslation;
}) {
  const owner: FaqOwner = { kind: "post", id: post.id };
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
  // A flag rather than a diff: the body is a Tiptap document, and stringifying a long article on
  // every keystroke to learn something every change handler already knows would be wasteful.
  const [isDirty, setIsDirty] = useState(false);

  const isLive = post.status === "PUBLISHED";

  /**
   * Everything pinned under the header needs to know how tall it is, and it wraps: one row on a
   * wide window, two or three as the window narrows and the buttons stop fitting. A fixed offset
   * put the body toolbar underneath it — invisible at 760px — so it is measured instead.
   */
  const headerRef = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState(EDITOR_TOOLBAR_TOP);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const observer = new ResizeObserver(() =>
      setHeaderHeight(header.getBoundingClientRect().height),
    );
    observer.observe(header);

    return () => observer.disconnect();
  }, []);

  const set = (key: keyof EditorTranslation, value: string) => {
    setIsDirty(true);
    setForm((current) => ({ ...current, [key]: value }));
  };

  const setSetting = <K extends keyof typeof settings>(
    key: K,
    value: (typeof settings)[K],
  ) => {
    setIsDirty(true);
    setSettings((current) => ({ ...current, [key]: value }));
  };

  // Actions return the reason rather than throw it, because a thrown message is redacted in a
  // production build. A throw that still arrives here is a bug, not a guard, so it is caught too.
  const run = (action: () => Promise<ActionResult>) =>
    startTransition(async () => {
      setError(null);
      try {
        const result = await action();
        if (result?.error) setError(result.error);
      } catch (caught) {
        setError((caught as Error).message);
      }
    });

  // Both halves of a save: the translation carries the words, the post carries what is the same
  // in every language. The editor presents them as one action.
  const saveEverything = async () => {
    // The words first, and only if they landed: a rejected slug must not leave the sidebar's
    // settings saved against a translation that was never written.
    const saved = await saveTranslationAction(post.id, form.locale, {
      slug: form.slug,
      title: form.title,
      excerpt: form.excerpt || null,
      metaTitle: form.metaTitle || null,
      metaDescription: form.metaDescription || null,
      faqHeading: form.faqHeading || null,
      body,
    });
    if (saved?.error) return saved;

    const updated = await updatePostAction(post.id, {
      ...settings,
      // Cleared fields go as null so a cover can actually be removed.
      featuredImageUrl: settings.featuredImageUrl.trim() || null,
      featuredImageAlt: settings.featuredImageAlt.trim() || null,
    });
    if (updated?.error) return updated;

    setIsDirty(false);
  };

  return (
    <div
      className="flex flex-col gap-4"
      style={
        { [EDITOR_HEADER_HEIGHT_VAR]: `${headerHeight}px` } as CSSProperties
      }
    >
      {/* Sticky, because a 2,000-word article scrolls the only Publish button off the screen and
          an editor should never have to travel to save. The negative margin lets it cover the
          page padding it would otherwise leave content showing through. */}
      <div
        className="-mt-7 sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-border/40 border-b bg-background/95 pt-7 pb-3 backdrop-blur"
        ref={headerRef}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Link
            aria-label="Back to Blog"
            className="flex shrink-0 items-center gap-1.5 rounded-md border border-border/50 px-2.5 py-1.5 font-bold text-foreground/70 text-xs transition-colors hover:border-accent/40 hover:text-foreground"
            href="/posts"
          >
            <ArrowLeftIcon size={12} weight="bold" />
            Blog
          </Link>
          <div className="min-w-0">
            <div className="truncate font-bold text-foreground text-sm">
              {form.title || "Untitled post"}
            </div>
            <div className="truncate text-[11px] text-foreground/40">
              {form.lastSaved ? `Saved ${form.lastSaved}` : "Never saved"}
              {isDirty && (
                <span className="ms-1.5 text-warning">· Unsaved changes</span>
              )}
            </div>
          </div>
        </div>

        {/* Three groups, not one row of six: what the post *is* (status, locale), what you can do
            to it, and the one action that cannot be undone. Evenly spaced they read as a row of
            interchangeable chips, and delete sat close enough to Publish to be hit by accident. */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge isOverdue={post.isOverdue} status={post.status} />

            {/* Moved out of the sidebar's last card: with 21 locales this is the control an editor
                reaches for most, and it was the one furthest from their hand. */}
            <SelectField
              className="w-auto min-w-40 py-1.5"
              label="Locale"
              onChange={(locale) =>
                router.push(`/posts/${post.id}?locale=${locale}` as Route)
              }
              options={post.locales.map((status) => ({
                id: status.locale,
                label: `${status.locale.toUpperCase()} · ${localeStatusLabel(status)}`,
              }))}
              value={form.locale}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              isDisabled={isPending}
              onPress={() =>
                run(async () => {
                  // A publish that saves nothing first would put the previous draft live, so a
                  // failed save stops here and says why.
                  const saved = await saveEverything();
                  if (saved?.error) return saved;

                  return isLive
                    ? undefined
                    : updateStatusAction(post.id, "PUBLISHED");
                })
              }
              size="sm"
              variant="primary"
            >
              {isLive ? "Update" : "Publish"}
            </Button>
          </div>

          {/* Behind a rule and set apart: deleting takes every locale and the revision history
              with it, and it used to sit a few pixels from Publish. */}
          <div className="flex items-center gap-2 border-border/40 border-s ps-4">
            <DeleteButton
              isPending={isPending}
              localeCount={
                post.locales.filter((locale) => locale.status).length
              }
              onConfirm={() => run(() => deletePostAction(post.id))}
              title={form.title}
            />
          </div>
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
        <div className="flex min-w-0 flex-col gap-3">
          {/* The headline is the post. It used to be a textarea in the fourth card of the right
              rail, which put the most important field on the screen furthest from the eye. */}
          <div className={cn(PANEL_CLASS, "flex flex-col gap-2 px-5 py-4")}>
            <input
              aria-label="Post title"
              className="w-full bg-transparent font-bold text-foreground text-2xl outline-none placeholder:text-foreground/20"
              onChange={(event) => set("title", event.target.value)}
              placeholder="Untitled post"
              value={form.title}
            />
            <div className="flex items-center font-mono text-[11px]">
              <span className="shrink-0 text-foreground/30">
                bloxswaps.com/blog/
              </span>
              <input
                aria-label="Slug"
                className="min-w-0 flex-1 bg-transparent text-foreground/70 outline-none placeholder:text-foreground/20"
                onChange={(event) => set("slug", event.target.value)}
                placeholder="slug"
                value={form.slug}
              />
            </div>
          </div>

          {/* No `stickyTop`: the default is the header's measured height, and this is the screen
              that has one. A fixed 78 put the toolbar underneath it once the header wrapped. */}
          <RichTextEditor
            body={translation.body}
            onChange={(document) => {
              setIsDirty(true);
              setBody(document);
            }}
            stickyTop={EDITOR_STICKY_TOP}
          />

          {/* Under the body, where it renders on the article — not in the rail, which is for the
              post's settings and is too narrow for an answer editor. */}
          <FaqList
            faqs={faqs}
            locale={form.locale}
            onAdd={() => run(() => createFaqAction(owner))}
            owner={owner}
          />
        </div>

        {/* Pinned under the page header, because these are the fields an editor reaches for while
            reading the body — scrolling down to the tags used to mean losing the paragraph that
            prompted them. Sticky only from `xl`, where the rail is a column beside the article;
            stacked below that it would cover the body it belongs to.

            The height clamp is what makes it usable on a short viewport: a sticky panel taller
            than the space left under the header pins its top and puts its own bottom out of
            reach, so it scrolls internally instead. */}
        <div
          className="xl:sticky xl:flex xl:max-h-[var(--rail-max-height)] xl:flex-col xl:overflow-hidden"
          style={
            {
              // The shell's bottom padding is subtracted as well as the header: the rail's travel
              // ends at its parent's edge, and a rail taller than that gets pushed up under the
              // header for the last stretch of the scroll, hiding the tabs.
              "--rail-max-height": `calc(100dvh - ${EDITOR_STICKY_TOP} - ${ADMIN_MAIN_PADDING_BOTTOM}px - ${EDITOR_CONTENT_GAP}px)`,
              top: EDITOR_STICKY_TOP,
            } as CSSProperties
          }
        >
          {/* Five stacked cards made the rail a 1,400px scroll where the locale list — the thing
              an editor checks most — sat at the very bottom. Three panels fit on one screen. */}
          <Tabs
            className={cn(
              PANEL_CLASS,
              // Load-bearing, not decoration. The tabs that are not selected are still laid out,
              // and unclipped they spilled 131px past the rail — which grew the document, which
              // made the page scroll, which dragged the rail and its tabs out of view. The
              // rounded corners are the visible half of what this does.
              "overflow-hidden",
              // `min-h-0` is what lets the panel shrink instead of pushing the rail past its
              // clamp — a flex child refuses to go below its content height without it.
              "xl:flex xl:min-h-0 xl:flex-1 xl:flex-col",
            )}
            defaultSelectedKey="post"
          >
            {/* The indicator is a per-item selection marker, so it lives inside each tab — rendered
              beside them it has no item context and throws. */}
            {/* Transparent: HeroUI fills the list with a raised panel colour by default, which put
                a second slab on top of the card the rail already is. The bottom border is the only
                separation the header needs. */}
            <Tabs.List className="shrink-0 border-border/40 border-b bg-transparent px-2">
              <Tabs.Tab id="post">
                Post
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="seo">
                SEO
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="locales">
                Locales
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel
              className="flex flex-col gap-5 p-5 xl:min-h-0 xl:flex-1 xl:overflow-y-auto"
              id="post"
            >
              <Group label="Featured image">
                <ImageUploadField
                  onChange={(url) => setSetting("featuredImageUrl", url)}
                  value={settings.featuredImageUrl}
                />
                <input
                  aria-label="Alt text"
                  className={FIELD_INPUT_CLASS}
                  onChange={(event) =>
                    setSetting("featuredImageAlt", event.target.value)
                  }
                  placeholder="Alt text"
                  value={settings.featuredImageAlt}
                />
              </Group>

              <Group label="Category">
                <SelectField
                  label="Category"
                  onChange={(categoryId) =>
                    setSetting("categoryId", categoryId)
                  }
                  options={categories.map((category) => ({
                    id: category.id,
                    label: category.name,
                  }))}
                  value={settings.categoryId}
                />
              </Group>

              <Group label="Byline">
                <BylinePicker
                  authors={authors}
                  onChange={(authorIds) => setSetting("authorIds", authorIds)}
                  selected={settings.authorIds}
                />
              </Group>

              <Group label="Tags">
                <TagPicker
                  onChange={(tagIds) => setSetting("tagIds", tagIds)}
                  selected={settings.tagIds}
                  tags={tags}
                />
              </Group>

              <Switch
                isSelected={settings.isFeatured}
                onChange={(isFeatured) => setSetting("isFeatured", isFeatured)}
                size="sm"
              >
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
                <Switch.Content className="text-foreground/80 text-xs">
                  Feature in the blog carousel
                </Switch.Content>
              </Switch>

              {/* Scheduling is the only way to reach SCHEDULED, and it makes no sense once a post
                is already live. */}
              {!isLive && (
                <Group label="Publish at">
                  <input
                    aria-label="Publish at"
                    className={FIELD_INPUT_CLASS}
                    onChange={(event) => {
                      setIsDirty(true);
                      setScheduledFor(event.target.value);
                    }}
                    type="datetime-local"
                    value={scheduledFor}
                  />
                  <Button
                    className="w-full"
                    isDisabled={isPending || !scheduledFor}
                    onPress={() =>
                      run(async () => {
                        const saved = await saveEverything();
                        if (saved?.error) return saved;

                        return updateStatusAction(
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
                </Group>
              )}
            </Tabs.Panel>

            <Tabs.Panel
              className="flex flex-col gap-4 p-5 xl:min-h-0 xl:flex-1 xl:overflow-y-auto"
              id="seo"
            >
              <div>
                <div className="mb-1.5 flex items-baseline justify-between">
                  <span className={cn(FIELD_LABEL_CLASS, "mb-0")}>
                    Meta title
                  </span>
                  <CharacterCount
                    length={form.metaTitle.length}
                    max={META_TITLE_MAX_LENGTH}
                  />
                </div>
                <input
                  aria-label="Meta title"
                  className={FIELD_INPUT_CLASS}
                  onChange={(event) => set("metaTitle", event.target.value)}
                  placeholder={form.title || "Falls back to the post title"}
                  value={form.metaTitle}
                />
              </div>

              <div>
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
                  className={cn(FIELD_INPUT_CLASS, "resize-y")}
                  onChange={(event) =>
                    set("metaDescription", event.target.value)
                  }
                  rows={4}
                  value={form.metaDescription}
                />
              </div>

              <Group label="Excerpt">
                <textarea
                  aria-label="Excerpt"
                  className={cn(FIELD_INPUT_CLASS, "resize-y")}
                  onChange={(event) => set("excerpt", event.target.value)}
                  rows={3}
                  value={form.excerpt}
                />
              </Group>

              {/* The heading above the FAQ list at the foot of the article. It is a field of this
                  translation like the three above it, so it lives with them and saves with them —
                  beside the list it would have sat next to a button that saves a row, not this. */}
              <Group label="FAQ heading">
                <input
                  aria-label="FAQ heading"
                  className={FIELD_INPUT_CLASS}
                  onChange={(event) => set("faqHeading", event.target.value)}
                  placeholder={DEFAULT_FAQ_HEADING}
                  value={form.faqHeading}
                />
              </Group>
            </Tabs.Panel>

            {/* Not in the mockup, kept from the panel this replaces: it is the only place an editor
              can see which locales are missing or awaiting review, all at once. The header's
              switcher answers "take me to one"; this answers "which ones need me". */}
            <Tabs.Panel
              className="flex flex-col gap-2 p-4 xl:min-h-0 xl:flex-1 xl:overflow-y-auto"
              id="locales"
            >
              <p className="px-1 pb-1 text-[11px] text-foreground/40">
                {
                  post.locales.filter((locale) => locale.status === "APPROVED")
                    .length
                }{" "}
                of {post.locales.length} approved.
              </p>
              <div className="max-h-112 overflow-y-auto pr-1">
                {post.locales.map((status) => (
                  <LocaleRow
                    isSelected={status.locale === form.locale}
                    key={status.locale}
                    postId={post.id}
                    status={status}
                  />
                ))}
              </div>
            </Tabs.Panel>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

const localeStatusLabel = (status: LocaleStatus) =>
  status.isSource
    ? "Source"
    : status.status
      ? TRANSLATION_STATUS_LABELS[status.status]
      : "Not translated";

/// A labelled stack. The rail is a column of small field groups, and every one of them was
/// repeating the same label span and the same gap.
function Group({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className={cn(FIELD_LABEL_CLASS, "mb-0")}>{label}</span>
      {children}
    </div>
  );
}

/// Attached tags first, then what is left to attach. Removal is a real button with a real label
/// rather than a `×` character behind a `title`, which no touch device ever shows.
function TagPicker({
  onChange,
  selected,
  tags,
}: {
  onChange: (tagIds: Tag["id"][]) => void;
  selected: Tag["id"][];
  tags: AdminTagOption[];
}) {
  const available = tags.filter((tag) => !selected.includes(tag.id));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5">
        {selected.length === 0 && (
          <span className="text-[11px] text-foreground/30">No tags</span>
        )}
        {selected.map((tagId) => (
          <button
            className="flex items-center gap-1.5 rounded-full bg-accent/15 py-0.5 pr-1.5 pl-2.5 font-bold text-[11px] text-accent transition-colors hover:bg-accent/25"
            key={tagId}
            onClick={() => onChange(selected.filter((id) => id !== tagId))}
            type="button"
          >
            {tags.find((tag) => tag.id === tagId)?.name ?? tagId}
            <XIcon aria-label="Remove tag" size={9} weight="bold" />
          </button>
        ))}
      </div>

      {available.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-border/30 border-t pt-2">
          {available.map((tag) => (
            <button
              className="flex items-center gap-1 rounded-full border border-border/50 py-0.5 pr-2.5 pl-1.5 font-bold text-[11px] text-foreground/60 transition-colors hover:border-accent/40 hover:text-foreground"
              key={tag.id}
              onClick={() => onChange([...selected, tag.id])}
              type="button"
            >
              <PlusIcon size={9} weight="bold" />
              {tag.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/// Deleting takes every locale and the revision history with it, so it asks first.
function DeleteButton({
  isPending,
  localeCount,
  onConfirm,
  title,
}: {
  isPending: boolean;
  localeCount: number;
  onConfirm: () => void;
  title: PostTranslation["title"];
}) {
  return (
    <Modal>
      <Modal.Trigger>
        <Button aria-label="Delete post" isIconOnly size="sm" variant="ghost">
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
                  “{title || "Untitled post"}” and all {localeCount} of its
                  translations will be removed, along with their revision
                  history. Published URLs will start returning 404s.
                </Modal.Body>
                <Modal.Footer className="justify-end gap-2">
                  <Button onPress={close} size="sm" variant="ghost">
                    Cancel
                  </Button>
                  <Button
                    isDisabled={isPending}
                    onPress={onConfirm}
                    size="sm"
                    variant="danger"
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
  );
}

function LocaleRow({
  isSelected,
  postId,
  status,
}: {
  isSelected: boolean;
  postId: Post["id"];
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
        {localeStatusLabel(status)}
      </span>
    </button>
  );
}
