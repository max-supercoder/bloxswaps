import * as fs from "node:fs";
import path from "node:path";
import {
  type ItemRarity,
  PriceSource,
  PrismaClient,
} from "../../generated/client";

// One-time roskins backfill. For each entry in roskins-history.json we match
// the roskins item to an ItemDetails row by strict, hint-driven lookup and
// insert its price history as Price rows with source = ROSKINS_SCRAPE.
//
// Point DATABASE_URL at the dev DB, the sim DB (seeded from the prod CSV via
// seedItemDetailsFromProdCsv.ts), or prod. Always dry-run first.
//
//   pnpm tsx scripts/backfills/roskins.ts --dry-run

const prisma = new PrismaClient();

const WINDOW_END = new Date("2025-05-22T00:00:00Z");

// Manual tiebreakers for prod rows that can't be disambiguated automatically
// (e.g. genuine duplicates). Keyed by roskins `code`, value is the DB
// inGameName to pick. One-off script — add entries as needed.
const MANUAL_OVERRIDES: Record<string, string> = {
  "heart-balloon": "HeartBalloon",
};
const SPREAD = 0.05;
const MIN_BUY = 1;
const MIN_SELL = 2;

const REPORT_PATH = path.join(
  process.cwd(),
  "scripts",
  "data",
  "roskins",
  "backfill-report.json",
);
const INPUT_PATH = path.join(
  process.cwd(),
  "scripts",
  "data",
  "roskins",
  "roskins-history.json",
);

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

interface RoskinsEntry {
  item: {
    code: string;
    name: string;
    type: string;
    rarity: string;
    [k: string]: unknown;
  };
  history: { baseValue: number; demand: number | null; createdAt: string }[];
}
type RoskinsData = Record<string, RoskinsEntry>;

// ---------------------------------------------------------------------------
// Token sets (hints encoded in roskins `code`)
// ---------------------------------------------------------------------------

const RARITY_TOKENS = new Set([
  "common",
  "uncommon",
  "rare",
  "legendary",
  "ancient",
  "vintage",
  "godly",
  "unique",
  "halloween",
  "christmas",
]);
const TYPE_TOKENS = new Set(["gun", "knife", "pet"]);
const COLOR_TOKENS = new Set([
  "gold",
  "silver",
  "bronze",
  "blue",
  "red",
  "green",
  "purple",
  "orange",
  "yellow",
  "pink",
  "black",
  "white",
]);

// ---------------------------------------------------------------------------
// Normalization
// ---------------------------------------------------------------------------

function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titleCase(t: string): string {
  return t.length === 0 ? t : t[0].toUpperCase() + t.slice(1).toLowerCase();
}

interface ParsedCode {
  year?: number;
  rarityHint?: ItemRarity;
  typeHint?: string;
  colorHint?: string;
  chromaHint: boolean;
}

function parseCode(code: string): ParsedCode {
  const tokens = code.toLowerCase().split("-");
  const p: ParsedCode = { chromaHint: false };
  for (const t of tokens) {
    if (t === "chroma") p.chromaHint = true;
    else if (/^\d{4}$/.test(t)) p.year = Number(t);
    else if (RARITY_TOKENS.has(t)) p.rarityHint = t.toUpperCase() as ItemRarity;
    else if (TYPE_TOKENS.has(t)) p.typeHint = titleCase(t);
    else if (COLOR_TOKENS.has(t)) p.colorHint = t;
  }
  return p;
}

interface Normalized {
  lookupKeys: string[]; // normalized name variants to try, in preference order
  chroma: boolean;
  type: string;
  year?: number;
  rarity?: ItemRarity; // when undefined, don't constrain (e.g. chroma)
  colorHint?: string;
}

