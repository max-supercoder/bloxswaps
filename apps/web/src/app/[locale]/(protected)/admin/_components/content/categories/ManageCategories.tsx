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

const INPUT_CLASSNAME =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 outline-none transition-colors focus:border-accent/70";

const LABEL_CLASSNAME =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-white/50";

function CategoryCard({ category }: { category: CategoryResponseDto }) {
  const updateCategory = useUpdateCategory();
  const [game, setGame] = useState(category.game);
  const [slug, setSlug] = useState(category.slug);

  const isDirty = game !== category.game || slug !== category.slug;

  const onSave = async () => {
    try {
      await updateCategory.mutateAsync({ categoryId: category.id, game, slug });
      toast.success(`Saved ${game}`);
    } catch (error) {
      toast.danger((error as Error).message);
    }
  };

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
          <label className={LABEL_CLASSNAME} htmlFor={`game-${category.id}`}>
            Full game name
          </label>
          <input
            className={INPUT_CLASSNAME}
            id={`game-${category.id}`}
            value={game}
            onChange={(event) => setGame(event.target.value)}
          />
        </div>
        <div>
          <label className={LABEL_CLASSNAME} htmlFor={`slug-${category.id}`}>
            Slug
          </label>
          <input
            className={INPUT_CLASSNAME}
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
