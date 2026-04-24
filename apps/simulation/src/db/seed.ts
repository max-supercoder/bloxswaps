import path from "node:path";
import type { PrismaClient } from "@bloxswaps/database";
import Decimal from "decimal.js";
import type { SimConfig } from "../config";

type SnapshotItem = {
  id: string;
  displayName: string;
  type: string;
  rarity: string;
  currentPrices?: { marketPrice?: string | number };
};
let snapshotCache: SnapshotItem[] | null = null;
function loadItemSnapshot(): SnapshotItem[] {
  if (snapshotCache) return snapshotCache;
  try {
    const raw = require(path.join(__dirname, "items-snapshot.json"));
    snapshotCache = Array.isArray(raw?.data) ? raw.data : [];
  } catch {
    snapshotCache = [];
  }
  return snapshotCache ?? [];
}

const ITEM_CATALOG = [
  // Godly weapons
  { name: "Seer", type: "Weapons", rarity: "GODLY", market: 50 },
  { name: "Laser", type: "Weapons", rarity: "GODLY", market: 80 },
  { name: "Heat", type: "Weapons", rarity: "GODLY", market: 120 },
  { name: "Luger", type: "Weapons", rarity: "GODLY", market: 100 },
  { name: "Shark", type: "Weapons", rarity: "GODLY", market: 90 },
  { name: "Tides", type: "Weapons", rarity: "GODLY", market: 110 },
  { name: "Lightbringer", type: "Weapons", rarity: "GODLY", market: 200 },
  { name: "Darkbringer", type: "Weapons", rarity: "GODLY", market: 200 },
  { name: "Elderwood Scythe", type: "Weapons", rarity: "GODLY", market: 150 },
  { name: "Hallows Edge", type: "Weapons", rarity: "GODLY", market: 130 },
  { name: "Batwing", type: "Weapons", rarity: "GODLY", market: 170 },
  { name: "Eternal", type: "Weapons", rarity: "GODLY", market: 250 },
  { name: "Eternal II", type: "Weapons", rarity: "GODLY", market: 300 },
  { name: "Eternal III", type: "Weapons", rarity: "GODLY", market: 350 },
  { name: "Eternal IV", type: "Weapons", rarity: "GODLY", market: 400 },
  { name: "Icebreaker", type: "Weapons", rarity: "GODLY", market: 140 },
  { name: "Snowflake", type: "Weapons", rarity: "GODLY", market: 60 },
  { name: "JD", type: "Weapons", rarity: "GODLY", market: 250 },
  { name: "Candy", type: "Weapons", rarity: "GODLY", market: 75 },
  { name: "Sugar", type: "Weapons", rarity: "GODLY", market: 70 },
  // Legendary weapons
  { name: "Deathshard", type: "Weapons", rarity: "LEGENDARY", market: 30 },
  { name: "Fang", type: "Weapons", rarity: "LEGENDARY", market: 35 },
  { name: "Gemstone", type: "Weapons", rarity: "LEGENDARY", market: 25 },
  { name: "Green Luger", type: "Weapons", rarity: "LEGENDARY", market: 40 },
  { name: "Red Luger", type: "Weapons", rarity: "LEGENDARY", market: 45 },
  { name: "Old Glory", type: "Weapons", rarity: "LEGENDARY", market: 50 },
  { name: "Amerilaser", type: "Weapons", rarity: "LEGENDARY", market: 55 },
  {
    name: "Elderwood Revolver",
    type: "Weapons",
    rarity: "LEGENDARY",
    market: 20,
  },
  { name: "Nightblade", type: "Weapons", rarity: "LEGENDARY", market: 28 },
  { name: "Hallow Gun", type: "Weapons", rarity: "LEGENDARY", market: 32 },
  // Rare weapons
  { name: "Saw", type: "Weapons", rarity: "RARE", market: 10 },
  { name: "Spider", type: "Weapons", rarity: "RARE", market: 8 },
  { name: "Ghost", type: "Weapons", rarity: "RARE", market: 12 },
  { name: "Snowstorm", type: "Weapons", rarity: "RARE", market: 15 },
  { name: "Ice Dragon", type: "Weapons", rarity: "RARE", market: 18 },
  // Godly pets
  { name: "Elf", type: "Pets", rarity: "GODLY", market: 100 },
  { name: "Snowman", type: "Pets", rarity: "GODLY", market: 90 },
  { name: "Ghost (Pet)", type: "Pets", rarity: "GODLY", market: 85 },
  { name: "Bat", type: "Pets", rarity: "GODLY", market: 95 },
  { name: "Pumpkin", type: "Pets", rarity: "GODLY", market: 80 },
  // Common/Uncommon filler
  { name: "Knife", type: "Weapons", rarity: "COMMON", market: 1 },
  { name: "Classic Knife", type: "Weapons", rarity: "COMMON", market: 2 },
  { name: "Prism Knife", type: "Weapons", rarity: "UNCOMMON", market: 3 },
  { name: "Splitter", type: "Weapons", rarity: "UNCOMMON", market: 4 },
  { name: "Rune", type: "Weapons", rarity: "UNCOMMON", market: 5 },
  { name: "Sheriff", type: "Weapons", rarity: "RARE", market: 7 },
  { name: "Pirate", type: "Weapons", rarity: "RARE", market: 9 },
  { name: "Reptile", type: "Weapons", rarity: "RARE", market: 11 },
  { name: "Sparkle", type: "Weapons", rarity: "RARE", market: 6 },
  { name: "Chill", type: "Weapons", rarity: "LEGENDARY", market: 22 },
] as const;