// Strip hint tokens (rarity/type/year) from a normalized name so lookups still
// match when roskins redundantly packs hints into the name. Color tokens are
// preserved because they are part of the canonical display name in our DB.
// If stripping leaves nothing (e.g. name is literally "2015"), keep the
// original — the name itself IS the identifier.
function stripHintTokens(normName: string): string {
  const stripped = normName
    .split(" ")
    .filter(
      (w) =>
        !RARITY_TOKENS.has(w) &&
        !TYPE_TOKENS.has(w) &&
        !/^\d{4}$/.test(w) &&
        w !== "chroma",
    )
    .join(" ")
    .trim();
  return stripped || normName;
}

function normalize(entry: RoskinsEntry): Normalized {
  const { name, code, type, rarity } = entry.item;
  const parsed = parseCode(code);

  const chroma =
    rarity === "CHROMA" || /^chroma\b/i.test(name) || parsed.chromaHint;

  const rawBase = name.replace(/^chroma\s+/i, "").trim();
  const baseNorm = stripHintTokens(normalizeName(rawBase));

  const keys: string[] = [];
  if (parsed.colorHint) {
    const colorWord = parsed.colorHint;
    if (baseNorm.split(" ").includes(colorWord)) {
      keys.push(baseNorm);
    } else {
      keys.push(`${colorWord} ${baseNorm}`.trim(), baseNorm);
    }
  } else {
    keys.push(baseNorm);
  }

  let resolvedRarity: ItemRarity | undefined;
  if (rarity !== "CHROMA" && rarity) {
    resolvedRarity = rarity as ItemRarity;
  } else if (parsed.rarityHint) {
    resolvedRarity = parsed.rarityHint;
  }

  return {
    lookupKeys: keys,
    chroma,
    type: parsed.typeHint ?? titleCase(type),
    year: parsed.year,
    rarity: resolvedRarity,
    colorHint: parsed.colorHint,
  };
}

// ---------------------------------------------------------------------------
// DB
// ---------------------------------------------------------------------------

interface DbItem {
  id: string;
  displayName: string;
  inGameName: string;
  normName: string;
  type: string;
  rarity: ItemRarity;
  chroma: boolean;
  year: number | null;
  inferredYear: number | null;
}

// Parse a 4-digit year out of an in_game_name like "Gingerbread_K_2019" so we
// can still match a roskins year-tagged code against a DB row that has the
// year baked into its name but `year` column left null.
function inferYearFromInGameName(name: string): number | null {
  const m = name.match(/(?:^|[^0-9])(\d{4})(?:[^0-9]|$)/);
  if (!m) return null;
  const y = Number(m[1]);
  return y >= 2010 && y <= 2099 ? y : null;
}

async function loadItems(): Promise<DbItem[]> {
  const rows = await prisma.itemDetails.findMany({
    select: {
      id: true,
      displayName: true,
      inGameName: true,
      type: true,
      rarity: true,
      chroma: true,
      year: true,
    },
  });
  return rows.map((r) => ({
    ...r,
    normName: normalizeName(r.displayName),
    inferredYear: r.year ?? inferYearFromInGameName(r.inGameName),
  }));
}

// Index each DB item under BOTH its full normalized displayName and the
// hint-stripped variant, so a roskins lookup key like "rainbow" (from code
// "rainbow-gun", with the type token stripped) still finds the DB row
// "Rainbow Gun". Asymmetric normalization was the single biggest miss.
function buildIndex(items: DbItem[]): Map<string, DbItem[]> {
  const idx = new Map<string, DbItem[]>();
  const add = (key: string, it: DbItem) => {
    if (!key) return;
    const bucket = idx.get(key);
    if (bucket) {
      if (!bucket.includes(it)) bucket.push(it);
    } else idx.set(key, [it]);
  };
  for (const it of items) {
    add(it.normName, it);
    add(stripHintTokens(it.normName), it);
  }
  return idx;
}

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

interface MatchBreakdown {
  lookupKeyUsed: string;
  candidateCount: number;
  filteredCount: number;
  reason?: string;
}

