"use client";

import { SLUG_PATTERN, slugifyName } from "@bloxswaps/common";
import type { AuthorResponseDto, AuthorSocialLinkDto } from "@bloxswaps/dto";
import { Button, Card, cn, Spinner, toast } from "@heroui/react";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import {
  useAuthorsQuery,
  useCreateAuthor,
  useUpdateAuthor,
} from "@web/src/hooks/admin/useContentQueries";
import { motion } from "motion/react";
import { useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import { EMPTY_DOC, type TiptapDocument } from "../blog/editor/constants";
import RichTextEditor from "../blog/editor/RichTextEditor";
import {
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
  ImageUploadField,
} from "../fields";

const initials = (name: AuthorResponseDto["name"]) =>
  name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** The editable fields of an author, shared by the create form and each card's edit mode. */
interface AuthorDraft {
  name: AuthorResponseDto["name"];
  title: NonNullable<AuthorResponseDto["title"]>;
  avatarUrl: NonNullable<AuthorResponseDto["avatarUrl"]>;
  bio: TiptapDocument;
  socialLinks: AuthorSocialLinkDto[];
}

const toDraft = (author: AuthorResponseDto): AuthorDraft => ({
  name: author.name,
  title: author.title ?? "",
  avatarUrl: author.avatarUrl ?? "",
  bio: (author.bio as TiptapDocument) ?? EMPTY_DOC,
  socialLinks: author.socialLinks ?? [],
});

/** Platform label plus URL, added and removed a row at a time. */
function SocialLinkRows({
  links,
  onChange,
}: {
  links: AuthorSocialLinkDto[];
  onChange: (links: AuthorSocialLinkDto[]) => void;
}) {
  const update = (index: number, patch: Partial<AuthorSocialLinkDto>) =>
    onChange(
      links.map((link, i) => (i === index ? { ...link, ...patch } : link)),
    );

  return (
    <div className="flex flex-col gap-2">
      {links.map((link, index) => (
        <div
          // Index, because both fields are editable and neither is a stable identity — a URL
          // key would remount the row on every keystroke and lose focus.
          // biome-ignore lint/suspicious/noArrayIndexKey: no stable id on an unsaved row
          key={index}
          className="flex items-center gap-2"
        >
          <input
            aria-label="Platform label"
            className={cn(FIELD_INPUT_CLASS, "w-32 shrink-0")}
            placeholder="Platform"
            value={link.label}
            onChange={(event) => update(index, { label: event.target.value })}
          />
          <input
            aria-label="Profile URL"
            className={cn(FIELD_INPUT_CLASS, "font-mono")}
            placeholder="https://…"
            value={link.url}
            onChange={(event) => update(index, { url: event.target.value })}
          />
          <button
            aria-label="Remove link"
            className="shrink-0 text-white/40 transition-colors hover:text-danger"
            type="button"
            onClick={() => onChange(links.filter((_, i) => i !== index))}
          >
            <TrashIcon size={15} />
          </button>
        </div>
      ))}

      <Button
        className="self-start"
        size="sm"
        variant="ghost"
        onPress={() => onChange([...links, { label: "", url: "" }])}
      >
        <PlusIcon size={13} weight="bold" />
        Add link
      </Button>
    </div>
  );
}

function AuthorFields({
  draft,
  docKey,
  initialBio,
  onChange,
}: {
  draft: AuthorDraft;
  docKey: string;
  // RichTextEditor only reads `value` when `docKey` changes, so it takes the bio the field
  // opened with rather than the draft's — which moves on every keystroke.
  initialBio: TiptapDocument;
  onChange: (patch: Partial<AuthorDraft>) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <input
        aria-label="Author name"
        className={FIELD_INPUT_CLASS}
        placeholder="Name"
        value={draft.name}
        onChange={(event) => onChange({ name: event.target.value })}
      />
      <input
        aria-label="Author title"
        className={FIELD_INPUT_CLASS}
        placeholder="Job title"
        value={draft.title}
        onChange={(event) => onChange({ title: event.target.value })}
      />
      <ImageUploadField
        label="Profile image"
        value={draft.avatarUrl}
        onChange={(avatarUrl) => onChange({ avatarUrl })}
      />

      <div>
        <div className={FIELD_LABEL_CLASS}>Bio</div>
        <RichTextEditor
          docKey={docKey}
          value={initialBio}
          onChange={(bio) => onChange({ bio })}
        />
      </div>

      <div>
        <div className={cn(FIELD_LABEL_CLASS, "mb-1.5")}>Social links</div>
        <SocialLinkRows
          links={draft.socialLinks}
          onChange={(socialLinks) => onChange({ socialLinks })}
        />
      </div>
    </div>
  );
}

// A blank bio is stored as null rather than an empty paragraph, so the author page can tell
// "no bio yet" from "a bio that happens to be empty".
const bioOrNull = (bio: TiptapDocument) =>
  JSON.stringify(bio) === JSON.stringify(EMPTY_DOC) ? null : bio;

const filledLinks = (links: AuthorSocialLinkDto[]) =>
  links.filter((link) => link.url.trim());

function NewAuthorForm({ onDone }: { onDone: () => void }) {
  const createAuthor = useCreateAuthor();
  const [draft, setDraft] = useState<AuthorDraft>({
    name: "",
    title: "",
    avatarUrl: "",
    bio: EMPTY_DOC,
    socialLinks: [],
  });
  // Empty means "follow the name". Typing here pins it, because the slug is the author's public
  // URL and renaming someone later must not move it.
  const [slugOverride, setSlugOverride] = useState("");

  const slug = slugOverride || slugifyName(draft.name);
  const canCreate = !!draft.name.trim() && SLUG_PATTERN.test(slug);

  // Failures are reported by the mutation's shared onError, so this only says what went right.
  const onCreate = () =>
    createAuthor.mutate(
      {
        slug,
        name: draft.name.trim(),
        title: draft.title.trim(),
        // Blank has to be omitted rather than sent as "" — @IsUrl rejects an empty string.
        avatarUrl: draft.avatarUrl.trim() || null,
        bio: bioOrNull(draft.bio) ?? undefined,
        socialLinks: filledLinks(draft.socialLinks),
      },
      {
        onSuccess: () => {
          toast.success(`Created ${draft.name.trim()}`);
          onDone();
        },
      },
    );

  return (
    <Card className="flex flex-col gap-3 border border-accent/40 bg-overlay p-4">
      <div className={FIELD_LABEL_CLASS}>New author</div>

      <AuthorFields
        docKey="new-author"
        draft={draft}
        initialBio={EMPTY_DOC}
        onChange={(patch) => setDraft({ ...draft, ...patch })}
      />

      <div>
        <div className={FIELD_LABEL_CLASS}>Profile URL</div>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="shrink-0 font-mono text-xs text-white/30">
            /author/
          </span>
          <input
            aria-label="Author slug"
            className={cn(FIELD_INPUT_CLASS, "font-mono")}
            placeholder="jane-doe"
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
          isPending={createAuthor.isPending}
          size="sm"
          onPress={onCreate}
        >
          Create author
        </Button>
      </div>
    </Card>
  );
}

function AuthorCard({ author }: { author: AuthorResponseDto }) {
  const updateAuthor = useUpdateAuthor();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<AuthorDraft>(toDraft(author));

  // Cancel throws the edits away. Without this the draft survived, so re-opening the card showed
  // abandoned changes as though they were saved — and the next Save would have written them.
  const onCancel = () => {
    setDraft(toDraft(author));
    setIsEditing(false);
  };

  const onSave = () =>
    updateAuthor.mutate(
      {
        authorId: author.id,
        name: draft.name,
        title: draft.title,
        bio: draft.bio,
        // Cleared rather than blank, so removing an avatar actually removes it — an empty
        // string would fail @IsUrl.
        avatarUrl: draft.avatarUrl.trim() || null,
        socialLinks: filledLinks(draft.socialLinks),
      },
      {
        onSuccess: () => {
          toast.success(`Saved ${draft.name}`);
          setIsEditing(false);
        },
      },
    );

  return (
    <Card className="flex flex-row items-center gap-4 border border-border/30 bg-overlay p-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-white">
        {initials(author.name)}
      </div>

      <div className="min-w-0 flex-1">
        {isEditing ? (
          <AuthorFields
            docKey={author.id}
            draft={draft}
            initialBio={(author.bio as TiptapDocument) ?? EMPTY_DOC}
            onChange={(patch) => setDraft({ ...draft, ...patch })}
          />
        ) : (
          <>
            <div className="truncate text-sm font-bold text-white">
              {author.name}
            </div>
            <div className="truncate text-xs text-white/50">
              {author.title || "No title set"}
            </div>
            <div className="mt-0.5 text-[11px] text-white/30">
              /{author.slug}
            </div>
          </>
        )}
      </div>

      {isEditing ? (
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="ghost" onPress={onCancel}>
            Cancel
          </Button>
          <Button
            className="bg-btn-grad border border-accent text-white"
            isPending={updateAuthor.isPending}
            size="sm"
            onPress={onSave}
          >
            Save
          </Button>
        </div>
      ) : (
        <Button
          className="shrink-0"
          size="sm"
          variant="ghost"
          onPress={() => setIsEditing(true)}
        >
          Manage
        </Button>
      )}
    </Card>
  );
}

export default function ManageAuthors() {
  const { data: authors, isPending } = useAuthorsQuery();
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
          New author
        </Button>
      </div>

      {isCreating && <NewAuthorForm onDone={() => setIsCreating(false)} />}

      {authors?.length ? (
        <motion.div
          animate="show"
          className="grid grid-cols-1 gap-3 lg:grid-cols-2"
          initial="hidden"
          variants={ADMIN_ANIMATION_VARIANTS.container}
        >
          {authors.map((author) => (
            <motion.div
              key={author.id}
              variants={ADMIN_ANIMATION_VARIANTS.cardLift}
            >
              <AuthorCard author={author} />
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <Card className="border border-border/30 bg-overlay py-10 text-center text-sm text-white/50">
          No authors yet.
        </Card>
      )}
    </div>
  );
}
