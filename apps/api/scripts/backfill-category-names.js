"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@bloxswaps/common");
const client_1 = require("@bloxswaps/database/client");
async function main() {
    const isApply = process.argv.includes("--apply");
    const categories = await client_1.prisma.category.findMany({
        include: { translations: { where: { locale: common_1.defaultLocale } } },
        orderBy: { slug: "asc" },
    });
    const missing = categories.filter(({ translations }) => !translations.length);
    for (const category of missing) {
        console.log(`${category.slug} -> name "${category.game}"`);
        if (isApply)
            await client_1.prisma.categoryTranslation.create({
                data: {
                    categoryId: category.id,
                    locale: common_1.defaultLocale,
                    name: category.game,
                },
            });
    }
    console.log(`\n${missing.length} of ${categories.length} categories had no ${common_1.defaultLocale} translation.`);
    console.log(isApply
        ? "Done. Publish anything, or restart the web app, to clear its cached pages."
        : "Dry run — pass --apply to write these changes.");
    await client_1.prisma.$disconnect();
}
void main();
//# sourceMappingURL=backfill-category-names.js.map