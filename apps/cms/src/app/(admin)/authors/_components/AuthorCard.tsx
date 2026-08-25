"use client";

import { Field, TextInput } from "@cms/app/(admin)/_components/fields";
import { SLUG_PATTERN } from "@cms/constants/content";
import type { Prisma } from "@cms/generated/client";
import type { AdminAuthor, SocialLink } from "@cms/lib/admin/authors";
import { Button, cn } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteAuthorAction, updateAuthorAction } from "../actions";
import { type AuthorDraft, AuthorFields } from "./AuthorFields";
import { DeleteAuthorButton } from "./DeleteAuthorButton";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

const orNull = (value: string) => value.trim() || null;

export function AuthorCard({
  author,
  soleBylineCount,
}: {
  author: AdminAuthor;
  soleBylineCount: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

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

  const run = (work: () => Promise<unknown>) =>
    startTransition(async () => {
      setError(null);
      try {
        await work();
        router.refresh();
      } catch (cause) {
        setError((cause as Error).message);
      }
    });

  const save = () =>
    run(async () => {
      await updateAuthorAction(author.id, slug, {
        name: draft.name.trim(),
        title: orNull(draft.title),
        avatarUrl: orNull(draft.avatarUrl),
        bio: (draft.bio ?? {}) as Prisma.InputJsonValue,
        socialLinks: draft.socialLinks,
      });
      setIsEditing(false);
    });

  const postCount = author._count.posts;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border/60 bg-surface/40 p-3.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent font-bold text-accent-foreground text-xs">
          {author.avatarUrl ? (
            /* biome-ignore lint/performance/noImgElement: an arbitrary editor-supplied URL, same call as ImageUploadField */
            <img
              alt=""
              className="size-full object-cover"
              src={author.avatarUrl}
            />
          ) : (
            initials(author.name)
          )}
        </span>

        <span className="font-bold text-sm">{author.name}</span>
        <span className="rounded-md border border-border/50 bg-background px-2 py-0.5 font-bold text-[11px] text-foreground/50">
          /{author.slug}
        </span>
        {author.title && (
          <span className="text-[11px] text-foreground/40">{author.title}</span>
        )}
        <span className="text-[11px] text-foreground/40">
          {postCount} post{postCount === 1 ? "" : "s"}
        </span>

        <span className="grow" />

        <Button
          isDisabled={isPending}
          onPress={() => setIsEditing(!isEditing)}
          size="sm"
          variant="ghost"
        >
          {isEditing ? "Close" : "Edit"}
        </Button>

        <DeleteAuthorButton
          author={author}
          isPending={isPending}
          onDelete={() => run(() => deleteAuthorAction(author.id))}
          postCount={postCount}
          soleBylineCount={soleBylineCount}
        />
      </div>

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-danger text-xs">
          {error}
        </p>
      )}

      {isEditing && (
        <>
          <Field label="Slug">
            <TextInput onChange={setSlug} placeholder="jane-doe" value={slug} />
          </Field>

          <AuthorFields
            draft={draft}
            onChange={(patch) => setDraft({ ...draft, ...patch })}
          />

          <div className="flex items-center justify-end gap-3">
            {!isSlugValid && (
              <span className="text-[11px] text-danger">
                Lowercase letters, digits and single hyphens only
              </span>
            )}
            {slug !== author.slug && isSlugValid && (
              // Same call as categories: no redirect is written, so say so before saving.
              <span className="text-[11px] text-warning">
                /blog/author/{author.slug} will start returning 404s
              </span>
            )}
            <Button
              className={cn(
                canSave &&
                  "border border-accent bg-accent text-accent-foreground",
              )}
              isDisabled={!canSave}
              isPending={isPending}
              onPress={save}
              size="sm"
            >
              Save
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