export interface SeededData {
  botIds: string[];
  userIds: string[];
  items: Array<{
    id: string;
    inGameName: string;
    type: string;
    marketPrice: number;
  }>;
}

export async function seedData(
  prisma: PrismaClient,
  config: SimConfig,
): Promise<SeededData> {
  console.log("[SEED] Seeding simulation data...");

  // 1. Create bots
  const botIds: string[] = [];
  for (let i = 1; i <= config.botCount; i++) {
    const bot = await prisma.bot.create({
      data: {
        id: `sim-bot-${i}`,
        name: `SimBot${i}`,
        enabled: true,
        ip: "127.0.0.1",
      },
    });
    botIds.push(bot.id);
  }
  console.log(`[SEED] Created ${botIds.length} bots`);

  // 2. Create items with prices. When config.itemCount exceeds the curated
  // catalog, pull filler items from the prod API snapshot (items-snapshot.json)
  // so scale benchmarks run at realistic catalog sizes (prod is ~400-800
  // items per bot).
  const itemCount = config.itemCount;
  const snapshot = loadItemSnapshot();
  const items: SeededData["items"] = [];
  const usedKeys = new Set<string>();

  for (let i = 0; i < itemCount; i++) {
    let cat: { name: string; type: string; rarity: string; market: number };
    if (i < ITEM_CATALOG.length) {
      cat = { ...ITEM_CATALOG[i] };
    } else {
      const snap = snapshot[i - ITEM_CATALOG.length];
      if (!snap) break; // ran out of items in snapshot
      const market = Number(snap.currentPrices?.marketPrice ?? 10) || 10;
      cat = {
        name: snap.displayName,
        type: snap.type,
        rarity: snap.rarity,
        market,
      };
    }
    const key = `${cat.name}:${cat.type}`;
    if (usedKeys.has(key)) continue; // dedupe against (inGameName, type) unique
    usedKeys.add(key);
    const item = await prisma.itemDetails.create({
      data: {
        inGameName: cat.name,
        displayName: cat.name,
        rarity: cat.rarity as any,
        assetId: `${100000 + i}`,
        type: cat.type,
        image: `https://placeholder.com/${cat.name.toLowerCase().replace(/ /g, "-")}.png`,
        stockLimit: 100,
        totalQuantity: 0,
        availableQuantity: 0,
      },
    });

    const marketPrice = new Decimal(cat.market);
    const buyPrice = Decimal.max(marketPrice.times(0.85).toDP(2), 1);
    const sellPrice = Decimal.max(marketPrice.times(1.15).toDP(2), 2);

    await prisma.price.create({
      data: {
        itemDetailsId: item.id,
        marketPrice: marketPrice.toNumber(),
        buyPrice: buyPrice.toNumber(),
        sellPrice: sellPrice.toNumber(),
      },
    });

    items.push({
      id: item.id,
      inGameName: cat.name,
      type: cat.type,
      marketPrice: cat.market,
    });
  }
  console.log(`[SEED] Created ${items.length} items with prices`);

  // 3. Distribute items across bots. If catalog is small (<=50) bots get
  // 5-15 items each (original behaviour for small-scale scenarios). For
  // larger catalogs bots get most of the catalog — matches prod where a
  // bot holds ~400-800 distinct items.
  let totalBotInventory = 0;
  const smallCatalog = items.length <= 50;
  for (const botId of botIds) {
    const itemsForBot = smallCatalog
      ? Math.min(5 + Math.floor(Math.random() * 11), items.length)
      : Math.min(
          Math.floor(items.length * 0.7) +
            Math.floor(Math.random() * Math.floor(items.length * 0.2)),
          items.length,
        );
    const shuffled = [...items].sort(() => Math.random() - 0.5);

    for (let i = 0; i < itemsForBot; i++) {
      const quantity = 2 + Math.floor(Math.random() * 7);
      await prisma.botInventory.create({
        data: {
          botId,
          itemDetailsId: shuffled[i].id,
          quantity,
        },
      });
      totalBotInventory += quantity;
    }
  }

  // Update totalQuantity and availableQuantity on ItemDetails
  for (const item of items) {
    const agg = await prisma.botInventory.aggregate({
      where: { itemDetailsId: item.id },
      _sum: { quantity: true },
    });
    const total = agg._sum.quantity ?? 0;
    await prisma.itemDetails.update({
      where: { id: item.id },
      data: { totalQuantity: total, availableQuantity: total },
    });
  }
  console.log(`[SEED] Distributed ${totalBotInventory} items across bots`);

  // 4. Create users
  const userIds: string[] = [];
  for (let i = 1; i <= config.userCount; i++) {
    const user = await prisma.user.create({
      data: {
        robloxUserId: `${1000000 + i}`,
        robloxUsername: `SimUser${i}`,
        robloxDisplayName: `SimUser${i}`,
        siteBalance: 500 + Math.floor(Math.random() * 9500),
      },
    });
    userIds.push(user.id);
  }
  console.log(`[SEED] Created ${userIds.length} users`);

  console.log("[SEED] Seeding complete");
  return { botIds, userIds, items };
}
