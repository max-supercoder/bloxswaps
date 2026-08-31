"use client";

import {
  CharacterCount,
  Field,
  TextArea,
  TextInput,
} from "@cms/app/(admin)/_components/fields";
import { ImageUploadField } from "@cms/app/(admin)/_components/ImageUploadField";
import {
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
  SLUG_PATTERN,
} from "@cms/constants/content";
import type { Category } from "@cms/generated/client";
import type { AdminCategory } from "@cms/lib/admin/categories";
import { Button, cn } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  deleteCategoryAction,
  saveCategoryTranslationAction,
  updateCategoryAction,
} from "../actions";
import { DeleteCategoryButton } from "./DeleteCategoryButton";

export interface CategoryDestination {
  id: Category["id"];
  name: string;
}

/// Blank rather than undefined, so every input is controlled; a field cleared back to blank is
/// sent as null to actually unset it rather than storing an empty string.
const orNull = (value: string) => value.trim() || null;

const FIELD_GRID = "grid gap-x-4 gap-y-3.5 sm:grid-cols-2";

/**
 * Only the shared half is labelled. The English fields above it are what this screen is for, and
 * naming the default states the obvious; the exception is that `Category` columns are the same in
 * every locale, which is also the only reason two fields here both read as "name".
 */
function SharedGroup({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2 border-border/40 border-b pb-2">
        <span className="font-bold text-[11px] text-foreground/70 uppercase tracking-wider">
          Same in every language
        </span>
        <span className="text-[11px] text-foreground/35">
          Shared by every locale
        </span>
      </div>
      <div className={FIELD_GRID}>{children}</div>
    </div>
  );
}

export function CategoryCard({
  category,
  destinations,
  locale,
}: {
  category: AdminCategory;
  destinations: CategoryDestination[];
  locale: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const translation = category.translations[0];

  const [slug, setSlug] = useState(category.slug);
  const [name, setName] = useState(category.name);
  const [iconUrl, setIconUrl] = useState(category.iconUrl ?? "");
  const [featuredImageUrl, setFeaturedImageUrl] = useState(
    category.featuredImageUrl ?? "",
  );

  const [localeName, setLocaleName] = useState(translation?.name ?? "");
  const [pageDescription, setPageDescription] = useState(
    translation?.pageDescription ?? "",
  );
  const [metaTitle, setMetaTitle] = useState(translation?.metaTitle ?? "");
  const [metaDescription, setMetaDescription] = useState(
    translation?.metaDescription ?? "",
  );

  const isSlugValid = SLUG_PATTERN.test(slug);
  const canSave = isSlugValid && !!name.trim() && !!localeName.trim();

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

  // Both halves go in one action so a save cannot land the slug change and drop the copy.
  const save = () =>
    run(async () => {
      await updateCategoryAction(category.id, {
        slug,
        name: name.trim(),
        iconUrl: orNull(iconUrl),
        featuredImageUrl: orNull(featuredImageUrl),
      });
      await saveCategoryTranslationAction(category.id, locale, {
        name: localeName.trim(),
        pageDescription: orNull(pageDescription),
        metaTitle: orNull(metaTitle),
        metaDescription: orNull(metaDescription),
      });
    });

  const postCount = category._count.posts;

  return (
    <section className="flex flex-col gap-5 rounded-lg border border-border/40 bg-surface/30 p-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="font-semibold text-[15px] text-foreground">
          {translation?.name || category.name}
        </span>
        <span className="rounded-md border border-border/50 bg-background px-2 py-0.5 font-mono text-[11px] text-foreground/50">
          /{category.slug}
        </span>

        <span className="grow" />

        {!translation && (
          <span className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 font-bold text-[10px] text-warning uppercase tracking-wide">
            No {locale.toUpperCase()} copy
          </span>
        )}
        <span className="text-[11px] text-foreground/40 tabular-nums">
          {postCount} post{postCount === 1 ? "" : "s"}
        </span>

        <DeleteCategoryButton
          category={category}
          destinations={destinations.filter((item) => item.id !== category.id)}
          isPending={isPending}
          onDelete={(reassignTo) =>
            run(() => deleteCategoryAction(category.id, reassignTo))
          }
          postCount={postCount}
        />
      </div>

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-danger text-xs">
          {error}
        </p>
      )}

      <div className={FIELD_GRID}>
        <Field label="Name">
          <TextInput
            onChange={setLocaleName}
            placeholder="What readers see in this language"
            value={localeName}
          />
        </Field>

        <Field
          label="Meta title"
          trailing={
            <CharacterCount
              length={metaTitle.length}
              max={META_TITLE_MAX_LENGTH}
            />
          }
        >
          <TextInput onChange={setMetaTitle} value={metaTitle} />
        </Field>

        <div className="sm:col-span-2">
          <Field label="Page description">
            <TextArea
              onChange={setPageDescription}
              placeholder="Intro copy at the top of the category page"
              value={pageDescription}
            />
          </Field>
        </div>

        <div className="sm:col-span-2">
          <Field
            label="Meta description"
            trailing={
              <CharacterCount
                length={metaDescription.length}
                max={META_DESCRIPTION_MAX_LENGTH}
              />
            }
          >
            {/* A textarea, not an input: 160 characters do not read in a single line, and the
                counter above is meaningless if the text scrolls out of view. */}
            <TextArea
              onChange={setMetaDescription}
              placeholder="What Google shows beneath the title"
              rows={2}
              value={metaDescription}
            />
          </Field>
        </div>
      </div>

      <SharedGroup>
        <Field label="Default name">
          <TextInput
            onChange={setName}
            placeholder="Used where no translation exists"
            value={name}
          />
        </Field>

        <Field label="Slug">
          <TextInput onChange={setSlug} placeholder="mm2" value={slug} />
        </Field>

        {/* Upload or paste, like every other image in the CMS. These took a URL only, so an icon
            had to be hosted somewhere else first — the one place an editor had to leave the tool
            to finish a job it was meant to do. */}
        <Field label="Icon">
          <ImageUploadField
            onChange={setIconUrl}
            shape="square"
            value={iconUrl}
          />
        </Field>

        <Field label="Featured image">
          <ImageUploadField
            onChange={setFeaturedImageUrl}
            value={featuredImageUrl}
          />
        </Field>
      </SharedGroup>

      <div className="flex items-center justify-end gap-3 border-border/40 border-t pt-3.5">
        {!isSlugValid && (
          <span className="text-[11px] text-danger">
            Lowercase letters, digits and single hyphens only
          </span>
        )}
        {slug !== category.slug && isSlugValid && (
          // Worth saying out loud: unlike a post, a category slug change leaves no redirect.
          <span className="text-[11px] text-warning">
            /blog/category/{category.slug} will start returning 404s
          </span>
        )}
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
    </section>
  );
}
