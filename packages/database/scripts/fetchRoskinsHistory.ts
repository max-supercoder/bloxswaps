import * as fs from "node:fs";
import path from "node:path";

// One-time backfill fetch: pull full price history for every mm2 item from
// roskins.gg and dump raw JSON to disk. Normalization + DB insert is a
// separate follow-up script so matching can be iterated without re-scraping.

const BASE = "https://roskins.gg/api";
const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const DATA_DIR = path.join(process.cwd(), "scripts", "data", "roskins");
const FETCH_DIR = path.join(DATA_DIR, "fetch");
const RAW_DIR = path.join(FETCH_DIR, "raw");
const ITEMS_PATH = path.join(FETCH_DIR, "items.json");
const STATE_PATH = path.join(FETCH_DIR, "fetch-state.json");
const SUMMARY_PATH = path.join(FETCH_DIR, "summary.json");

interface Args {
  limit?: number;
  code?: string;
  force: boolean;
}

interface ItemsResponse {
  items: RoskinsItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface RoskinsItem {
  id: string;
  code: string;
  name: string;
  type: string;
  rarity: string;
  [k: string]: unknown;
}

interface HistoryResponse {
  item: { id: string; code: string; name: string };
  history: { baseValue: number; demand: number | null; createdAt: string }[];
}

interface State {
  completed: string[];
  failed: { code: string; error: string }[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseArgs(argv: string[]): Args {
  const args: Args = { force: false };
  for (const a of argv) {
    if (a === "--force") args.force = true;
    else if (a.startsWith("--limit=")) args.limit = Number(a.slice(8));
    else if (a.startsWith("--code=")) args.code = a.slice(7);
  }
  return args;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = (min: number, max: number) => min + Math.random() * (max - min);

async function fetchJson<T>(url: string, attempt = 1): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
  });

  if (res.ok) return (await res.json()) as T;

  // 403 and persistent 429s should stop the run — preserve checkpoint.
  if (res.status === 403) {
    throw new Error(`403 Forbidden — likely blocked. URL: ${url}`);
  }

  const retriable = res.status === 429 || res.status >= 500;
  if (retriable && attempt <= 3) {
    const backoff = 2000 * 2 ** (attempt - 1) + Math.random() * 500;
    console.warn(
      `  ${res.status} on ${url} — retry ${attempt}/3 in ${Math.round(backoff)}ms`,
    );
    await sleep(backoff);
    return fetchJson<T>(url, attempt + 1);
  }

  throw new Error(`${res.status} ${res.statusText} on ${url}`);
}

function readJsonIfExists<T>(p: string): T | null {
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, "utf8")) as T;
}

function writeJson(p: string, data: unknown) {
  fs.writeFileSync(p, JSON.stringify(data, null, 2));
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function run(args: Args) {
  fs.mkdirSync(RAW_DIR, { recursive: true });

  // 1. Items list
  let itemsResp = readJsonIfExists<ItemsResponse>(ITEMS_PATH);
  if (!itemsResp || args.force) {
    console.log("Fetching items list...");
    itemsResp = await fetchJson<ItemsResponse>(
      `${BASE}/items?limit=99999&sortBy=value_desc&gameId=mm2`,
    );
    writeJson(ITEMS_PATH, itemsResp);
  }
  console.log(`Items list: ${itemsResp.items.length} items.\n`);

  // 2. State
  const state: State = (!args.force && readJsonIfExists<State>(STATE_PATH)) || {
    completed: [],
    failed: [],
  };
  const completed = new Set(state.completed);

  // 3. Target set
  let targets = itemsResp.items;
  if (args.code) targets = targets.filter((i) => i.code === args.code);
  if (args.limit) targets = targets.slice(0, args.limit);

  // 4. Fetch loop
  let earliest: string | null = null;
  let latest: string | null = null;
  let totalPoints = 0;

  for (let i = 0; i < targets.length; i++) {
    const item = targets[i];
    const rawPath = path.join(RAW_DIR, `${item.code}.json`);

    if (!args.force && completed.has(item.code) && fs.existsSync(rawPath)) {
      continue;
    }

    const progress = `[${i + 1}/${targets.length}]`;
    try {
      const history = await fetchJson<HistoryResponse>(
        `${BASE}/items/${encodeURIComponent(item.code)}/price-history?range=all&gameId=mm2`,
      );
      writeJson(rawPath, history);

      totalPoints += history.history.length;
      for (const h of history.history) {
        if (!earliest || h.createdAt < earliest) earliest = h.createdAt;
        if (!latest || h.createdAt > latest) latest = h.createdAt;
      }

      completed.add(item.code);
      state.completed = [...completed];
      state.failed = state.failed.filter((f) => f.code !== item.code);
      writeJson(STATE_PATH, state);

      console.log(
        `${progress} ${item.code} — ${history.history.length} points`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      state.failed = state.failed.filter((f) => f.code !== item.code);
      state.failed.push({ code: item.code, error: msg });
      writeJson(STATE_PATH, state);
      console.error(`${progress} ${item.code} FAILED — ${msg}`);

      if (msg.startsWith("403")) {
        console.error("\nAborting run to preserve checkpoint. Resume later.");
        break;
      }
    }

    await sleep(jitter(500, 1500));
  }

  // 5. Summary
  const summary = {
    totalItems: itemsResp.items.length,
    attempted: targets.length,
    completed: completed.size,
    failed: state.failed.length,
    totalPricePoints: totalPoints,
    earliestDate: earliest,
    latestDate: latest,
    failedCodes: state.failed,
  };
  writeJson(SUMMARY_PATH, summary);

  console.log("\n--- Summary ---");
  console.log(`Completed: ${summary.completed}/${summary.totalItems}`);
  console.log(`Failed:    ${summary.failed}`);
  console.log(`Points:    ${summary.totalPricePoints}`);
  console.log(`Range:     ${earliest} → ${latest}`);
}

run(parseArgs(process.argv.slice(2))).catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