function matchOne(
  p: Normalized,
  code: string,
  index: Map<string, DbItem[]>,
  claimed: Set<string>,
): { item: DbItem | null; breakdown: MatchBreakdown } {
  const override = MANUAL_OVERRIDES[code];
  if (override) {
    for (const bucket of index.values()) {
      for (const it of bucket) {
        if (it.inGameName === override && !claimed.has(it.id)) {
          return {
            item: it,
            breakdown: {
              lookupKeyUsed: `manual:${override}`,
              candidateCount: 1,
              filteredCount: 1,
              reason: "manual override",
            },
          };
        }
      }
    }
  }

  let bucket: DbItem[] = [];
  let keyUsed = p.lookupKeys[0];
  for (const k of p.lookupKeys) {
    const b = index.get(k);
    if (b && b.length > 0) {
      bucket = b;
      keyUsed = k;
      break;
    }
  }

  if (bucket.length === 0) {
    return {
      item: null,
      breakdown: {
        lookupKeyUsed: keyUsed,
        candidateCount: 0,
        filteredCount: 0,
        reason: `no ItemDetails with displayName ~= ${p.lookupKeys.join(" | ")}`,
      },
    };
  }

  // Strict filters: if roskins specifies it, DB must match.
  const filtered = bucket.filter((it) => {
    if (claimed.has(it.id)) return false;
    if (it.chroma !== p.chroma) return false;
    if (it.type !== p.type) return false;
    if (p.year !== undefined && it.inferredYear !== p.year) return false;
    if (p.rarity !== undefined && it.rarity !== p.rarity) return false;
    return true;
  });

  if (filtered.length === 1) {
    return {
      item: filtered[0],
      breakdown: {
        lookupKeyUsed: keyUsed,
        candidateCount: bucket.length,
        filteredCount: 1,
      },
    };
  }

  // Tiebreaker: when roskins has no year and strict filters still leave
  // multiple candidates, prefer the earliest-year DB row. Roskins started
  // tracking in ~2020, so their year-less codes historically reference the
  // oldest variant (e.g. "magma-knife" → MagmaK 2017, not Magma_K_2021).
  // null year is treated as oldest (pre-dates our year tagging).
  if (filtered.length > 1 && p.year === undefined) {
    const yearOf = (it: DbItem) =>
      it.inferredYear ?? it.year ?? Number.NEGATIVE_INFINITY;
    const minYear = filtered.reduce(
      (m, it) => Math.min(m, yearOf(it)),
      Number.POSITIVE_INFINITY,
    );
    const earliest = filtered.filter((it) => yearOf(it) === minYear);
    if (earliest.length === 1) {
      return {
        item: earliest[0],
        breakdown: {
          lookupKeyUsed: keyUsed,
          candidateCount: bucket.length,
          filteredCount: filtered.length,
          reason: `earliest-year tiebreaker (year=${minYear === Number.NEGATIVE_INFINITY ? "null" : minYear})`,
        },
      };
    }
  }

  return {
    item: null,
    breakdown: {
      lookupKeyUsed: keyUsed,
      candidateCount: bucket.length,
      filteredCount: filtered.length,
      reason:
        filtered.length === 0
          ? `no candidate passes strict filters (chroma=${p.chroma}, type=${p.type}${p.year ? `, year=${p.year}` : ""}${p.rarity ? `, rarity=${p.rarity}` : ""})`
          : `${filtered.length} candidates still ambiguous after strict filters`,
    },
  };
}

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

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
// Main
// ---------------------------------------------------------------------------

interface ReportEntry {
  code: string;
  roskinsName: string;
  pricePointsInWindow: number;
  matched: {
    id: string;
    displayName: string;
    type: string;
    rarity: ItemRarity;
    chroma: boolean;
    year: number | null;
  } | null;
  breakdown: MatchBreakdown;
  inserted?: number;
}

// Process most-specific codes first so generic, year-less codes don't steal
// DB rows that a year-tagged code should claim.
function specificity(p: Normalized): number {
  return (p.year !== undefined ? 2 : 0) + (p.rarity !== undefined ? 1 : 0);
}

