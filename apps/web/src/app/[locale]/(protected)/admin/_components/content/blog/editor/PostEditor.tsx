"use client";

import {
  defaultLocale,
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
  slugifyName,
} from "@bloxswaps/common";
import type { Author, Category, Post, Tag } from "@bloxswaps/database";
import { ContentStatus, TranslationStatus } from "@bloxswaps/database";
import type {
  AuthorResponseDto,
  LocaleTranslationStatusResponseDto,
  PostAuthorResponseDto,
  PostRevisionResponseDto,
  PostTagResponseDto,
} from "@bloxswaps/dto";
import {
  Button,
  Card,
  cn,
  ListBox,
  Modal,
  Select,
  Spinner,
  Switch,
  toast,
} from "@heroui/react";
import {
  CaretDownIcon,
  CaretLeftIcon,
  CaretUpIcon,
  ClockCounterClockwiseIcon,
  PlusIcon,
  TranslateIcon,
  TrashIcon,
  XIcon,
} from "@phosphor-icons/react";
import {
  useAuthorsQuery,
  useCategoriesQuery,
  useCreateTag,
  useDeletePost,
  usePostQuery,
  usePostRevisionsQuery,
  usePostTranslationMutations,
  usePostTranslationsQuery,
  usePublishPost,
  useTagsQuery,
  useUpdatePost,
  useUpdatePostStatus,
} from "@web/src/hooks/admin/useContentQueries";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { adminRoute } from "../../../routes";
import {
  CharacterCount,
  DateTimeField,
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
  FIELD_POPOVER_CLASS,
  ImageUploadField,
} from "../../fields";
import {
  TRANSLATION_STATUS_LABELS,
  TRANSLATION_STATUS_STYLES,
} from "../constants";
import StatusBadge from "../StatusBadge";
import { EMPTY_DOC, type TiptapDocument } from "./constants";
import RichTextEditor from "./RichTextEditor";

/**
 * Assigns tags to the post and creates missing ones without leaving the editor. The list is the
 * post's whole tag set on every change, because `updatePost` `set`s it — sending only additions
 * would make removing a tag impossible.
 */
