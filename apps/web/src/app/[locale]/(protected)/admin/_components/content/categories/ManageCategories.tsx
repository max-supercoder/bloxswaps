"use client";

import {
  defaultLocale,
  locales,
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
  SLUG_PATTERN,
  slugifyName,
} from "@bloxswaps/common";
import type { Category } from "@bloxswaps/database";
import type {
  CategoryResponseDto,
  CategoryTranslationResponseDto,
} from "@bloxswaps/dto";
import { Button, Card, cn, Modal, Spinner, toast } from "@heroui/react";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import {
  useCategoriesQuery,
  useCreateCategory,
  useDeleteCategory,
  useTranslateCategory,
  useUpdateCategory,
  useUpsertCategoryTranslation,
} from "@web/src/hooks/admin/useContentQueries";
import { motion } from "motion/react";
import { useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import {
  CharacterCount,
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
} from "../fields";

/** The per-locale copy of a category — every field the public category page renders. */
interface TranslationDraft {
  name: CategoryTranslationResponseDto["name"];
  pageDescription: NonNullable<
    CategoryTranslationResponseDto["pageDescription"]
  >;
  metaTitle: NonNullable<CategoryTranslationResponseDto["metaTitle"]>;
  metaDescription: NonNullable<
    CategoryTranslationResponseDto["metaDescription"]
  >;
}

// Inputs are always controlled strings, so an absent translation reads as blanks rather than
// undefined — and a field cleared back to blank is sent as null to actually unset it.
const toDraft = (
  translation: CategoryTranslationResponseDto | undefined,
): TranslationDraft => ({
  name: translation?.name ?? "",
  pageDescription: translation?.pageDescription ?? "",
  metaTitle: translation?.metaTitle ?? "",
  metaDescription: translation?.metaDescription ?? "",
});

const orNull = (value: string) => value.trim() || null;

function LabelledField({
  label,
  htmlFor,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label className={FIELD_LABEL_CLASS} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  );
}

/**
 * Deleting takes every locale with it, so it asks first. Post.categoryId is not nullable, so a
 * category holding posts also needs somewhere to send them — the dialog picks that destination
 * rather than refusing, which left the button permanently dead while every category had posts.
 */
function DeleteCategoryButton({
  category,
  categories,
  name,
  isPending,
  onDelete,
}: {
  category: CategoryResponseDto;
  categories: CategoryResponseDto[];
  name: CategoryTranslationResponseDto["name"];
  isPending: boolean;
  onDelete: (reassignTo?: Category["id"]) => void;
}) {
  const [reassignTo, setReassignTo] = useState<Category["id"]>("");

  const translationCount = category.translations.length;
  const destinations = categories.filter((item) => item.id !== category.id);
  const needsDestination = category.postCount > 0;

  return (
    <Modal>
      <Modal.Trigger>
        <Button aria-label="Delete category" size="sm" variant="ghost">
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
                    Delete this category?
                  </Modal.Heading>
                </Modal.Header>
                <Modal.Body className="flex flex-col gap-3 text-sm text-white/70">
                  <p>
                    “{name}” and its {translationCount} translation
                    {translationCount === 1 ? "" : "s"} will be removed, and
                    /blog/category/{category.slug} will start returning 404s.
                  </p>

                  {needsDestination &&
                    (destinations.length ? (
                      <div>
                        <div className={FIELD_LABEL_CLASS}>
                          Move its {category.postCount} post
                          {category.postCount === 1 ? "" : "s"} to
                        </div>
                        <select
                          aria-label="Category to move the posts to"
                          className={FIELD_INPUT_CLASS}
                          value={reassignTo}
                          onChange={(event) =>
                            setReassignTo(event.target.value)
                          }
                        >
                          <option value="">Choose a category…</option>
                          {destinations.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.translations.find(
                                (row) => row.locale === defaultLocale,
                              )?.name ?? item.game}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <p className="text-danger">
                        This is the only category, so its {category.postCount}{" "}
                        post{category.postCount === 1 ? "" : "s"} have nowhere
                        to go. Create another category first.
                      </p>
                    ))}
                </Modal.Body>
                <Modal.Footer className="justify-end gap-2">
                  <Button size="sm" variant="ghost" onPress={close}>
                    Cancel
                  </Button>
                  <Button
                    className="bg-danger text-white"
                    isDisabled={needsDestination && !reassignTo}
                    isPending={isPending}
                    size="sm"
                    onPress={() => onDelete(reassignTo || undefined)}
                  >
                    {needsDestination ? "Move and delete" : "Delete"}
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

function CategoryCard({
  category,
  categories,
}: {
  category: CategoryResponseDto;
  categories: CategoryResponseDto[];
}) {
  const updateCategory = useUpdateCategory();
  const upsertTranslation = useUpsertCategoryTranslation();
  const translateCategory = useTranslateCategory();
  const deleteCategory = useDeleteCategory();

  const [locale, setLocale] =
    useState<CategoryTranslationResponseDto["locale"]>(defaultLocale);
  const [game, setGame] = useState(category.game);
  const [slug, setSlug] = useState(category.slug);
  const [featuredImageUrl, setFeaturedImageUrl] = useState(
    category.featuredImageUrl ?? "",
  );
  const [iconUrl, setIconUrl] = useState(category.iconUrl ?? "");

  const translationFor = (code: CategoryTranslationResponseDto["locale"]) =>
    category.translations.find((item) => item.locale === code);

  const [draft, setDraft] = useState(() => toDraft(translationFor(locale)));

  // The name the rest of the admin knows this category by, and the public fallback when a
  // locale has no copy of its own.
  const sourceName = translationFor(defaultLocale)?.name ?? category.game;

  const saved = toDraft(translationFor(locale));
  const isTranslationDirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const isCategoryDirty =
    game !== category.game ||
    slug !== category.slug ||
    featuredImageUrl !== (category.featuredImageUrl ?? "") ||
    iconUrl !== (category.iconUrl ?? "");

  const canSave =
    (isCategoryDirty || isTranslationDirty) &&
    !!draft.name.trim() &&
    SLUG_PATTERN.test(slug);

  // Switching locales swaps the whole draft, so an unsaved edit does not bleed into the copy
  // for the locale being opened.
  const onLocaleChange = (next: CategoryTranslationResponseDto["locale"]) => {
    setLocale(next);
    setDraft(toDraft(translationFor(next)));
  };

  const patch = (values: Partial<TranslationDraft>) =>
    setDraft({ ...draft, ...values });

  const onSave = async () => {
    try {
      if (isCategoryDirty)
        await updateCategory.mutateAsync({
          categoryId: category.id,
          game,
          slug,
          featuredImageUrl: orNull(featuredImageUrl),
          iconUrl: orNull(iconUrl),
        });

      if (isTranslationDirty)
        await upsertTranslation.mutateAsync({
          categoryId: category.id,
          locale,
          name: draft.name.trim(),
          pageDescription: orNull(draft.pageDescription),
          metaTitle: orNull(draft.metaTitle),
          metaDescription: orNull(draft.metaDescription),
        });

      toast.success(`Saved ${draft.name.trim()}`);
    } catch {
      // Both mutations report failure through their shared onError.
    }
  };

  // Unsaved edits would be overwritten by the copy coming back, so the source has to be saved
  // first — hence the button going dead the moment anything is dirty.
  const onTranslate = () =>
    translateCategory.mutate(
      { categoryId: category.id },
      {
        onSuccess: (translated) => {
          setDraft(
            toDraft(
              translated.translations.find((item) => item.locale === locale),
            ),
          );
          toast.success(`Translated ${sourceName}`, {
            description:
              "Machine translations are live immediately — read them before you rely on them.",
          });
        },
      },
    );

  const onDelete = (reassignTo?: Category["id"]) =>
    deleteCategory.mutate(
      { categoryId: category.id, reassignTo },
      { onSuccess: () => toast.success(`Deleted ${sourceName}`) },
    );

  const id = (field: string) => `${field}-${category.id}`;

  return (
    <Card className="border border-border/30 bg-overlay p-5">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="h-2 w-2 rounded-full bg-accent" />
        <span className="font-semibold text-white">{sourceName}</span>
        <span className="rounded-md border border-border/50 bg-background px-2 py-0.5 text-[11px] font-bold text-white/50">
          /{category.slug}
        </span>
        <select
          aria-label="Locale being edited"
          className={cn(FIELD_INPUT_CLASS, "ms-auto w-auto")}
          value={locale}
          onChange={(event) => onLocaleChange(event.target.value)}
        >
          {locales.map((code) => (
            <option key={code} value={code}>
              {code.toUpperCase()}
              {translationFor(code) ? "" : " — empty"}
            </option>
          ))}
        </select>
        <Button
          isDisabled={isCategoryDirty || isTranslationDirty}
          isPending={translateCategory.isPending}
          size="sm"
          variant="ghost"
          onPress={onTranslate}
        >
          Translate all
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <LabelledField htmlFor={id("name")} label="Name">
          <input
            className={FIELD_INPUT_CLASS}
            id={id("name")}
            value={draft.name}
            onChange={(event) => patch({ name: event.target.value })}
          />
        </LabelledField>

        <LabelledField htmlFor={id("game")} label="Full game name">
          <input
            className={FIELD_INPUT_CLASS}
            id={id("game")}
            value={game}
            onChange={(event) => setGame(event.target.value)}
          />
        </LabelledField>

        <LabelledField htmlFor={id("slug")} label="Slug">
          <input
            className={cn(FIELD_INPUT_CLASS, "font-mono")}
            id={id("slug")}
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
          />
        </LabelledField>

        <LabelledField htmlFor={id("icon")} label="Icon URL">
          <input
            className={cn(FIELD_INPUT_CLASS, "font-mono")}
            id={id("icon")}
            placeholder="https://…"
            value={iconUrl}
            onChange={(event) => setIconUrl(event.target.value)}
          />
        </LabelledField>

        <LabelledField
          className="md:col-span-2"
          htmlFor={id("featured")}
          label="Featured image URL"
        >
          <input
            className={cn(FIELD_INPUT_CLASS, "font-mono")}
            id={id("featured")}
            placeholder="https://…"
            value={featuredImageUrl}
            onChange={(event) => setFeaturedImageUrl(event.target.value)}
          />
        </LabelledField>

        <LabelledField
          className="md:col-span-2"
          htmlFor={id("page-description")}
          label="Page description"
        >
          <textarea
            className={cn(FIELD_INPUT_CLASS, "resize-y")}
            id={id("page-description")}
            rows={2}
            value={draft.pageDescription}
            onChange={(event) => patch({ pageDescription: event.target.value })}
          />
        </LabelledField>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label
              className={cn(FIELD_LABEL_CLASS, "mb-0")}
              htmlFor={id("meta-title")}
            >
              Meta title
            </label>
            <CharacterCount
              length={draft.metaTitle.length}
              max={META_TITLE_MAX_LENGTH}
            />
          </div>
          <input
            className={FIELD_INPUT_CLASS}
            id={id("meta-title")}
            value={draft.metaTitle}
            onChange={(event) => patch({ metaTitle: event.target.value })}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label
              className={cn(FIELD_LABEL_CLASS, "mb-0")}
              htmlFor={id("meta-description")}
            >
              Meta description
            </label>
            <CharacterCount
              length={draft.metaDescription.length}
              max={META_DESCRIPTION_MAX_LENGTH}
            />
          </div>
          <input
            className={FIELD_INPUT_CLASS}
            id={id("meta-description")}
            value={draft.metaDescription}
            onChange={(event) => patch({ metaDescription: event.target.value })}
          />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <span className="text-[11px] text-white/40">
          {category.postCount} post{category.postCount === 1 ? "" : "s"} ·{" "}
          {category.translations.length} locale
          {category.translations.length === 1 ? "" : "s"} translated · source{" "}
          {defaultLocale.toUpperCase()}
        </span>
        <div className="flex items-center gap-2">
          <DeleteCategoryButton
            categories={categories}
            category={category}
            isPending={deleteCategory.isPending}
            name={sourceName}
            onDelete={onDelete}
          />

          <Button
            className="bg-btn-grad border border-accent text-white"
            isDisabled={!canSave}
            isPending={updateCategory.isPending || upsertTranslation.isPending}
            size="sm"
            onPress={onSave}
          >
            Save
          </Button>
        </div>
      </div>
    </Card>
  );
}

function NewCategoryForm({ onDone }: { onDone: () => void }) {
  const createCategory = useCreateCategory();
  const [name, setName] = useState("");
  const [game, setGame] = useState("");
  // Empty means "follow the name". Typing here pins it, because the slug is the category's
  // public URL and renaming it later must not move the page.
  const [slugOverride, setSlugOverride] = useState("");

  const slug = slugOverride || slugifyName(name);
  const canCreate = !!name.trim() && !!game.trim() && SLUG_PATTERN.test(slug);

  // Failures are reported by the mutation's shared onError, so this only says what went right.
  const onCreate = () =>
    createCategory.mutate(
      { slug, name: name.trim(), game: game.trim() },
      {
        onSuccess: () => {
          toast.success(`Created ${name.trim()}`);
          onDone();
        },
      },
    );

  return (
    <Card className="flex flex-col gap-3 border border-accent/40 bg-overlay p-4">
      <div className={FIELD_LABEL_CLASS}>New category</div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <input
          aria-label="Category name"
          className={FIELD_INPUT_CLASS}
          placeholder="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <input
          aria-label="Full game name"
          className={FIELD_INPUT_CLASS}
          placeholder="Full game name"
          value={game}
          onChange={(event) => setGame(event.target.value)}
        />
      </div>

      <div>
        <div className={FIELD_LABEL_CLASS}>Category URL</div>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="shrink-0 font-mono text-xs text-white/30">
            /blog/category/
          </span>
          <input
            aria-label="Category slug"
            className={cn(FIELD_INPUT_CLASS, "font-mono")}
            placeholder="mm2"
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
          isPending={createCategory.isPending}
          size="sm"
          onPress={onCreate}
        >
          Create category
        </Button>
      </div>
    </Card>
  );
}

export default function ManageCategories() {
  const { data: categories, isPending } = useCategoriesQuery();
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
          New category
        </Button>
      </div>

      {isCreating && <NewCategoryForm onDone={() => setIsCreating(false)} />}

      {categories?.length ? (
        <motion.div
          animate="show"
          className="flex flex-col gap-4"
          initial="hidden"
          variants={ADMIN_ANIMATION_VARIANTS.container}
        >
          {categories.map((category) => (
            <motion.div
              key={category.id}
              variants={ADMIN_ANIMATION_VARIANTS.cardLift}
            >
              <CategoryCard categories={categories} category={category} />
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <Card className="border border-border/30 bg-overlay py-10 text-center text-sm text-white/50">
          No categories yet.
        </Card>
      )}
    </div>
  );
}
