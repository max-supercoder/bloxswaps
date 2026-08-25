"use client";

import { slugifyName } from "@bloxswaps/common";
import { Field, TextInput } from "@cms/app/(admin)/_components/fields";
import { SLUG_PATTERN } from "@cms/constants/content";
import { Button } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createCategoryAction } from "../actions";

export function NewCategoryForm({ locale }: { locale: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  // Once the slug has been touched by hand the name stops driving it, or an edit would be undone
  // on the next keystroke in the name.
  const [isSlugEdited, setIsSlugEdited] = useState(false);

  const canCreate = !!name.trim() && SLUG_PATTERN.test(slug);

  const create = () =>
    startTransition(async () => {
      setError(null);
      try {
        await createCategoryAction({
          slug,
          name: name.trim(),
          translationName: name.trim(),
          locale,
        });
        setName("");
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
      <div>
        <Button onPress={() => setIsOpen(true)} size="sm" variant="ghost">
          New category
        </Button>
      </div>
    );

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border/60 bg-surface/40 p-3.5">
      <span className="font-bold text-sm">New category</span>

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-danger text-xs">
          {error}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name">
          <TextInput
            onChange={(value) => {
              setName(value);
              if (!isSlugEdited) setSlug(slugifyName(value));
            }}
            placeholder="Murder Mystery 2"
            value={name}
          />
        </Field>

        <Field label="Slug">
          <TextInput
            onChange={(value) => {
              setIsSlugEdited(true);
              setSlug(value);
            }}
            placeholder="murder-mystery-2"
            value={slug}
          />
        </Field>
      </div>

      <p className="text-[11px] text-foreground/40">
        The name is written as the {locale.toUpperCase()} copy. Every other
        locale falls back to it until someone writes one.
      </p>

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
    </section>
  );
}
