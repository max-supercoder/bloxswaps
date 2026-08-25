import { defaultLocale, locales } from "@bloxswaps/common";
import { listCategories } from "@cms/lib/admin/categories";
import { CategoryCard } from "./_components/CategoryCard";
import { LocaleBar } from "./_components/LocaleBar";
import { NewCategoryForm } from "./_components/NewCategoryForm";

interface CategoriesPageProps {
  searchParams: Promise<{ locale?: string }>;
}

export default async function CategoriesPage({
  searchParams,
}: CategoriesPageProps) {
  const { locale: requested } = await searchParams;
  const locale = (locales as readonly string[]).includes(requested ?? "")
    ? (requested as string)
    : defaultLocale;

  const categories = await listCategories(locale);

  // Every card offers to move posts somewhere, so each one needs to know about the others.
  const destinations = categories.map((category) => ({
    id: category.id,
    name: category.translations[0]?.name ?? category.name,
  }));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-bold text-lg">Categories</h1>
        <p className="text-[11px] text-foreground/40">
          One locale at a time, so a gap in a language is visible across every
          category at once. Nothing machine-translates these.
        </p>
      </div>

      <LocaleBar current={locale} />

      <NewCategoryForm locale={locale} />

      <div className="flex flex-col gap-3">
        {categories.map((category) => (
          <CategoryCard
            category={category}
            destinations={destinations}
            // Each card seeds its fields from these props once, so the locale belongs in the key
            // or switching would leave the previous language's copy in the boxes.
            key={`${category.id}:${locale}`}
            locale={locale}
          />
        ))}
      </div>
    </div>
  );
}
