import { ItemGroupType, PrismaClient } from "../../generated/client";

// Backfill script for item groups (related items).
//
// Phase A: Official MM2 sets (hardcoded from supremevalues.com/mm2/sets)
// Phase B: Pattern-based groups (chroma, color variants, yearly variants)
//
// Idempotent — safe to re-run. Uses upsert for groups and skipDuplicates for
// memberships.
//
//   pnpm tsx scripts/backfills/itemGroups.ts [--dry-run]

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Phase A — Official MM2 Sets
// ---------------------------------------------------------------------------
// Members specified by inGameName. Scraped from supremevalues.com/mm2/sets.
// Skipping bulk/dynamic tier sets (trading bundles, not semantic groups).

const OFFICIAL_SETS: { name: string; members: string[] }[] = [
  // ===== Chroma Tier =====
  // Chroma Ever Set — Evergreen/Evergun = TreeKnife2023/TreeGun2023 (not in DB as chroma)
  { name: "Chroma Alien Set", members: ["UFOKnifeChroma", "RaygunChroma"] },
  { name: "Chroma Bauble Set", members: ["BaubleChroma", "BaubleKnifeChroma"] },
  { name: "Chroma Sun Set", members: ["SunsetGunChroma", "SunsetKnifeChroma"] },
  {
    name: "Chroma Blizzard Set",
    members: ["BlizzardChroma", "SnowstormChroma"],
  },
  {
    name: "Chroma Snow Set",
    members: ["SnowcannonChroma", "SnowDaggerChroma"],
  },
  { name: "Chroma Sweet Set", members: ["SweetChroma", "TreatChroma"] },
  {
    name: "Chroma Bringer Set",
    members: ["ChromaDarkbringer", "ChromaLightbringer"],
  },
  { name: "Chroma Slasher Set", members: ["LaserChroma", "SlasherChroma"] },

  // ===== Small Tier =====
  { name: "Traveler's Set", members: ["TravelerAxe", "TravelerGun"] },
  { name: "Ever Set", members: ["TreeKnife2023", "TreeGun2023"] },
  { name: "Celestial Set", members: ["Celestial", "Constellation"] },
  { name: "Alien Set", members: ["UFOKnife", "Raygun"] },
  { name: "Vampire's Set", members: ["VampireAxe", "VampireGun"] },
  { name: "Dark Set", members: ["Darkshot", "Darksword"] },
  { name: "Sakura Set", members: ["Blossom", "Sakura_K"] },
  // Sunrise = SunsetGun (displayName), Sunset = SunsetKnife (displayName)
  { name: "Sun Set", members: ["SunsetGun", "SunsetKnife"] },
  // Bauble = gun, Ornament = BaubleKnife
  { name: "Bauble Set", members: ["Bauble", "BaubleKnife"] },
  { name: "Snow Set", members: ["Snowcannon", "SnowDagger"] },
  // Corrupt = Sorry (displayName)
  { name: "Corrupt Set", members: ["Sorry", "Luger"] },
  // Soul = WraithGun, Spirit = WraithKnife
  { name: "Soul Set", members: ["WraithGun", "WraithKnife"] },
  { name: "Rainbow Set", members: ["Rainbow_G", "Rainbow"] },
  { name: "Bloom Set", members: ["Bloom", "Flora"] },
  { name: "Bow Set", members: ["Harvester", "Icepiercer"] },
  { name: "Sweet Set", members: ["Sweet", "Treat"] },
  { name: "Flowerwood Set", members: ["FlowerwoodKnife", "FlowerwoodGun"] },
  { name: "Xeno Set", members: ["XenoKnife", "XenoGun"] },
  { name: "Full Ice Set", members: ["Icebreaker", "Iceblaster", "Icepiercer"] },
  { name: "Ocean Set", members: ["Ocean_G", "Waves_K"] },
  { name: "Blizzard Set", members: ["Blizzard", "Snowstorm"] },
  // Australis = AuroraKnife (2024), Borealis = AuroraGun (2024)
  { name: "Borealis Set", members: ["AuroraKnife", "AuroraGun"] },
  { name: "Bat Set", members: ["Bat", "Makeshift"] },
  { name: "Candy Set", members: ["Candy", "Sugar"] },
  { name: "Ice Set", members: ["Icebreaker", "Iceblaster"] },
  {
    name: "Full Elderwood Set",
    members: ["ElderwoodKnife", "ElderwoodGun", "ElderwoodScythe"],
  },
  {
    name: "Full Swirly Set",
    members: ["SwirlyAxe", "SwirlyGun", "SwirlyBlade"],
  },
  // Pearl = Pearl_K, Pearlshine = Pearl_G
  { name: "Pearl Set", members: ["Pearl_K", "Pearl_G"] },
  { name: "Elderwood Set", members: ["ElderwoodGun", "ElderwoodScythe"] },
  { name: "Spectre Set", members: ["Phantom", "Spectre2022"] },
  { name: "Swirly Set", members: ["SwirlyGun", "SwirlyAxe"] },
  { name: "Bringer Set", members: ["Darkbringer", "Lightbringer"] },
  { name: "Hallow Set", members: ["Hallowgun", "Hallowscythe"] },
  { name: "Iceflake Set", members: ["Icebeam", "Iceflake"] },
  { name: "Plasma Set", members: ["Plasmabeam", "Plasmablade"] },
  { name: "Slasher Set", members: ["Laser", "Slasher"] },
  // Old Glory = AmericaSword
  { name: "Old Glory Set", members: ["Amerilaser", "AmericaSword"] },
  { name: "Logchopper Set", members: ["Logchopper", "Minty"] },
  { name: "Ginger Set", members: ["Gingerblade", "GingerLuger"] },
  { name: "Virtual Set", members: ["Blaster", "Virtual"] },
  // Cookiecane = Gingermint_K, Gingermint = Gingermint_G
  { name: "Cookie Set", members: ["Gingermint_K", "Gingermint_G"] },
  { name: "Eternalcane Set", members: ["EternalCane", "Lugercane"] },

  // ===== Collectible Tier =====
  // Pumpkin 2018 pets
  {
    name: "Pumpkin Set (2018)",
    members: ["BlueP", "GreenP", "PurpleP", "RedP"],
  },
  { name: "Latte Set", members: ["Latte_G_2023", "Latte_K_2023"] },
  { name: "Bats Set", members: ["BatsG", "BatsK"] },
  { name: "Zombified Set", members: ["ZombifiedG", "ZombifiedK"] },
  {
    name: "Silent Night Set",
    members: ["SilentNight_G_2020", "SilentNight_K_2020"],
  },
  {
    name: "Gingerbread Set (2019)",
    members: ["Gingerbread_G_2019", "Gingerbread_K_2019"],
  },
  { name: "Traveler Set", members: ["Traveler_G_2023", "Traveler_K_2023"] },
  { name: "Spectral Set", members: ["Spectral_G_2021", "Spectral_K_2021"] },
  { name: "Vampire Set (Legendary)", members: ["VampireGun", "VampireAxe"] },
  {
    name: "Pumpkin Set (2019)",
    members: ["BluePumpkin19", "GreenPumpkin19", "RedPumpkin19"],
  },
  {
    name: "Pumpkin Set (2020)",
    members: ["BluePumpkin2020", "GreenPumpkin2020", "RedPumpkin2020"],
  },
  {
    name: "Aurora Set (Legendary)",
    members: ["Aurora_G_2021", "Aurora_K_2021"],
  },
  {
    name: "Pumpkin Set (2021)",
    members: ["GreenPumpkin2021", "RedPumpkin2021", "ShadowPumpkin2021"],
  },
  { name: "Aurora Set (Rare)", members: ["Aurora_G_2019", "Aurora_K_2019"] },
  // Overseer Eye = pet, Eyeball = Eye (knife)
  { name: "Eye Set", members: ["Overseer Eye", "Eye"] },
  { name: "Mummy Set", members: ["MummyG2018", "MummyK2018"] },
  { name: "Potion Set", members: ["PotionG2018", "PotionK2018"] },
  { name: "Zombie Set", members: ["ZombieG2018", "ZombieK2018"] },
  { name: "Frozen Set", members: ["Frozen_G_2019", "Frozen_K_2019"] },
  { name: "Toxic Set", members: ["ToxicG", "ToxicK"] },
  { name: "Cavern Set", members: ["Cavern_G_2019", "Cavern_K_2019"] },
  { name: "Vampire Set (Rare)", members: ["VampireG2018", "VampireK2018"] },
  { name: "Slime Set", members: ["SlimeG", "SlimeK"] },
  { name: "Ghost Set", members: ["GhostG2018", "GhostK2018"] },
  {
    name: "Candy Swirl Set",
    members: ["CandySwirl_G_2019", "CandySwirl_K_2019"],
  },
  { name: "Lights Set", members: ["Lights_G_2019", "Lights_K_2019"] },
  {
    name: "Icedriller Set",
    members: ["Icecracker_K_2020", "Icedriller_G_2020"],
  },
  {
    name: "Full Elite Set",
    members: ["Elite", "EliteBlue", "EliteGreen", "Elitey"],
  },
  { name: "Santa's Set", members: ["SantasMagic", "SantasSpirit"] },
  // Red Scratch doesn't exist in DB — only Scratch and ScratchBlue
  { name: "Scratch Set", members: ["Scratch", "ScratchBlue"] },
  { name: "Grave Set", members: ["GraveG", "GraveK"] },
  { name: "Marble Set", members: ["GreenMarble", "OrangeMarble"] },
  { name: "Snakebite Set", members: ["SnakebiteG", "SnakebiteK"] },
  { name: "Haunted Set", members: ["HauntedG", "HauntedK"] },

  // ===== Bulk Tier (semantic groups only) =====
  { name: "Pals Set", members: ["Alex", "Corl", "Denis", "SketchYT", "Sub"] },
  {
    name: "Sparkle Set",
    members: [
      "Sparkle1",
      "Sparkle2",
      "Sparkle3",
      "Sparkle4",
      "Sparkle5",
      "Sparkle6",
      "Sparkle7",
      "Sparkle8",
      "Sparkle9",
      "Sparkle10",
    ],
  },
  {
    name: "Eternal Set",
    members: ["Eternal", "Eternal2", "Eternal3", "Eternal4", "EternalCane"],
  },
  {
    name: "Skate Set",
    members: ["Euro", "Grind", "Indy", "Ollie", "Sidewinder", "Tailslide"],
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const COLORS = [
  "Blue",
  "Bronze",
  "Gold",
  "Silver",
  "Red",
  "Green",
  "Purple",
  "Orange",
];

/**
 * Build an index of all ItemDetails rows keyed by inGameName.
 */
async function loadItems() {
  const all = await prisma.itemDetails.findMany({
    select: {
      id: true,
      inGameName: true,
      displayName: true,
      type: true,
      chroma: true,
    },
  });
  const byName = new Map<string, (typeof all)[number]>();
  for (const item of all) {
    byName.set(item.inGameName, item);
  }
  return { all, byName };
}

// ---------------------------------------------------------------------------
// Phase B — Pattern-Based Groups
// ---------------------------------------------------------------------------

interface PendingGroup {
  name: string;
  type: ItemGroupType;
  memberIds: string[];
}

function detectChromaGroups(
  items: Awaited<ReturnType<typeof loadItems>>["all"],
  byName: Map<string, { id: string; inGameName: string }>,
): PendingGroup[] {
  const groups: PendingGroup[] = [];
  const seen = new Set<string>();

  for (const item of items) {
    const name = item.inGameName;
    let baseName: string | null = null;

    if (name.endsWith("Chroma")) {
      baseName = name.slice(0, -"Chroma".length);
    } else if (name.startsWith("Chroma")) {
      baseName = name.slice("Chroma".length);
    }

    if (!baseName) continue;

    const baseItem = byName.get(baseName);
    if (!baseItem) continue;

    const key = [baseItem.id, item.id].sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);

    groups.push({
      name: `${baseName} Chroma`,
      type: ItemGroupType.CHROMA,
      memberIds: [baseItem.id, item.id],
    });
  }

  return groups;
}

function detectColorVariantGroups(
  items: Awaited<ReturnType<typeof loadItems>>["all"],
  byName: Map<string, { id: string; inGameName: string }>,
): PendingGroup[] {
  // Group items by base name after stripping color suffix/prefix
  const families = new Map<string, Set<string>>();

  for (const item of items) {
    const name = item.inGameName;

    // Check suffix: e.g. ElderwoodGunBlue → base ElderwoodGun
    for (const color of COLORS) {
      if (name.endsWith(color) && name.length > color.length) {
        const base = name.slice(0, -color.length);
        const baseItem = byName.get(base);
        if (baseItem) {
          const family = families.get(base) ?? new Set<string>();
          family.add(item.id);
          family.add(baseItem.id);
          families.set(base, family);
        }
      }
    }

    // Check prefix: e.g. BronzeIcebreaker → base Icebreaker
    for (const color of COLORS) {
      if (name.startsWith(color) && name.length > color.length) {
        const base = name.slice(color.length);
        const baseItem = byName.get(base);
        if (baseItem) {
          const family = families.get(base) ?? new Set<string>();
          family.add(item.id);
          family.add(baseItem.id);
          families.set(base, family);
        }
      }
    }
  }

  const groups: PendingGroup[] = [];
  for (const [base, memberIds] of families) {
    if (memberIds.size >= 2) {
      groups.push({
        name: `${base} Color Variants`,
        type: ItemGroupType.COLOR_VARIANT,
        memberIds: [...memberIds],
      });
    }
  }

  return groups;
}

function detectYearlyVariantGroups(
  items: Awaited<ReturnType<typeof loadItems>>["all"],
): PendingGroup[] {
  // Match pattern: {Base}_G_{Year} or {Base}_K_{Year}
  const pattern = /^(.+)_([GK])_(\d{4})$/;
  const families = new Map<
    string,
    { ids: Set<string>; base: string; suffix: string }
  >();

  for (const item of items) {
    const match = item.inGameName.match(pattern);
    if (!match) continue;

    const [, base, suffix] = match;
    const key = `${base}_${suffix}`;

    const family = families.get(key) ?? {
      ids: new Set<string>(),
      base,
      suffix,
    };
    family.ids.add(item.id);
    families.set(key, family);
  }

  const groups: PendingGroup[] = [];
  const typeLabel = { G: "Gun", K: "Knife" } as const;

  for (const [, family] of families) {
    if (family.ids.size >= 2) {
      const label =
        typeLabel[family.suffix as keyof typeof typeLabel] ?? family.suffix;
      groups.push({
        name: `${family.base} ${label} Yearly`,
        type: ItemGroupType.YEARLY_VARIANT,
        memberIds: [...family.ids],
      });
    }
  }

  return groups;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function run(dryRun: boolean) {
  console.log(`Item Groups backfill${dryRun ? " (DRY RUN)" : ""}\n`);

  const { all, byName } = await loadItems();
  console.log(`Loaded ${all.length} items from DB\n`);

  let groupsCreated = 0;
  let membershipsCreated = 0;
  let unmatched = 0;

  // Phase A — Official Sets
  console.log("=== Phase A: Official Sets ===");
  for (const set of OFFICIAL_SETS) {
    const memberIds: string[] = [];
    const missing: string[] = [];

    for (const memberName of set.members) {
      const item = byName.get(memberName);
      if (item) {
        memberIds.push(item.id);
      } else {
        missing.push(memberName);
        unmatched++;
      }
    }

    if (missing.length > 0) {
      console.log(
        `  WARN: ${set.name} — unmatched members: ${missing.join(", ")}`,
      );
    }

    if (memberIds.length < 2) {
      console.log(`  SKIP: ${set.name} — fewer than 2 matched members`);
      continue;
    }

    if (!dryRun) {
      const group = await prisma.itemGroup.upsert({
        where: { name: set.name },
        update: {},
        create: {
          name: set.name,
          type: ItemGroupType.SET,
          isPublic: true,
        },
      });

      const result = await prisma.itemGroupMembership.createMany({
        data: memberIds.map((itemDetailsId) => ({
          groupId: group.id,
          itemDetailsId,
        })),
        skipDuplicates: true,
      });

      membershipsCreated += result.count;
    }

    groupsCreated++;
    console.log(
      `  ${set.name}: ${memberIds.length} members${missing.length ? ` (${missing.length} unmatched)` : ""}`,
    );
  }

  // Phase B — Pattern-Based Groups
  console.log("\n=== Phase B: Pattern-Based Groups ===");

  const patternGroups = [
    ...detectChromaGroups(all, byName),
    ...detectColorVariantGroups(all, byName),
    ...detectYearlyVariantGroups(all),
  ];

  console.log(`Detected ${patternGroups.length} pattern-based groups`);

  for (const pg of patternGroups) {
    if (pg.memberIds.length < 2) continue;

    if (!dryRun) {
      const group = await prisma.itemGroup.upsert({
        where: { name: pg.name },
        update: {},
        create: {
          name: pg.name,
          type: pg.type,
          isPublic: true,
        },
      });

      const result = await prisma.itemGroupMembership.createMany({
        data: pg.memberIds.map((itemDetailsId) => ({
          groupId: group.id,
          itemDetailsId,
        })),
        skipDuplicates: true,
      });

      membershipsCreated += result.count;
    }

    groupsCreated++;
  }

  // Summary
  console.log("\n--- Results ---");
  console.log(`Groups created/verified: ${groupsCreated}`);
  if (!dryRun) console.log(`Memberships inserted: ${membershipsCreated}`);
  console.log(`Unmatched set members: ${unmatched}`);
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
