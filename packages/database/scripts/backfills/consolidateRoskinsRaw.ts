import * as fs from "node:fs";
import path from "node:path";

// Consolidates the per-item raw JSON from fetchRoskinsHistory.ts into a single
// committable artifact. The per-item files stay around locally for resume; the
// consolidated file is what lives in git and what the follow-up insert script
// reads.

const DATA_DIR = path.join(process.cwd(), "scripts", "data", "roskins");
const FETCH_DIR = path.join(DATA_DIR, "fetch");
const RAW_DIR = path.join(FETCH_DIR, "raw");
const ITEMS_PATH = path.join(FETCH_DIR, "items.json");
const OUT_PATH = path.join(DATA_DIR, "roskins-history.json");

interface ItemMeta {
  code: string;
  [k: string]: unknown;
}

const itemsResp = JSON.parse(fs.readFileSync(ITEMS_PATH, "utf8")) as {
  items: ItemMeta[];
};
const metaByCode = new Map(itemsResp.items.map((i) => [i.code, i]));

const files = fs.readdirSync(RAW_DIR).filter((f) => f.endsWith(".json"));
files.sort();

const consolidated: Record<string, { item: ItemMeta; history: unknown[] }> = {};
for (const file of files) {
  const code = file.replace(/\.json$/, "");
  const meta = metaByCode.get(code);
  if (!meta) {
    console.warn(`  skipping ${code}: no metadata in items.json`);
    continue;
  }
  const raw = JSON.parse(fs.readFileSync(path.join(RAW_DIR, file), "utf8")) as {
    history: unknown[];
  };
  consolidated[code] = { item: meta, history: raw.history };
}

fs.writeFileSync(OUT_PATH, JSON.stringify(consolidated, null, 2));
console.log(`Wrote ${Object.keys(consolidated).length} items → ${OUT_PATH}`);