function TagPicker({
  tags,
  onChange,
}: {
  tags: PostTagResponseDto[];
  onChange: (tagIds: Tag["id"][]) => void;
}) {
  const { data: allTags } = useTagsQuery();
  const createTag = useCreateTag();
  const [query, setQuery] = useState("");

  const assignedIds = tags.map((tag) => tag.id);
  const search = query.trim().toLowerCase();

  const matches = (allTags ?? []).filter(
    (tag) =>
      !assignedIds.includes(tag.id) && tag.name.toLowerCase().includes(search),
  );
  // An existing name must attach the existing tag rather than create a second one at a suffixed
  // slug, so the create affordance hides as soon as the name is taken.
  const isTaken = (allTags ?? []).some(
    (tag) => tag.name.toLowerCase() === search,
  );

  const assign = (tagId: Tag["id"]) => {
    onChange([...assignedIds, tagId]);
    setQuery("");
  };

  // The slug is left to the API, which derives it from the name — the same rule the Tags screen
  // follows, kept in one place rather than repeated here.
  const create = () => {
    if (!search || isTaken) return;
    createTag.mutate(
      { name: query.trim() },
      { onSuccess: (tag) => assign(tag.id) },
    );
  };

  return (
    <>
      <span className={FIELD_LABEL_CLASS}>Tags</span>

      {tags.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag.id}
              className="flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent"
            >
              {tag.name}
              <button
                aria-label={`Remove ${tag.name}`}
                className="transition-colors hover:text-white"
                type="button"
                onClick={() =>
                  onChange(assignedIds.filter((id) => id !== tag.id))
                }
              >
                <XIcon size={11} weight="bold" />
              </button>
            </span>
          ))}
        </div>
      )}

      <input
        aria-label="Add a tag"
        className={FIELD_INPUT_CLASS}
        placeholder="Search or create a tag"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          // An empty box matches every tag, so Enter would otherwise assign an arbitrary one.
          if (!search) return;
          // Enter takes the first match when there is one, so the common case is type-and-enter.
          const first = matches[0];
          if (first) assign(first.id);
          else create();
        }}
      />

      {search && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {matches.slice(0, 8).map((tag) => (
            <button
              key={tag.id}
              className="rounded-full border border-border/50 px-2 py-0.5 text-[11px] font-bold text-white/60 transition-colors hover:border-accent/40 hover:text-white"
              type="button"
              onClick={() => assign(tag.id)}
            >
              {tag.name}
            </button>
          ))}
          {!isTaken && (
            <button
              className="rounded-full border border-accent/50 px-2 py-0.5 text-[11px] font-bold text-accent transition-colors hover:bg-accent/10"
              disabled={createTag.isPending}
              type="button"
              onClick={create}
            >
              <PlusIcon className="inline" size={10} weight="bold" /> Create “
              {query.trim()}”
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** A revision's snapshot is the whole PostTranslation row as JSON, so the title is read defensively. */
function snapshotTitle(snapshot: PostRevisionResponseDto["snapshot"]) {
  if (typeof snapshot !== "object" || snapshot === null) return null;
  const { title } = snapshot as { title?: unknown };
  return typeof title === "string" && title.trim() ? title : null;
}

/**
 * Edit history. A revision is written on every translation save, holding the row as it was
 * immediately *before* that write — so this is the CMS's only record of who changed what.
 * It loads on demand: the list grows with every save and nothing on first paint needs it.
 */
function RevisionHistory({
  postId,
  onRestore,
  isRestoring,
}: {
  postId: Post["id"];
  onRestore: (revisionId: PostRevisionResponseDto["id"]) => void;
  isRestoring: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const { data: revisions, isPending } = usePostRevisionsQuery(postId, isOpen);

  return (
    <Card className="border border-border/30 bg-overlay p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-white">History</span>
        <Button size="sm" variant="ghost" onPress={() => setIsOpen(!isOpen)}>
          <ClockCounterClockwiseIcon size={14} />
          {isOpen ? "Hide" : "Show"}
        </Button>
      </div>

      {isOpen && (
        <div className="mt-3">
          {isPending && <Spinner size="sm" />}

          {!isPending && !revisions?.length && (
            <p className="text-[11px] text-white/40">
              No edits recorded yet — a revision is saved the first time this
              post's text is changed.
            </p>
          )}

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {revisions?.map((revision) => (
              <div
                key={revision.id}
                className="rounded-md border border-border/40 px-2.5 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="w-7 text-[11px] font-extrabold text-white/70">
                    {revision.locale.toUpperCase()}
                  </span>
                  <span className="truncate text-[11px] text-white/80">
                    {snapshotTitle(revision.snapshot) ?? "Untitled"}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-white/40">
                    {/* The actor is nullable: a revision written by the migration or a deleted
                        user has no one to name. */}
                    {revision.createdBy?.robloxUsername ?? "Unknown editor"} ·{" "}
                    {new Date(revision.createdAt).toLocaleString()}
                  </span>
                  {/* Restoring is itself an ordinary edit, so it is recorded as a new revision and
                      can be undone the same way — no confirmation needed. */}
                  <Button
                    isDisabled={isRestoring}
                    size="sm"
                    variant="ghost"
                    onPress={() => onRestore(revision.id)}
                  >
                    Restore
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

/**
 * The byline, which can credit several writers. Authors are created in their own admin section,
 * so unlike TagPicker this only assigns existing ones.
 */
function AuthorPicker({
  authors,
  allAuthors,
  onChange,
}: {
  authors: PostAuthorResponseDto[];
  allAuthors: AuthorResponseDto[];
  onChange: (authorIds: Author["id"][]) => void;
}) {
  const assignedIds = authors.map((author) => author.id);
  const unassigned = allAuthors.filter(
    (author) => !assignedIds.includes(author.id),
  );

  // The order sent is the byline order, so moving a name is the whole of "who is the lead author".
  const move = (from: number, to: number) => {
    if (to < 0 || to >= assignedIds.length) return;

    const next = [...assignedIds];
    const [moved] = next.splice(from, 1);
    if (!moved) return;

    next.splice(to, 0, moved);
    onChange(next);
  };

  return (
    <>
      <span className={FIELD_LABEL_CLASS}>Authors</span>
      <p className="mb-2 text-[10px] text-white/40">
        The first name is the lead author; the byline renders in this order.
      </p>

      <div className="mb-2 flex flex-col gap-1">
        {authors.map((author, index) => (
          <div
            key={author.id}
            className="flex items-center gap-1 rounded-md bg-accent/15 px-2 py-1 text-[11px] font-bold text-accent"
          >
            <span className="flex-1 truncate">{author.name}</span>
            {index === 0 && (
              <span className="rounded-full bg-accent/20 px-1.5 text-[9px] uppercase tracking-wide">
                Lead
              </span>
            )}
            <button
              aria-label={`Move ${author.name} up`}
              className="transition-colors hover:text-white disabled:opacity-25"
              disabled={index === 0}
              type="button"
              onClick={() => move(index, index - 1)}
            >
              <CaretUpIcon size={11} weight="bold" />
            </button>
            <button
              aria-label={`Move ${author.name} down`}
              className="transition-colors hover:text-white disabled:opacity-25"
              disabled={index === authors.length - 1}
              type="button"
              onClick={() => move(index, index + 1)}
            >
              <CaretDownIcon size={11} weight="bold" />
            </button>
            {/* A post must keep at least one writer, so the last chip has no remove button rather
                than one that always fails validation. */}
            {authors.length > 1 && (
              <button
                aria-label={`Remove ${author.name}`}
                className="transition-colors hover:text-white"
                type="button"
                onClick={() =>
                  onChange(assignedIds.filter((id) => id !== author.id))
                }
              >
                <XIcon size={11} weight="bold" />
              </button>
            )}
          </div>
        ))}
      </div>

      {unassigned.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {unassigned.map((author) => (
            <button
              key={author.id}
              className="rounded-full border border-border/50 px-2 py-0.5 text-[11px] font-bold text-white/60 transition-colors hover:border-accent/40 hover:text-white"
              type="button"
              onClick={() => onChange([...assignedIds, author.id])}
            >
              <PlusIcon className="inline" size={10} weight="bold" />{" "}
              {author.name}
            </button>
          ))}
        </div>
      )}
    </>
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

export default function PostEditor({ postId }: { postId: Post["id"] }) {
  const router = useRouter();
  const { data: post, isPending } = usePostQuery(postId);
  const { data: localeStatuses } = usePostTranslationsQuery(postId);
  const { data: authors } = useAuthorsQuery();
  const { data: categories } = useCategoriesQuery();
  const { saveTranslation, translate, approve, restoreRevision } =
    usePostTranslationMutations(postId);
  const updateStatus = useUpdatePostStatus(postId);
  const updatePost = useUpdatePost(postId);
  const publishPost = usePublishPost(postId);
  const deletePost = useDeletePost();

  const [activeLocale, setActiveLocale] = useState(defaultLocale);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [body, setBody] = useState<TiptapDocument>(EMPTY_DOC);
  const [coverUrl, setCoverUrl] = useState("");
  const [coverAlt, setCoverAlt] = useState("");
  const [scheduledFor, setScheduledFor] = useState<Date | null>(null);

  const translation = post?.translations.find(
    (row) => row.locale === activeLocale,
  );

  // Locale-independent fields, so they reload with the post rather than the translation.
  // Keyed on the loaded row's id, not the fetched object: the id is undefined until the query
  // resolves, so the form fills once the data lands, and it stays the same across background
  // refetches, so a window refocus cannot reset the form over unsaved edits.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the effect must reload when a different row loads, not when its fields change under a refetch
  useEffect(() => {
    setCoverUrl(post?.featuredImageUrl ?? "");
    setCoverAlt(post?.featuredImageAlt ?? "");
    setScheduledFor(post?.scheduledFor ? new Date(post.scheduledFor) : null);
  }, [post?.id]);

  // Load the requested locale's translation into the form, keyed on which locale was asked for
  // rather than on the fetched object — same reason as above.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the effect must reload when a different row loads, not when its fields change under a refetch
  useEffect(() => {
    const current = post?.translations.find(
      (row) => row.locale === activeLocale,
    );

    setTitle(current?.title ?? "");
    setSlug(current?.slug ?? "");
    setExcerpt(current?.excerpt ?? "");
    setMetaTitle(current?.metaTitle ?? "");
    setMetaDescription(current?.metaDescription ?? "");
    setBody((current?.body as TiptapDocument) ?? EMPTY_DOC);
  }, [post?.id, activeLocale]);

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

  // Failures are reported by the mutations' shared onError, so these only say what went right.
  const onSave = () =>
    saveTranslation.mutate(
      {
        locale: activeLocale,
        slug: slug || slugifyName(title),
        title,
        excerpt,
        body,
        metaTitle,
        metaDescription,
      },
      { onSuccess: () => toast.success(`Saved ${activeLocale.toUpperCase()}`) },
    );

  const isLive = post.status === ContentStatus.PUBLISHED;

  const onDelete = () =>
    deletePost.mutate(postId, {
      onSuccess: () => {
        toast.success("Post deleted");
        router.push(adminRoute("/admin/blog"));
      },
    });

  const onPublish = () =>
    publishPost.mutate(undefined, {
      onSuccess: () =>
        toast.success(isLive ? "Post updated" : "Post published", {
          description:
            "Translations are running in the background — approved locales are left as they are.",
        }),
    });

  const onStatusChange = (
    status: ContentStatus,
    scheduledAt?: Post["scheduledFor"],
  ) =>
    updateStatus.mutate(
      { status, scheduledFor: scheduledAt },
      { onSuccess: () => toast.success(`Post moved to ${status}`) },
    );

  const onSettingsChange = (
    settings: Parameters<typeof updatePost.mutate>[0],
  ) =>
    updatePost.mutate(settings, {
      onSuccess: () => toast.success("Post settings saved"),
    });

  const onTranslateAll = () =>
    translate.mutate(
      {},
      {
        onSuccess: (result) =>
          toast.success(
            `Translated ${result.translated.length}, skipped ${result.skipped.length}, failed ${result.failed.length}`,
          ),
      },
    );

  const isMachine = translation?.isMachineTranslated;

  // PUBLISHED only moves back to DRAFT, so scheduling is offered on everything else.
  const canSchedule = post.status !== ContentStatus.PUBLISHED;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            size="sm"
            variant="ghost"
            onPress={() => router.push(adminRoute("/admin/blog"))}
          >
            <CaretLeftIcon size={14} weight="bold" />
            Blog
          </Button>
          <div className="min-w-0">
            <div className="truncate font-semibold text-white">
              {title || "Untitled post"}
            </div>
            <div className="text-[11px] text-white/40">
              /blog/{slug || "…"} ·{" "}
              {post.authors.map((author) => author.name).join(", ")} ·{" "}
              {post.category.game}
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
          {/* One button, two labels: on a live post this re-runs the translations rather than
              changing status, which is the only way an English edit reaches other locales. */}
          <Button
            className="bg-btn-grad border border-accent text-white"
            isPending={publishPost.isPending}
            size="sm"
            onPress={onPublish}
          >
            {isLive ? "Update" : "Publish"}
          </Button>
          {/* Deleting takes every locale and the revision history with it, so it asks first. */}
          <Modal>
            <Modal.Trigger>
              <Button size="sm" variant="ghost">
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
                        <Modal.Heading className="text-lg font-bold text-white">
                          Delete this post?
                        </Modal.Heading>
                      </Modal.Header>
                      <Modal.Body className="text-sm text-white/70">
                        “{title || "Untitled post"}” and all{" "}
                        {post.translations.length} of its translations will be
                        removed, along with their revision history. Published
                        URLs will start returning 404s.
                      </Modal.Body>
                      <Modal.Footer className="justify-end gap-2">
                        <Button size="sm" variant="ghost" onPress={close}>
                          Cancel
                        </Button>
                        <Button
                          className="bg-danger text-white"
                          isPending={deletePost.isPending}
                          size="sm"
                          onPress={onDelete}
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
          value={(translation?.body as TiptapDocument) ?? EMPTY_DOC}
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
                  onApprove={() =>
                    approve.mutate(status.locale, {
                      onSuccess: () =>
                        toast.success(
                          `${status.locale.toUpperCase()} approved`,
                        ),
                    })
                  }
                  onSelect={() => setActiveLocale(status.locale)}
                  status={status}
                />
              ))}
            </div>
          </Card>

          <RevisionHistory
            isRestoring={restoreRevision.isPending}
            postId={post.id}
            onRestore={(revisionId) =>
              restoreRevision.mutate(revisionId, {
                onSuccess: () => toast.success("Revision restored"),
              })
            }
          />

          <Card className="border border-border/30 bg-overlay p-4">
            <div className="mb-3 text-sm font-semibold text-white">Details</div>
            <label className={FIELD_LABEL_CLASS} htmlFor="post-title">
              Title
            </label>
            <textarea
              className={cn(FIELD_INPUT_CLASS, "mb-3 resize-y")}
              id="post-title"
              rows={2}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <label className={FIELD_LABEL_CLASS} htmlFor="post-slug">
              Slug
            </label>
            <input
              className={cn(FIELD_INPUT_CLASS, "mb-3 font-mono")}
              id="post-slug"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
            />
            <label className={FIELD_LABEL_CLASS} htmlFor="post-excerpt">
              Excerpt
            </label>
            <textarea
              className={cn(FIELD_INPUT_CLASS, "resize-y")}
              id="post-excerpt"
              rows={3}
              value={excerpt}
              onChange={(event) => setExcerpt(event.target.value)}
            />
          </Card>

          <Card className="border border-border/30 bg-overlay p-4">
            <div className="mb-3 text-sm font-semibold text-white">SEO</div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className={cn(FIELD_LABEL_CLASS, "mb-0")}>Meta title</span>
              <CharacterCount
                length={metaTitle.length}
                max={META_TITLE_MAX_LENGTH}
              />
            </div>
            <input
              aria-label="Meta title"
              className={cn(FIELD_INPUT_CLASS, "mb-3")}
              value={metaTitle}
              onChange={(event) => setMetaTitle(event.target.value)}
            />
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className={cn(FIELD_LABEL_CLASS, "mb-0")}>
                Meta description
              </span>
              <CharacterCount
                length={metaDescription.length}
                max={META_DESCRIPTION_MAX_LENGTH}
              />
            </div>
            {/* Single line — see the same field on the page editor. The excerpt above is the
                multi-line one. */}
            <input
              aria-label="Meta description"
              className={FIELD_INPUT_CLASS}
              value={metaDescription}
              onChange={(event) => setMetaDescription(event.target.value)}
            />
          </Card>

          <Card className="border border-border/30 bg-overlay p-4">
            <div className="mb-3 text-sm font-semibold text-white">
              Post settings
            </div>
            <div className="mb-3 text-[11px] text-white/40">
              These apply to every locale — only the article text is translated.
            </div>

            <AuthorPicker
              allAuthors={authors ?? []}
              authors={post.authors}
              onChange={(authorIds) => onSettingsChange({ authorIds })}
            />

            <span className={FIELD_LABEL_CLASS}>Category</span>
            <Select
              aria-label="Category"
              className="mb-4 w-full"
              value={post.category.id}
              onChange={(next) =>
                onSettingsChange({ categoryId: next as Category["id"] })
              }
            >
              <Select.Trigger className={FIELD_INPUT_CLASS}>
                <Select.Value />
                <Select.Indicator className="text-gray-500" />
              </Select.Trigger>
              <Select.Popover className={FIELD_POPOVER_CLASS}>
                <ListBox>
                  {(categories ?? []).map((category) => (
                    <ListBox.Item
                      key={category.id}
                      id={category.id}
                      textValue={category.game}
                    >
                      {category.game}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>

            <div className="mb-4">
              <TagPicker
                tags={post.tags}
                onChange={(tagIds) => onSettingsChange({ tagIds })}
              />
            </div>

            <div className="mb-2">
              <ImageUploadField
                label="Cover image"
                value={coverUrl}
                onChange={setCoverUrl}
              />
            </div>
            <input
              aria-label="Cover image alt text"
              className={cn(FIELD_INPUT_CLASS, "mb-2")}
              placeholder="Alt text"
              value={coverAlt}
              onChange={(event) => setCoverAlt(event.target.value)}
            />
            <Button
              className="mb-4 w-full"
              isPending={updatePost.isPending}
              size="sm"
              variant="ghost"
              onPress={() =>
                onSettingsChange({
                  // Cleared fields are sent as null so an editor can actually remove a cover,
                  // which an empty string would fail @IsUrl on instead.
                  featuredImageUrl: coverUrl.trim() || null,
                  featuredImageAlt: coverAlt.trim() || null,
                })
              }
            >
              Save cover image
            </Button>

            <Switch
              isSelected={post.isFeatured}
              onChange={(isFeatured) => onSettingsChange({ isFeatured })}
            >
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Switch.Content className="text-xs text-white/70">
                Feature in the blog carousel
              </Switch.Content>
            </Switch>
          </Card>

          {canSchedule && (
            <Card className="border border-border/30 bg-overlay p-4">
              <div className="mb-3 text-sm font-semibold text-white">
                Schedule
              </div>
              <DateTimeField
                label="Publish at"
                value={scheduledFor}
                onChange={setScheduledFor}
              />
              <Button
                className="mt-3 w-full"
                isDisabled={!scheduledFor}
                isPending={updateStatus.isPending}
                size="sm"
                variant="ghost"
                onPress={() =>
                  onStatusChange(ContentStatus.SCHEDULED, scheduledFor)
                }
              >
                {post.status === ContentStatus.SCHEDULED
                  ? "Reschedule"
                  : "Schedule"}
              </Button>
              {post.status === ContentStatus.SCHEDULED && post.scheduledFor && (
                <div className="mt-2 text-[11px] text-white/40">
                  Goes live {new Date(post.scheduledFor).toLocaleString()} — the
                  cron publishes it within five minutes of that time.
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
