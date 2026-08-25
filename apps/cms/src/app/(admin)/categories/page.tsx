import { defaultLocale } from "@bloxswaps/common";
import { listCategories } from "@cms/lib/admin/categories";
import { CategoryCard } from "./_components/CategoryCard";
import { NewCategoryForm } from "./_components/NewCategoryForm";

/**
 * English only, by decision: a category name is a Roblox game title, which is a proper noun in
 * most languages, and nothing machine-translates categories so every locale would be hand-written.
 * The other 20 locales keep whatever rows they already have; this screen simply does not edit them.
 */
export default async function CategoriesPage() {
  const categories = await listCategories(defaultLocale);

  // Every card offers to move posts somewhere, so each one needs to know about the others.
  const destinations = categories.map((category) => ({
    id: category.id,
    name: category.translations[0]?.name ?? category.name,
  }));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-bold text-2xl">Categories</h1>
          <p className="mt-1 text-foreground/50 text-xs">
            Game categories and their page-level SEO settings.
          </p>
        </div>

        <NewCategoryForm locale={defaultLocale} />
      </div>

      <div className="flex flex-col gap-3.5">
        {categories.map((category) => (
          <CategoryCard
            category={category}
            destinations={destinations}
            key={category.id}
            locale={defaultLocale}
          />
        ))}
      </div>
    </div>
  );
}
