import * as fs from "node:fs";
import path from "node:path";
import { ItemRarity, PriceSource, PrismaClient } from "../../generated/client";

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

// Replicates the spread logic from scraper.service.ts + price.service.ts
const SPREAD = 0.05;
const MIN_BUY = 1;
const MIN_SELL = 2;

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

// ---------------------------------------------------------------------------
// CSV Parsing
// ---------------------------------------------------------------------------

function parseCSVLine(line: string): string[] {
  const fields: string[] = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] === '"') {
      const end = line.indexOf('"', i + 1);
      fields.push(line.slice(i + 1, end));
      i = end + 2;
    } else if (line[i] === ",") {
      fields.push("");
      i++;
    } else {
      const end = line.indexOf(",", i);
      fields.push(end === -1 ? line.slice(i) : line.slice(i, end));
      i = end === -1 ? line.length : end + 1;
    }
  }
  return fields;
}

function parseValue(raw: string): number | null {
  if (!raw || raw.trim() === "") return null;
  const cleaned = raw.replace(/,/g, "").trim();
  const num = Number(cleaned);
  return Number.isNaN(num) || num <= 0 ? null : num;
}

// ---------------------------------------------------------------------------
// Name Normalization
// ---------------------------------------------------------------------------

interface ParsedName {
  name: string;
  type?: string; // "Knife" | "Gun" | "Pet" | etc.
  chroma?: boolean;
  year?: number;
}

// Arabic → Roman numeral conversion (handles any positive integer)
const ROMAN_VALUES = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
const ROMAN_SYMBOLS = [
  "M",
  "CM",
  "D",
  "CD",
  "C",
  "XC",
  "L",
  "XL",
  "X",
  "IX",
  "V",
  "IV",
  "I",
];

function toRoman(num: number): string {
  let result = "";
  for (let i = 0; i < ROMAN_VALUES.length; i++) {
    while (num >= ROMAN_VALUES[i]) {
      result += ROMAN_SYMBOLS[i];
      num -= ROMAN_VALUES[i];
    }
  }
  return result;
}

