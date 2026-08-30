// The catalogue, in the shape apps/screen-trader/scripts/build_lookalikes.py reads it.
//
// Kept separate from the generator because the generator has to run the agent's
// own matcher, which is Python, and this is the only part that needs the
// database.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "../packages/database/generated/client/index.js";

const prisma = new PrismaClient();
const items = await prisma.itemDetails.findMany({
  select: {
    id: true,
    inGameName: true,
    displayName: true,
    rarity: true,
    chroma: true,
    image: true,
    type: true,
  },
  orderBy: { id: "asc" },
});
await prisma.$disconnect();

const target =
  process.argv[2] ??
  fileURLToPath(
    new URL("../apps/screen-trader/catalogue.json", import.meta.url),
  );
writeFileSync(target, JSON.stringify(items));
console.log(`wrote ${target}: ${items.length} items`);
