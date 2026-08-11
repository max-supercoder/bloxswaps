"use client";

import { defaultLocale } from "@bloxswaps/common";
import type { CategoryResponseDto } from "@bloxswaps/dto";
import { Button, Card, Spinner, toast } from "@heroui/react";
import {
  useCategoriesQuery,
  useUpdateCategory,
} from "@web/src/hooks/admin/useContentQueries";
import { motion } from "motion/react";
import { useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import { FIELD_INPUT_CLASS, FIELD_LABEL_CLASS } from "../fields";

function CategoryCard({ category }: { category: CategoryResponseDto }) {
  const updateCategory = useUpdateCategory();
  const [game, setGame] = useState(category.game);
  const [slug, setSlug] = useState(category.slug);

  const isDirty = game !== category.game || slug !== category.slug;

  // Failure is reported by the mutation's shared onError, so this only says what went right.
  const onSave = () =>
    updateCategory.mutate(
      { categoryId: category.id, game, slug },
      { onSuccess: () => toast.success(`Saved ${game}`) },
    );

  return (
    <Card className="border border-border/30 bg-overlay p-5">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="h-2 w-2 rounded-full bg-accent" />
        <span className="font-semibold text-white">{category.game}</span>
        <span className="rounded-md border border-border/50 bg-background px-2 py-0.5 text-[11px] font-bold text-white/50">
          /{category.slug}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className={FIELD_LABEL_CLASS} htmlFor={`game-${category.id}`}>
            Full game name
          </label>
          <input
            className={FIELD_INPUT_CLASS}
            id={`game-${category.id}`}
            value={game}
            onChange={(event) => setGame(event.target.value)}
          />
        </div>
        <div>
          <label className={FIELD_LABEL_CLASS} htmlFor={`slug-${category.id}`}>
            Slug
          </label>
          <input
            className={FIELD_INPUT_CLASS}
            id={`slug-${category.id}`}
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
          />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <span className="text-[11px] text-white/40">
          {category.translations.length} locale
          {category.translations.length === 1 ? "" : "s"} translated · source{" "}
          {defaultLocale.toUpperCase()}
        </span>
        <Button
          className="bg-btn-grad border border-accent text-white"
          isDisabled={!isDirty}
          isPending={updateCategory.isPending}
          size="sm"
          onPress={onSave}
        >
          Save
        </Button>
      </div>
    </Card>
  );
}

export default function ManageCategories() {
  const { data: categories, isPending } = useCategoriesQuery();

  if (isPending)
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );

  if (!categories?.length)
    return (
      <Card className="border border-border/30 bg-overlay py-10 text-center text-sm text-white/50">
        No categories yet.
      </Card>
    );

  return (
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
          <CategoryCard category={category} />
        </motion.div>
      ))}
    </motion.div>
  );
}