// Strip apostrophes for fuzzy comparison: "Nik's Scythe" → "niks scythe"
function stripApostrophes(s: string): string {
  return s.replace(/[''`]/g, "").toLowerCase();
}

// Insert spaces into PascalCase/camelCase: "ElderwoodScythe" → "Elderwood Scythe"
// Only splits on lowercase→uppercase boundary (not "iRevolver" → "i Revolver")
function splitCamelCase(s: string): string {
  return s.replace(/([a-z])([A-Z])/g, (_, lo, hi) => {
    // Don't split single-letter prefixes like "i" in "iRevolver"
    const before = s.slice(0, s.indexOf(lo + hi));
    const wordStart = before.lastIndexOf(" ") + 1;
    const wordSoFar = before.slice(wordStart) + lo;
    if (wordSoFar.length <= 1) return lo + hi;
    return `${lo} ${hi}`;
  });
}

// Convert trailing arabic numerals to roman: "Eternal3" → "Eternal III", "Sparkle10" → "Sparkle X"
function arabicToRoman(s: string): string {
  return s.replace(/([a-zA-Z])(\d+)$/, (_, letter, digits) => {
    const num = Number(digits);
    return num > 0 ? `${letter} ${toRoman(num)}` : `${letter}${digits}`;
  });
}

function normalizeName(raw: string): ParsedName {
  let name = raw.trim();
  let type: string | undefined;
  let chroma: boolean | undefined;
  let year: number | undefined;

  // 1. Extract parenthetical hints anywhere in the string:
  //    "Tree (gun) 2015", "Overseer (knife)", "Elf (2017)", "Ornament2 (knife)"
  const parenMatch = name.match(/\((\w+)\)/);
  if (parenMatch) {
    const hint = parenMatch[1].toLowerCase();
    if (hint === "gun" || hint === "knife") {
      type = hint.charAt(0).toUpperCase() + hint.slice(1);
    } else if (hint === "pet") {
      type = hint.charAt(0).toUpperCase() + hint.slice(1);
    } else if (/^20\d{2}$/.test(parenMatch[1])) {
      year = Number(parenMatch[1]);
    }
    name = name.replace(/\s*\(\w+\)\s*/, " ").trim();
  }

  // 2. Trailing year: "Bats 2016", "Ginger Gun 2018"
  if (year === undefined) {
    const trailingYear = name.match(/\s+(20\d{2})$/);
    if (trailingYear) {
      year = Number(trailingYear[1]);
      name = name.replace(/\s+20\d{2}$/, "").trim();
    }
  }

  // 3. Type hint at end of name (after year strip): "Zombie Gun" → type: "Gun"
  if (!type) {
    const typeMatch = name.match(/\s+(Gun|Knife)$/i);
    if (typeMatch) {
      type =
        typeMatch[1].charAt(0).toUpperCase() +
        typeMatch[1].slice(1).toLowerCase();
      name = name.replace(/\s+(Gun|Knife)$/i, "").trim();
    }
  }

  // 4. Chroma: "LugerChroma", "ChromaDarkbringer", "Chroma Fire Bunny"
  if (/Chroma$/i.test(name)) {
    name = name.replace(/Chroma$/i, "").trim();
    chroma = true;
  } else if (/^Chroma\s*/i.test(name)) {
    name = name.replace(/^Chroma\s*/i, "").trim();
    chroma = true;
  }

  // 5. Split PascalCase: "ElderwoodScythe" → "Elderwood Scythe"
  name = splitCamelCase(name);

  // Note: arabic→roman conversion is NOT applied here because some DB items
  // use arabic numerals (Sparkle1, Sparkle10). Instead, the roman variant is
  // tried as a fallback in nameVariants().

  return { name, type, chroma, year };
}

// ---------------------------------------------------------------------------
// Sheet Parsing
// ---------------------------------------------------------------------------

const VALID_RARITIES = new Set(Object.values(ItemRarity));

interface SheetRow {
  rawDisplayName: string;
  sheetRarity?: ItemRarity;
  sheetType?: string; // "Pet" or empty
  prices: { date: Date; value: number }[];
}

function parseSheet(csvPath: string): SheetRow[] {
  const csv = fs.readFileSync(csvPath, "utf8");
  const lines = csv.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length < 2) throw new Error("Sheet has no data rows");

  // Columns: DisplayName(0), Rarity(1), Type(2), ItemID(3), dates(4-11)
  const rows: SheetRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const fields = parseCSVLine(lines[i]);
    const rawDisplayName = fields[0]?.trim();
    if (!rawDisplayName) continue;

    const rawRarity = fields[1]?.trim().toUpperCase();
    const sheetRarity =
      rawRarity && VALID_RARITIES.has(rawRarity as ItemRarity)
        ? (rawRarity as ItemRarity)
        : undefined;

    const sheetType = fields[2]?.trim() || undefined;

    // Skip pets — they're not in our item_details table
    if (sheetType === "Pet") continue;

    const prices: { date: Date; value: number }[] = [];
    for (let col = 0; col < DATE_COLUMNS.length; col++) {
      const value = parseValue(fields[col + 4]);
      if (value !== null) {
        prices.push({ date: DATE_COLUMNS[col], value });
      }
    }

    if (prices.length > 0) {
      rows.push({ rawDisplayName, sheetRarity, sheetType, prices });
    }
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Item Matching
// ---------------------------------------------------------------------------

interface DbItem {
  id: string;
  displayName: string;
  type: string;
  rarity: ItemRarity;
  chroma: boolean;
  year: number | null;
}

// Pre-load all items for efficient matching
async function loadAllItems(): Promise<DbItem[]> {
  return prisma.itemDetails.findMany({
    select: {
      id: true,
      displayName: true,
      type: true,
      rarity: true,
      chroma: true,
      year: true,
    },
  });
}

// Known names that normalization can't solve — map normalized sheet name → DB displayName
const MANUAL_OVERRIDES: Record<string, string> = {
  "Elderwood Gun": "Elderwood Revolver",
  "Ginger Bread": "Gingerbread",
  "Candy Corn": "CandyCorn",
  "HL II": "HL2",
  "Nik Scythe": "Nik's Scythe",
  "Battle Axe II": "BattleAxe II",
};

// Generate name variants to try: exact, without spaces, apostrophe-stripped, etc.
function nameVariants(name: string): string[] {
  const variants: string[] = [];

  // Manual override first (highest priority)
  if (MANUAL_OVERRIDES[name]) variants.push(MANUAL_OVERRIDES[name]);

  variants.push(name);

  // Without spaces (for "Battle Axe" → "BattleAxe")
  const noSpaces = name.replace(/\s+/g, "");
  if (noSpaces !== name) variants.push(noSpaces);

  // Arabic → Roman fallback (for "Eternal3" → "Eternal III")
  // Tried after the original because some DB items use arabic (Sparkle1)
  const roman = arabicToRoman(name);
  if (roman !== name) variants.push(roman);

  return variants;
}

function findCandidates(name: string, allItems: DbItem[]): DbItem[] {
  for (const variant of nameVariants(name)) {
    // Exact match
    let candidates = allItems.filter((it) => it.displayName === variant);
    if (candidates.length > 0) return candidates;

    // Apostrophe-fuzzy match
    const fuzzy = stripApostrophes(variant);
    candidates = allItems.filter(
      (it) => stripApostrophes(it.displayName) === fuzzy,
    );
    if (candidates.length > 0) return candidates;

    // Case-insensitive match
    candidates = allItems.filter(
      (it) => it.displayName.toLowerCase() === variant.toLowerCase(),
    );
    if (candidates.length > 0) return candidates;
  }
  return [];
}

// The sheet's price data spans 2017–2020. Items with a year after 2020
// couldn't have had prices in that timeframe, so they can be excluded.
const LATEST_SHEET_YEAR = 2020;

function disambiguate(
  candidates: DbItem[],
  parsed: ParsedName,
  sheetRarity: ItemRarity | undefined,
): DbItem | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  let pool = candidates;

  // Chroma
  if (parsed.chroma !== undefined) {
    const filtered = pool.filter((it) => it.chroma === parsed.chroma);
    if (filtered.length >= 1) pool = filtered;
  } else {
    const filtered = pool.filter((it) => !it.chroma);
    if (filtered.length >= 1) pool = filtered;
  }
  if (pool.length === 1) return pool[0];

  // Type
  if (parsed.type) {
    const filtered = pool.filter((it) => it.type === parsed.type);
    if (filtered.length >= 1) pool = filtered;
  }
  if (pool.length === 1) return pool[0];

  // Year: use the parsed year from the sheet name if available
  if (parsed.year !== undefined) {
    const filtered = pool.filter(
      (it) => it.year === parsed.year || it.year === null,
    );
    if (filtered.length >= 1) pool = filtered;
  }
  if (pool.length === 1) return pool[0];

  // Sheet rarity as tiebreaker (only for disambiguation)
  if (sheetRarity) {
    const filtered = pool.filter((it) => it.rarity === sheetRarity);
    if (filtered.length >= 1) pool = filtered;
  }
  if (pool.length === 1) return pool[0];

  // Temporal filter: items released after the sheet's date range can't be the
  // source of this historical data. E.g. a 2024 Snowman can't have had a
  // price in 2017–2020.
  {
    const filtered = pool.filter(
      (it) => it.year === null || it.year <= LATEST_SHEET_YEAR,
    );
    if (filtered.length >= 1) pool = filtered;
  }
  if (pool.length === 1) return pool[0];

  return null;
}

function findMatch(
  parsed: ParsedName,
  sheetRarity: ItemRarity | undefined,
  allItems: DbItem[],
): DbItem | null {
  const candidates = findCandidates(parsed.name, allItems);
  return disambiguate(candidates, parsed, sheetRarity);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

interface MatchResult {
  displayName: string;
  itemDetailsId: string | null;
  matchedAs?: string;
  priceCount: number;
  error?: string;
}

async function run(csvPath: string, dryRun: boolean) {
  console.log(dryRun ? "=== DRY RUN ===" : "=== IMPORTING ===");
  console.log(`Reading ${csvPath}...`);

  const rows = parseSheet(csvPath);
  console.log(`Parsed ${rows.length} items (pets excluded) with price data.\n`);

  const allItems = await loadAllItems();
  console.log(`Loaded ${allItems.length} items from DB.\n`);

  const matched: MatchResult[] = [];
  const unmatched: MatchResult[] = [];

  for (const row of rows) {
    const parsed = normalizeName(row.rawDisplayName);
    const item = findMatch(parsed, row.sheetRarity, allItems);

    if (!item) {
      unmatched.push({
        displayName: row.rawDisplayName,
        itemDetailsId: null,
        priceCount: row.prices.length,
        error: `no unique match (normalized: "${parsed.name}"${parsed.chroma ? ", chroma" : ""}${parsed.type ? `, ${parsed.type}` : ""}${parsed.year ? `, ${parsed.year}` : ""})`,
      });
      continue;
    }

    matched.push({
      displayName: row.rawDisplayName,
      itemDetailsId: item.id,
      matchedAs: item.displayName,
      priceCount: row.prices.length,
    });

    if (dryRun) continue;

    // Idempotency: skip dates already imported
    const existing = await prisma.price.findMany({
      where: {
        itemDetailsId: item.id,
        source: PriceSource.MM2VALUES_WAYBACK,
      },
      select: { createdAt: true },
    });
    const existingDates = new Set(
      existing.map((p) => p.createdAt.toISOString()),
    );

    const newPrices = row.prices
      .filter((p) => !existingDates.has(p.date.toISOString()))
      .map((p) => {
        const { marketPrice, buyPrice, sellPrice } = derivePrices(p.value);
        return {
          createdAt: p.date,
          marketPrice,
          buyPrice,
          sellPrice,
          itemDetailsId: item.id,
          demand: null,
          source: PriceSource.MM2VALUES_WAYBACK,
        };
      });

    if (newPrices.length > 0) {
      await prisma.price.createMany({ data: newPrices });
    }
  }

  // Report
  console.log("--- Results ---");
  console.log(
    `Matched:   ${matched.length} items (${matched.reduce((s, m) => s + m.priceCount, 0)} price points)`,
  );
  console.log(`Unmatched: ${unmatched.length} items\n`);

  if (unmatched.length > 0) {
    console.log("Unmatched items:");
    for (const u of unmatched) {
      console.log(`  "${u.displayName}" — ${u.error}`);
    }
  }

  if (matched.length > 0 && dryRun) {
    console.log("\nMatched items (sample):");
    for (const m of matched.slice(0, 10)) {
      console.log(
        `  "${m.displayName}" → "${m.matchedAs}" (${m.priceCount} prices)`,
      );
    }
    if (matched.length > 10)
      console.log(`  ... and ${matched.length - 10} more`);
  }

  if (!dryRun && matched.length > 0) {
    console.log(`\nInserted price records for ${matched.length} items.`);
  }
}

const csvPath = path.join(
  process.cwd(),
  "scripts",
  "data",
  "mm2values",
  "export.csv",
);
const dryRun = process.argv.includes("--dry-run");

run(csvPath, dryRun)
  .catch((error) => {
    console.error("Error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