async function run(dryRun: boolean) {
  console.log(dryRun ? "=== DRY RUN ===" : "=== IMPORTING ===");

  const data = JSON.parse(fs.readFileSync(INPUT_PATH, "utf8")) as RoskinsData;
  const entries = Object.values(data);
  console.log(`Loaded ${entries.length} roskins items.`);

  const items = await loadItems();
  const index = buildIndex(items);
  console.log(`Loaded ${items.length} ItemDetails.\n`);

  const parsed = entries.map((e) => ({ entry: e, p: normalize(e) }));
  parsed.sort((a, b) => specificity(b.p) - specificity(a.p));

  const claimed = new Set<string>();
  const report: ReportEntry[] = [];
  let matchedCount = 0;
  let skippedNoData = 0;
  let totalInserted = 0;

  for (const { entry, p } of parsed) {
    const pointsInWindow = entry.history.filter(
      (h) => new Date(h.createdAt) < WINDOW_END && h.baseValue > 0,
    );

    // Skip entries with no usable price data — no point matching them and
    // they'd otherwise claim a DB row that a data-bearing entry might want.
    if (pointsInWindow.length === 0) {
      skippedNoData++;
      continue;
    }

    const { item, breakdown } = matchOne(p, entry.item.code, index, claimed);

    const reportEntry: ReportEntry = {
      code: entry.item.code,
      roskinsName: entry.item.name,
      pricePointsInWindow: pointsInWindow.length,
      matched: item
        ? {
            id: item.id,
            displayName: item.displayName,
            type: item.type,
            rarity: item.rarity,
            chroma: item.chroma,
            year: item.year,
          }
        : null,
      breakdown,
    };

    if (!item) {
      report.push(reportEntry);
      continue;
    }

    claimed.add(item.id);
    matchedCount++;

    if (dryRun || pointsInWindow.length === 0) {
      report.push(reportEntry);
      continue;
    }

    const existing = await prisma.price.findMany({
      where: { itemDetailsId: item.id, source: PriceSource.ROSKINS_SCRAPE },
      select: { createdAt: true },
    });
    const existingIsos = new Set(
      existing.map((pr) => pr.createdAt.toISOString()),
    );

    const newPrices = pointsInWindow
      .filter((h) => !existingIsos.has(new Date(h.createdAt).toISOString()))
      .map((h) => {
        const { marketPrice, buyPrice, sellPrice } = derivePrices(h.baseValue);
        return {
          createdAt: new Date(h.createdAt),
          marketPrice,
          buyPrice,
          sellPrice,
          itemDetailsId: item.id,
          demand: h.demand,
          source: PriceSource.ROSKINS_SCRAPE,
        };
      });

    if (newPrices.length > 0) {
      await prisma.price.createMany({ data: newPrices });
      totalInserted += newPrices.length;
      reportEntry.inserted = newPrices.length;
    }
    report.push(reportEntry);
  }

  const unmatched = report.filter((r) => !r.matched);
  const totalPoints = report
    .filter((r) => r.matched)
    .reduce((s, r) => s + r.pricePointsInWindow, 0);

  console.log("--- Results ---");
  console.log(
    `Matched:   ${matchedCount} items (${totalPoints} price points in window)`,
  );
  console.log(`Unmatched: ${unmatched.length} items`);
  console.log(`Skipped:   ${skippedNoData} items (no price data)`);
  if (!dryRun) console.log(`Inserted:  ${totalInserted} rows`);
  console.log();

  if (unmatched.length > 0) {
    console.log("Unmatched (first 20):");
    for (const u of unmatched.slice(0, 20)) {
      console.log(
        `  ${u.code} "${u.roskinsName}" (${u.pricePointsInWindow} pts) — ${u.breakdown.reason}`,
      );
    }
    if (unmatched.length > 20)
      console.log(`  ...and ${unmatched.length - 20} more`);
  }

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(`\nReport → ${REPORT_PATH}`);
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
