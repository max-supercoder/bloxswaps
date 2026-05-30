import * as fs from "node:fs";
import path from "node:path";
import { PriceSource, PrismaClient } from "../../generated/client";

// One-time mm2values backfill (redesigned). The exported CSV now carries the
// canonical prod ItemDetails cuid in its ItemID column, so we match by id
// directly — no more fuzzy name matching. Each row contributes up to 8 Price
// points (one per date column) tagged source = MM2VALUES_WAYBACK.
//
// Point DATABASE_URL at the dev DB, the sim DB (seeded from the prod CSV via
// seedItemDetailsFromProdCsv.ts), or prod. Always dry-run first.
//
//   pnpm tsx scripts/backfills/mm2values.ts --dry-run

const prisma = new PrismaClient();

// The 8 date columns from the Google Sheet, mapped to ISO dates.
const DATE_COLUMNS = [
  new Date("2017-11-28T00:00:00Z"),
  new Date("2017-12-29T00:00:00Z"),
  new Date("2018-02-02T00:00:00Z"),
  new Date("2020-01-31T00:00:00Z"),
  new Date("2020-03-22T00:00:00Z"),
  new Date("2020-05-13T00:00:00Z"),
  new Date("2020-07-27T00:00:00Z"),
  new Date("2020-12-30T00:00:00Z"),
];

const SPREAD = 0.05;
const MIN_BUY = 1;
const MIN_SELL = 2;

const CSV_PATH = path.join(
  process.cwd(),
  "scripts",
  "data",
  "mm2values",
  "export.csv",
);

function derivePrices(marketPrice: number) {
  const half = SPREAD / 2;
  const buy = Math.max(
    MIN_BUY,
    Math.round(marketPrice * (1 - half) * 100) / 100,
  );
  const sell = Math.max(
    MIN_SELL,
    Math.round(marketPrice * (1 + half) * 100) / 100,
  );
  return { marketPrice, buyPrice: buy, sellPrice: sell };
}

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
      } else inQuotes = !inQuotes;
    } else if (c === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}

function parseValue(raw: string): number | null {
  if (!raw || raw.trim() === "") return null;
  const cleaned = raw.replace(/,/g, "").trim();
  const num = Number(cleaned);
  return Number.isNaN(num) || num <= 0 ? null : num;
}

interface SheetRow {
  itemId: string;
  displayName: string;
  prices: (number | null)[]; // length === DATE_COLUMNS.length
}

function readSheet(): SheetRow[] {
  const text = fs.readFileSync(CSV_PATH, "utf8");
  const lines = text
    .split("\n")
    .map((l) => l.replace(/\r$/, ""))
    .filter((l) => l.length > 0);
  const header = parseCsvLine(lines[0]);
  const idIdx = header.indexOf("ItemID");
  const nameIdx = header.indexOf("Display Name");
  if (idIdx < 0 || nameIdx < 0) {
    throw new Error("CSV missing required columns: ItemID and/or Display Name");
  }
  // Sheet layout: the 8 price columns are the 8 columns immediately after
  // the "Dates Nov 28th 2017" label column (index = idIdx+1 = "Dates ...").
  const firstPriceIdx = header.indexOf("Dates Nov 28th 2017") + 1;

  const rows: SheetRow[] = [];
  for (const line of lines.slice(1)) {
    const cols = parseCsvLine(line);
    const itemId = cols[idIdx]?.trim() ?? "";
    if (!itemId) continue;
    const prices = DATE_COLUMNS.map((_, i) =>
      parseValue(cols[firstPriceIdx + i] ?? ""),
    );
    rows.push({ itemId, displayName: cols[nameIdx]?.trim() ?? "", prices });
  }
  return rows;
}

interface ReportEntry {
  itemId: string;
  displayName: string;
  matched: { id: string; displayName: string } | null;
  pricePointsToInsert: number;
  inserted?: number;
  reason?: string;
}

async function run(dryRun: boolean) {
  console.log(dryRun ? "=== DRY RUN ===" : "=== IMPORTING ===");

  const rows = readSheet();
  console.log(`Loaded ${rows.length} mm2values rows.`);

  const ids = [...new Set(rows.map((r) => r.itemId))];
  const items = await prisma.itemDetails.findMany({
    where: { id: { in: ids } },
    select: { id: true, displayName: true },
  });
  const byId = new Map(items.map((it) => [it.id, it]));
  console.log(
    `Found ${items.length}/${ids.length} ItemDetails for the row IDs.\n`,
  );

  const report: ReportEntry[] = [];
  let matchedCount = 0;
  let totalInserted = 0;

  for (const row of rows) {
    const item = byId.get(row.itemId);
    if (!item) {
      report.push({
        itemId: row.itemId,
        displayName: row.displayName,
        matched: null,
        pricePointsToInsert: 0,
        reason: "ItemDetails id not found in target DB",
      });
      continue;
    }
    matchedCount++;

    const points = row.prices
      .map((value, i) => ({ value, createdAt: DATE_COLUMNS[i] }))
      .filter((p): p is { value: number; createdAt: Date } => p.value !== null);

    const entry: ReportEntry = {
      itemId: row.itemId,
      displayName: row.displayName,
      matched: { id: item.id, displayName: item.displayName },
      pricePointsToInsert: points.length,
    };

    if (dryRun || points.length === 0) {
      report.push(entry);
      continue;
    }

    const existing = await prisma.price.findMany({
      where: {
        itemDetailsId: item.id,
        source: PriceSource.MM2VALUES_WAYBACK,
      },
      select: { createdAt: true },
    });
    const existingIsos = new Set(
      existing.map((p) => p.createdAt.toISOString()),
    );

    const newPrices = points
      .filter((p) => !existingIsos.has(p.createdAt.toISOString()))
      .map((p) => {
        const { marketPrice, buyPrice, sellPrice } = derivePrices(p.value);
        return {
          createdAt: p.createdAt,
          marketPrice,
          buyPrice,
          sellPrice,
          itemDetailsId: item.id,
          source: PriceSource.MM2VALUES_WAYBACK,
        };
      });

    if (newPrices.length > 0) {
      await prisma.price.createMany({ data: newPrices });
      totalInserted += newPrices.length;
      entry.inserted = newPrices.length;
    }
    report.push(entry);
  }

  const unmatched = report.filter((r) => !r.matched);
  const totalPoints = report
    .filter((r) => r.matched)
    .reduce((s, r) => s + r.pricePointsToInsert, 0);

  console.log("--- Results ---");
  console.log(
    `Matched:   ${matchedCount} rows (${totalPoints} price points to insert)`,
  );
  console.log(`Unmatched: ${unmatched.length} rows`);
  if (!dryRun) console.log(`Inserted:  ${totalInserted} rows`);
  console.log();

  if (unmatched.length > 0) {
    console.log("Unmatched (first 20):");
    for (const u of unmatched.slice(0, 20)) {
      console.log(`  ${u.itemId} "${u.displayName}" — ${u.reason}`);
    }
    if (unmatched.length > 20) {
      console.log(`  ...and ${unmatched.length - 20} more`);
    }
  }
}

const dryRun = process.argv.includes("--dry-run");
run(dryRun)
  .catch((err) => {
    console.error("Error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
