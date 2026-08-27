"use client";

import { slugifyName } from "@bloxswaps/common";
import { Field, TextInput } from "@cms/app/(admin)/_components/fields";
import { SLUG_PATTERN } from "@cms/constants/content";
import type { Prisma } from "@cms/generated/client";
import { Button, Card } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createAuthorAction } from "../actions";
import { type AuthorDraft, AuthorFields } from "./AuthorFields";

const EMPTY: AuthorDraft = {
  name: "",
  title: "",
  avatarUrl: "",
  bio: { type: "doc", content: [{ type: "paragraph" }] },
  socialLinks: [],
};

export function NewAuthorForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<AuthorDraft>(EMPTY);
  const [slug, setSlug] = useState("");
  // Once the slug is touched by hand the name stops driving it, or an edit would be undone on the
  // next keystroke in the name.
  const [isSlugEdited, setIsSlugEdited] = useState(false);

  const canCreate = !!draft.name.trim() && SLUG_PATTERN.test(slug);

  const create = () =>
    startTransition(async () => {
      setError(null);
      try {
        await createAuthorAction(slug, {
          name: draft.name.trim(),
          title: draft.title.trim() || null,
          avatarUrl: draft.avatarUrl.trim() || null,
          bio: (draft.bio ?? {}) as Prisma.InputJsonValue,
          socialLinks: draft.socialLinks,
        });
        setDraft(EMPTY);
        setSlug("");
        setIsSlugEdited(false);
        setIsOpen(false);
        router.refresh();
      } catch (cause) {
        setError((cause as Error).message);
      }
    });

  if (!isOpen)
    return (
      <div className="flex justify-end">
        {/* Same affordance as "+ New Post" on the blog list: one primary action per screen, and it
            looks like one. */}
        <button
          className="flex items-center gap-1.5 rounded-md border border-accent bg-accent px-4 py-2.5 font-bold text-accent-foreground text-xs transition-colors hover:bg-accent-hover"
          onClick={() => setIsOpen(true)}
          type="button"
        >
          + New author
        </button>
      </div>
    );

  return (
    <Card className="flex flex-col gap-3 border border-border/30 bg-overlay p-4">
      <span className="font-bold text-foreground text-sm">New author</span>

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-danger text-xs">
          {error}
        </p>
      )}

      <AuthorFields
        draft={draft}
        onChange={(patch) => {
          setDraft({ ...draft, ...patch });
          if (patch.name !== undefined && !isSlugEdited)
            setSlug(slugifyName(patch.name));
        }}
      />

      <Field label="Slug">
        <TextInput
          onChange={(value) => {
            setIsSlugEdited(true);
            setSlug(value);
          }}
          placeholder="jane-doe"
          value={slug}
        />
      </Field>

      <div className="flex justify-end gap-2">
        <Button onPress={() => setIsOpen(false)} size="sm" variant="ghost">
          Cancel
        </Button>
        <Button
          className="border border-accent bg-accent text-accent-foreground"
          isDisabled={!canCreate}
          isPending={isPending}
          onPress={create}
          size="sm"
        >
          Create
        </Button>
      </div>
    </Card>
  );
}
