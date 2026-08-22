import * as fs from "node:fs";
import path from "node:path";
import { type ItemRarity, PrismaClient } from "../generated/client";

// Load an ItemDetails prod snapshot CSV. If ItemDetails already has rows,
// truncates item_details CASCADE then inserts. Point DATABASE_URL at the sim
// DB before running (not prod).

const prisma = new PrismaClient();

const CSV_PATH = path.join(
  process.cwd(),
  "scripts",
  "data",
  "item-details-prod-snapshot-2026-04-14.csv",
);

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out;
}

async function main() {
  const text = fs.readFileSync(CSV_PATH, "utf8");
  const lines = text
    .split("\n")
    .map((l) => l.replace(/\r$/, ""))
    .filter((l) => l.length > 0);
  const header = parseCsvLine(lines[0]).map((h) => h.replace(/"/g, ""));
  const col = (name: string) => {
    const idx = header.indexOf(name);
    if (idx < 0) throw new Error(`missing column: ${name}`);
    return idx;
  };

  const iId = col("id");
  const iIn = col("in_game_name");
  const iDisp = col("display_name");
  const iAsset = col("asset_id");
  const iImg = col("image");
  const iType = col("type");
  const iYear = col("year");
  const iRarity = col("rarity");
  const iChroma = col("chroma");
  const iStock = col("stock_limit");
  const iManual = col("manual_price");

  const rows = lines.slice(1).map((l) => parseCsvLine(l));
  console.log(`Read ${rows.length} rows from ${path.basename(CSV_PATH)}.`);

  const existing = await prisma.itemDetails.count();
  if (existing > 0) {
    console.log(
      `ItemDetails already has ${existing} rows; truncating item_details CASCADE…`,
    );
    // Clears ItemDetails and all FK dependents (price, trade_item, etc.).
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE "item_details" CASCADE`);
  }

  const data = rows.map((r) => ({
    id: r[iId],
    inGameName: r[iIn],
    displayName: r[iDisp],
    assetId: r[iAsset],
    image: r[iImg],
    type: r[iType],
    year: r[iYear] === "" ? null : Number(r[iYear]),
    rarity: r[iRarity] as ItemRarity,
    chroma: r[iChroma] === "true",
    stockLimit: Number(r[iStock] || 0),
    manualPrice: r[iManual] === "true",
  }));

  const res = await prisma.itemDetails.createMany({
    data,
    skipDuplicates: true,
  });
  console.log(`Inserted ${res.count} ItemDetails rows.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
