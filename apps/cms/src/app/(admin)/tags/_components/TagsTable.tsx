"use client";

import {
  Field,
  TextArea,
  TextInput,
} from "@cms/app/(admin)/_components/fields";
import { ImageUploadField } from "@cms/app/(admin)/_components/ImageUploadField";
import {
  createTagAction,
  deleteTagAction,
  updateTagAction,
} from "@cms/app/(admin)/tags/actions";
import { FIELD_INPUT_CLASS, PRIMARY_ACTION_CLASS } from "@cms/constants/admin";
import type { AdminTag } from "@cms/lib/admin/tags";
import { Card, cn } from "@heroui/react";
import { CheckIcon, PlusIcon, TrashIcon, XIcon } from "@phosphor-icons/react";
import { useState, useTransition } from "react";

/// Blank rather than undefined: a field cleared back to empty is sent as null to unset it.
const orNull = (value: string) => value.trim() || null;

// Same shape as the post list: every column minmax(0,…) so it truncates instead of overlapping, a
// floor so the columns stay readable, and the Card scrolls to reach them.
const GRID =
  "grid min-w-[34rem] grid-cols-[minmax(0,1.6fr)_minmax(0,1.6fr)_minmax(0,0.5fr)_auto] items-center gap-3";

/**
 * The four fields a tag has, shared by the create card and the edit card because they are the same
 * form — one starts blank and the other starts filled.
 *
 * The description and the background are what a tag page renders above its list of posts. Both
 * existed in Contentful and neither survived the port, so every tag page has been publishing as a
 * bare heading over a list.
 */
function TagFields({
  backgroundImageUrl,
  description,
  name,
  onBackgroundImageUrl,
  onDescription,
  onName,
  onSlug,
  slug,
}: {
  backgroundImageUrl: string;
  description: string;
  name: string;
  onBackgroundImageUrl: (value: string) => void;
  onDescription: (value: string) => void;
  onName: (value: string) => void;
  onSlug: (value: string) => void;
  slug: string;
}) {
  // Two columns, matching the category card. Stacked full width, the background image's 16:9 frame
  // grew with the window until it was most of the screen — the picture is a hero on the tag page,
  // not in the form that sets it.
  return (
    <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
      <Field label="Name">
        <TextInput
          onChange={onName}
          placeholder="Murder Mystery 2"
          value={name}
        />
      </Field>

      <Field label="Slug">
        <div className="flex items-center gap-2">
          <span className="shrink-0 font-mono text-[11px] text-foreground/30">
            /blog/tag/
          </span>
          <input
            aria-label="Tag slug"
            className={cn(FIELD_INPUT_CLASS, "font-mono")}
            onChange={(event) => onSlug(event.target.value)}
            placeholder="murder-mystery-2"
            value={slug}
          />
        </div>
      </Field>

      <div className="sm:col-span-2">
        <Field label="Description">
          <TextArea
            onChange={onDescription}
            placeholder="Intro copy above the posts on this tag's page"
            rows={2}
            value={description}
          />
        </Field>
      </div>

      {/* Capped rather than left to fill its column: a 16:9 preview is tall in proportion to its
          width, and half a wide window is still far more than a thumbnail needs. */}
      <div className="max-w-md">
        <Field label="Background image">
          <ImageUploadField
            onChange={onBackgroundImageUrl}
            value={backgroundImageUrl}
          />
        </Field>
      </div>
    </div>
  );
}

/// A tag's slug is its URL, so it follows the name only until someone types their own.
const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function TagsTable({ tags }: { tags: AdminTag[] }) {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        {!isCreating && (
          <button
            className={PRIMARY_ACTION_CLASS}
            onClick={() => setIsCreating(true)}
            type="button"
          >
            <PlusIcon size={13} weight="bold" />
            New tag
          </button>
        )}
      </div>

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-4 py-2.5 text-danger text-xs">
          {error}
        </p>
      )}

      {isCreating && (
        <NewTagForm onDone={() => setIsCreating(false)} onError={setError} />
      )}

      <Card className="overflow-x-auto border border-border/30 bg-overlay">
        <div
          className={cn(
            GRID,
            "border-border/30 border-b px-4 py-3 font-bold text-[11px] text-foreground/50 uppercase tracking-wider",
          )}
        >
          <div>Name</div>
          <div>URL</div>
          <div className="text-right">Posts</div>
          <div className="w-16" />
        </div>

        {tags.length === 0 && (
          <div className="flex flex-col items-center gap-1 px-4 py-12 text-center">
            <p className="font-semibold text-foreground text-sm">No tags yet</p>
            <p className="max-w-sm text-foreground/50 text-xs">
              A tag groups posts across categories. Add one and it becomes
              selectable in the post editor.
            </p>
          </div>
        )}

        {tags.map((tag) => (
          <TagRow key={tag.id} onError={setError} tag={tag} />
        ))}
      </Card>
    </div>
  );
}

