import * as fs from "node:fs";
import path from "node:path";
import { type ItemRarity, PrismaClient } from "../generated/client";

// One-time seed: load an ItemDetails prod snapshot CSV into an empty DB so the
// roskins backfill can be dry-run against prod-shape items without touching
// prod. Point DATABASE_URL at the sim DB before running.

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
  const iTotal = col("total_quantity");
  const iAvail = col("available_quantity");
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
    console.error(
      `Refusing to seed: ItemDetails already has ${existing} rows. Use an empty DB.`,
    );
    process.exit(1);
  }

  const data = rows.map((r) => ({
    id: r[iId],
    inGameName: r[iIn],
    displayName: r[iDisp],
    assetId: r[iAsset],
    totalQuantity: Number(r[iTotal] || 0),
    availableQuantity: Number(r[iAvail] || 0),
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
