"use client";

import { SLUG_PATTERN, slugifyName } from "@bloxswaps/common";
import type { TagResponseDto } from "@bloxswaps/dto";
import { Button, Card, cn, Spinner, toast } from "@heroui/react";
import { CheckIcon, PlusIcon, TrashIcon, XIcon } from "@phosphor-icons/react";
import {
  useCreateTag,
  useDeleteTag,
  useTagsQuery,
  useUpdateTag,
} from "@web/src/hooks/admin/useContentQueries";
import { motion } from "motion/react";
import { useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import { FIELD_INPUT_CLASS, FIELD_LABEL_CLASS } from "../fields";

function NewTagForm({ onDone }: { onDone: () => void }) {
  const createTag = useCreateTag();
  const [name, setName] = useState("");
  // Empty follows the name. Typing here pins it, because the slug is the tag page's URL.
  const [slugOverride, setSlugOverride] = useState("");

  const slug = slugOverride || slugifyName(name);
  const canCreate = !!name.trim() && SLUG_PATTERN.test(slug);

  const onCreate = () =>
    createTag.mutate(
      { name: name.trim(), slug },
      {
        onSuccess: () => {
          toast.success(`Created ${name.trim()}`);
          onDone();
        },
      },
    );

  return (
    <Card className="flex flex-col gap-3 border border-accent/40 bg-overlay p-4">
      <div className={FIELD_LABEL_CLASS}>New tag</div>

      <input
        aria-label="Tag name"
        className={FIELD_INPUT_CLASS}
        placeholder="Murder Mystery 2"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && canCreate) onCreate();
        }}
      />

      <div>
        <div className={FIELD_LABEL_CLASS}>Tag URL</div>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="shrink-0 font-mono text-xs text-white/30">
            /blog/tag/
          </span>
          <input
            aria-label="Tag slug"
            className={cn(FIELD_INPUT_CLASS, "font-mono")}
            placeholder="murder-mystery-2"
            value={slug}
            onChange={(event) => setSlugOverride(event.target.value)}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onPress={onDone}>
          Cancel
        </Button>
        <Button
          className="bg-btn-grad border border-accent text-white"
          isDisabled={!canCreate}
          isPending={createTag.isPending}
          size="sm"
          onPress={onCreate}
        >
          Create tag
        </Button>
      </div>
    </Card>
  );
}

function TagRow({ tag }: { tag: TagResponseDto }) {
  const updateTag = useUpdateTag();
  const deleteTag = useDeleteTag();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(tag.name);
  const [slug, setSlug] = useState(tag.slug);

  // Cancel throws the edits away rather than leaving them in the row to be saved by a later click.
  const onCancel = () => {
    setName(tag.name);
    setSlug(tag.slug);
    setIsEditing(false);
  };

  const onSave = () =>
    updateTag.mutate(
      { tagId: tag.id, name, slug },
      {
        onSuccess: () => {
          toast.success(`Saved ${name}`);
          setIsEditing(false);
        },
      },
    );

  return (
    <Card className="flex flex-row items-center gap-3 border border-border/30 bg-overlay p-3.5">
      {isEditing ? (
        <>
          <input
            aria-label="Tag name"
            className={cn(FIELD_INPUT_CLASS, "flex-1")}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <input
            aria-label="Tag slug"
            className={cn(FIELD_INPUT_CLASS, "flex-1 font-mono")}
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
          />
          <Button
            className="shrink-0"
            isDisabled={!name.trim() || !SLUG_PATTERN.test(slug)}
            isPending={updateTag.isPending}
            size="sm"
            variant="ghost"
            onPress={onSave}
          >
            <CheckIcon size={15} weight="bold" />
          </Button>
          <Button
            className="shrink-0"
            size="sm"
            variant="ghost"
            onPress={onCancel}
          >
            <XIcon size={15} weight="bold" />
          </Button>
        </>
      ) : (
        <>
          <button
            className="min-w-0 flex-1 text-left"
            type="button"
            onClick={() => setIsEditing(true)}
          >
            <div className="truncate text-sm font-bold text-white">
              {tag.name}
            </div>
            <div className="truncate font-mono text-[11px] text-white/30">
              /blog/tag/{tag.slug}
            </div>
          </button>

          <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-bold text-white/50">
            {tag.postCount} post{tag.postCount === 1 ? "" : "s"}
          </span>

          {/* No reassignment prompt: unlike a category, a post can have no tags at all, so this
              only detaches the tag from the posts carrying it. */}
          <button
            aria-label={`Delete ${tag.name}`}
            className="shrink-0 text-white/40 transition-colors hover:text-danger"
            type="button"
            onClick={() =>
              deleteTag.mutate(tag.id, {
                onSuccess: () => toast.success(`Deleted ${tag.name}`),
              })
            }
          >
            <TrashIcon size={15} />
          </button>
        </>
      )}
    </Card>
  );
}

export default function ManageTags() {
  const { data: tags, isPending } = useTagsQuery();
  const [isCreating, setIsCreating] = useState(false);

  if (isPending)
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button
          className="bg-btn-grad border border-accent text-white"
          isDisabled={isCreating}
          size="sm"
          onPress={() => setIsCreating(true)}
        >
          <PlusIcon size={13} weight="bold" />
          New tag
        </Button>
      </div>

      {isCreating && <NewTagForm onDone={() => setIsCreating(false)} />}

      {tags?.length ? (
        <motion.div
          animate="show"
          className="flex flex-col gap-2"
          initial="hidden"
          variants={ADMIN_ANIMATION_VARIANTS.container}
        >
          {tags.map((tag) => (
            <motion.div
              key={tag.id}
              variants={ADMIN_ANIMATION_VARIANTS.cardLift}
            >
              <TagRow tag={tag} />
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <Card className="border border-border/30 bg-overlay py-10 text-center text-sm text-white/50">
          No tags yet. Tags group posts across categories — a post can carry any
          number of them.
        </Card>
      )}
    </div>
  );
}
