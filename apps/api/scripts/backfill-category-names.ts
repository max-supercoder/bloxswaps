import { defaultLocale } from "@bloxswaps/common";
import { prisma } from "@bloxswaps/database/client";

/**
 * Gives every category a source-locale translation. The Contentful migration created Category
 * rows but no CategoryTranslation, so their name, page description and meta fields were blank in
 * the admin with nothing able to fill them.
 *
 * Only the name is written, seeded from the game name — the same string the public page already
 * falls back to, so applying this changes nothing a visitor sees. Descriptions and meta copy are
 * editorial and stay empty for a human to write.
 *
 * Safe to re-run: categories that already have a source translation are left untouched, so an
 * editor's wording is never overwritten.
 */
async function main() {
  const isApply = process.argv.includes("--apply");

  const categories = await prisma.category.findMany({
    include: { translations: { where: { locale: defaultLocale } } },
    orderBy: { slug: "asc" },
  });

  const missing = categories.filter(({ translations }) => !translations.length);

  for (const category of missing) {
    console.log(`${category.slug} -> name "${category.game}"`);

    if (isApply)
      await prisma.categoryTranslation.create({
        data: {
          categoryId: category.id,
          locale: defaultLocale,
          name: category.game,
        },
      });
  }

  console.log(
    `\n${missing.length} of ${categories.length} categories had no ${defaultLocale} translation.`,
  );
  console.log(
    isApply
      ? "Done. Publish anything, or restart the web app, to clear its cached pages."
      : "Dry run — pass --apply to write these changes.",
  );

  await prisma.$disconnect();
}

void main();