function NewTagForm({
  onDone,
  onError,
}: {
  onDone: () => void;
  onError: (message: string | null) => void;
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [backgroundImageUrl, setBackgroundImageUrl] = useState("");
  const [isSlugEdited, setIsSlugEdited] = useState(false);
  const [isSaving, startSaving] = useTransition();

  const canCreate = Boolean(name.trim()) && SLUG_PATTERN.test(slug);

  const create = () =>
    startSaving(async () => {
      onError(null);
      try {
        await createTagAction({
          name: name.trim(),
          slug,
          description: orNull(description),
          backgroundImageUrl: orNull(backgroundImageUrl),
        });
        onDone();
      } catch (caught) {
        onError((caught as Error).message);
      }
    });

  return (
    <Card className="flex flex-col gap-3 border border-accent/40 bg-overlay p-4">
      <div className="font-bold text-[11px] text-foreground/50 uppercase tracking-wider">
        New tag
      </div>

      <TagFields
        backgroundImageUrl={backgroundImageUrl}
        description={description}
        name={name}
        onBackgroundImageUrl={setBackgroundImageUrl}
        onDescription={setDescription}
        onName={(value) => {
          setName(value);
          if (!isSlugEdited) setSlug(slugify(value));
        }}
        onSlug={(value) => {
          setIsSlugEdited(true);
          setSlug(value);
        }}
        slug={slug}
      />

      <div className="flex justify-end gap-2">
        <button
          className="rounded-md px-3 py-1.5 font-bold text-foreground/60 text-xs transition-colors hover:text-foreground"
          onClick={onDone}
          type="button"
        >
          Cancel
        </button>
        <button
          className={cn(PRIMARY_ACTION_CLASS, "disabled:opacity-40")}
          disabled={!canCreate || isSaving}
          onClick={create}
          type="button"
        >
          {isSaving ? "Creating…" : "Create tag"}
        </button>
      </div>
    </Card>
  );
}

function TagRow({
  onError,
  tag,
}: {
  onError: (message: string | null) => void;
  tag: AdminTag;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(tag.name);
  const [slug, setSlug] = useState(tag.slug);
  const [description, setDescription] = useState(tag.description ?? "");
  const [backgroundImageUrl, setBackgroundImageUrl] = useState(
    tag.backgroundImageUrl ?? "",
  );
  const [isPending, startTransition] = useTransition();

  // Cancel throws the edits away rather than leaving them in the row for a later click to save.
  const cancel = () => {
    setName(tag.name);
    setSlug(tag.slug);
    setDescription(tag.description ?? "");
    setBackgroundImageUrl(tag.backgroundImageUrl ?? "");
    setIsEditing(false);
  };

  const run = (action: () => Promise<void>) =>
    startTransition(async () => {
      onError(null);
      try {
        await action();
        setIsEditing(false);
      } catch (caught) {
        onError((caught as Error).message);
      }
    });

  const canSave = Boolean(name.trim()) && SLUG_PATTERN.test(slug);

  return (
    <div
      className={cn(
        GRID,
        "border-border/20 border-b px-4 py-3 last:border-b-0",
      )}
    >
      {isEditing ? (
        // A card rather than the row it replaces: a description and a background image do not fit
        // in a table cell, and the same four fields the create form shows belong here too.
        <div className="col-span-full flex flex-col gap-3">
          <TagFields
            backgroundImageUrl={backgroundImageUrl}
            description={description}
            name={name}
            onBackgroundImageUrl={setBackgroundImageUrl}
            onDescription={setDescription}
            onName={setName}
            onSlug={setSlug}
            slug={slug}
          />

          <div className="flex items-center justify-end gap-1">
            <IconButton
              isDisabled={!canSave || isPending}
              label="Save tag"
              onPress={() =>
                run(() =>
                  updateTagAction(tag.id, {
                    name: name.trim(),
                    slug,
                    description: orNull(description),
                    backgroundImageUrl: orNull(backgroundImageUrl),
                  }),
                )
              }
            >
              <CheckIcon size={15} weight="bold" />
            </IconButton>
            <IconButton label="Cancel" onPress={cancel}>
              <XIcon size={15} weight="bold" />
            </IconButton>
          </div>
        </div>
      ) : (
        <>
          <button
            className="min-w-0 text-left"
            onClick={() => setIsEditing(true)}
            type="button"
          >
            <span className="block truncate font-bold text-foreground text-sm">
              {tag.name}
            </span>
          </button>

          <div className="truncate font-mono text-[11px] text-foreground/40">
            /blog/tag/{tag.slug}
          </div>

          <div className="text-right text-foreground/70 text-sm tabular-nums">
            {tag._count.posts}
          </div>

          <div className="flex w-16 items-center justify-end gap-1">
            {/* No reassignment prompt, unlike a category: a post can carry no tags at all, so this
                only detaches it from the posts using it. */}
            <IconButton
              isDisabled={isPending}
              label={`Delete ${tag.name}`}
              onPress={() => run(() => deleteTagAction(tag.id))}
            >
              <TrashIcon size={15} />
            </IconButton>
          </div>
        </>
      )}
    </div>
  );
}

function IconButton({
  children,
  isDisabled,
  label,
  onPress,
}: {
  children: React.ReactNode;
  isDisabled?: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <button
      aria-label={label}
      className="rounded-md p-1.5 text-foreground/40 transition-colors hover:bg-surface hover:text-foreground disabled:opacity-30"
      disabled={isDisabled}
      onClick={onPress}
      type="button"
    >
      {children}
    </button>
  );
}
