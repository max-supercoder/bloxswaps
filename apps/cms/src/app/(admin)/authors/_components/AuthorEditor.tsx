"use client";

import { Field, TextInput } from "@cms/app/(admin)/_components/fields";
import { SLUG_PATTERN } from "@cms/constants/content";
import type { Prisma } from "@cms/generated/client";
import type { AdminAuthor, SocialLink } from "@cms/lib/admin/authors";
import { Button, cn } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateAuthorAction } from "../actions";
import { type AuthorDraft, AuthorFields } from "./AuthorFields";

const orNull = (value: string) => value.trim() || null;

export function AuthorEditor({
  author,
  onDone,
}: {
  author: AdminAuthor;
  onDone: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [slug, setSlug] = useState(author.slug);
  const [draft, setDraft] = useState<AuthorDraft>({
    name: author.name,
    title: author.title ?? "",
    avatarUrl: author.avatarUrl ?? "",
    bio: author.bio,
    socialLinks: (author.socialLinks as SocialLink[] | null) ?? [],
  });

  const isSlugValid = SLUG_PATTERN.test(slug);
  const canSave = isSlugValid && !!draft.name.trim();

  const save = () =>
    startTransition(async () => {
      setError(null);
      try {
        await updateAuthorAction(author.id, slug, {
          name: draft.name.trim(),
          title: orNull(draft.title),
          avatarUrl: orNull(draft.avatarUrl),
          bio: (draft.bio ?? {}) as Prisma.InputJsonValue,
          socialLinks: draft.socialLinks,
        });
        router.refresh();
        onDone();
      } catch (cause) {
        setError((cause as Error).message);
      }
    });

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-danger text-xs">
          {error}
        </p>
      )}

      <AuthorFields
        draft={draft}
        onChange={(patch) => setDraft({ ...draft, ...patch })}
      />

      <Field label="Slug">
        <TextInput onChange={setSlug} placeholder="jane-doe" value={slug} />
      </Field>

      <div className="flex items-center justify-end gap-3">
        {!isSlugValid && (
          <span className="text-[11px] text-danger">
            Lowercase letters, digits and single hyphens only
          </span>
        )}
        {slug !== author.slug && isSlugValid && (
          // No redirect is written for an author slug, so say so before saving rather than after.
          <span className="text-[11px] text-warning">
            /blog/author/{author.slug} will start returning 404s
          </span>
        )}
        <Button
          isDisabled={isPending}
          onPress={onDone}
          size="sm"
          variant="ghost"
        >
          Cancel
        </Button>
        <Button
          className={cn(
            canSave && "border border-accent bg-accent text-accent-foreground",
          )}
          isDisabled={!canSave}
          isPending={isPending}
          onPress={save}
          size="sm"
        >
          Save
        </Button>
      </div>
    </div>
  );
}
