// Run a matrix of live trades end to end and check what actually moved.
//
// Each row stages a leg, drives the user side through the emulator harness, then
// compares the bot's Redis inventory and the user's rows before and after
// against exactly what the leg said. A trade that "completes" is not evidence:
// the whole point of this branch is that the wrong item can move under a right
// looking status, so the deltas are the verdict.
import { execFileSync } from "node:child_process";
import { appendFileSync, writeFileSync } from "node:fs";
import { createClient } from "redis";
import { PrismaClient } from "./generated/client/index.js";

const BOT = "11547314364";
const USERNAME = "opbloxbm";
const HOST = "Administrator@204.12.251.155";
const LOG = process.env.MATRIX_LOG ?? "trade-matrix.log";

// kind: withdraw = bot hands over, deposit = user hands over. What the user-side
// harness types and taps is worked out per run from live inventory, never
// written down here: every trade moves stock, so a badge written into this table
// is stale by the time the row runs.
// Every row is normalised to the two sides. A withdrawal is gives-only, a
// deposit is takes-only, an exchange is both - and the exchange is the only
// shape where the bot has to fill its own slots AND identify the user's in the
// same window, so it exercises both artwork paths at once.
const TRADES = [
  // FIRST, and it has to be a withdrawal. The harness points at a card by the
  // quantity badge printed on it, so when the user holds the same NUMBER of two
  // items that print the same name, no badge can say which is which and every
  // row touching that name skips. Measured: all three of the user's "Stickers"
  // sat at 2, which skipped the deposits, which starved the withdrawal that
  // would have broken the tie. A withdrawal needs no badge - the bot picks from
  // its own grid by the picture - so one of these makes the counts differ and
  // unblocks the rest. The deposit below takes it straight back.
  {
    kind: "withdraw",
    items: ["Stickers_G_2024:1"],
    note: "breaks the badge tie inside the Stickers group",
  },
  // Deposits first, because they are what puts stock ON the bot. Run in the
  // other order the withdrawals drain it and every later row is skipped for
  // want of an item rather than tested.
  { kind: "deposit", items: ["Stickers_G_2024:1"], note: "20-item name group" },
  {
    kind: "deposit",
    items: ["Summer_Stickers_G_2023:1"],
    note: "20-item name group, the other variant",
  },
  {
    kind: "deposit",
    items: ["Stickers_G_2025:1"],
    note: "20-item name group, a third variant",
  },
  // Two items in ONE deposit that print the same name on the same grey plate -
  // a Knife and a Gun - so the bot has to tell them apart in the window rather
  // than one at a time. Same two items as the separate rows this replaces.
  {
    kind: "deposit",
    items: ["Sandy:1", "Sandy_G_2024:1"],
    note: "two of one name at once, Knife and Gun",
  },

  {
    kind: "deposit",
    items: ["Peppermint_K_2025:1"],
    note: "name group of two",
  },
  { kind: "deposit", items: ["Starfish_K_2024:1"], note: "name group of two" },
  { kind: "deposit", items: ["Clownfish_G_2024:1"], note: "name group of two" },
  { kind: "deposit", items: ["Floral_G_2024:1"], note: "name group of two" },
  { kind: "deposit", items: ["Stockings_G_2024:1"], note: "name group of two" },
  { kind: "deposit", items: ["Gifts_K_2024:1"], note: "name group of three" },
  { kind: "deposit", items: ["Reindeer:1"], note: "pet, name group of three" },
  // Not BluePumpkin2020: the user holds one Blue and one Red Pumpkin, both
  // printing "Pumpkin" with no badge, so the rig cannot say which to hand over.
  // Reindeer above already covers a pet inside a name group.
  { kind: "deposit", items: ["Skull2021:1"], note: "pet, control" },
  // The bot holds exactly one of each of these, so the withdrawal phase empties
  // them and the next run skips those rows for want of stock. Deposited back
  // here first, which closes the loop in the other direction too.
  {
    kind: "deposit",
    items: ["Dogey:1"],
    note: "pet, returns the bot's only one",
  },
  { kind: "deposit", items: ["Bones2019:1"], note: "name group of two" },
  {
    kind: "deposit",
    items: ["Nova:1", "Carrots_K_2025:1"],
    note: "two items at once",
  },
  // Returned in exactly the quantities the withdrawals and exchanges below take
  // (Icepiercer 3+1, Rainbow_K 2+1, Bloom 1+1), so the bot's stock is the same
  // at the end of a run as at the start and the matrix can be run again.
  // One row, three items, all of them stacks: multi-item AND multi-quantity on
  // the deposit side, which nothing else covered. Same quantities as the three
  // separate rows it replaces, so the loop stays neutral.
  {
    kind: "deposit",
    items: ["Icepiercer:1", "Rainbow_K:3", "Bloom:2"],
    note: "three items at once, two of them stacks",
  },
  // Split out rather than folded into the row above so ONE item in quantity is
  // covered on its own too. Four Icepiercer still go in either way, which is
  // what the withdrawals and exchanges below take back out.
  {
    kind: "deposit",
    items: ["Icepiercer:3"],
    note: "one item, three of it",
  },
  { kind: "deposit", items: ["Luger:1"], note: "control, no lookalikes" },

  // Withdrawals last, on the stock the deposits just delivered.
  {
    kind: "withdraw",
    items: ["Sandy:1", "Sandy_G_2024:1"],
    note: "same name, Knife and Gun together",
  },
  {
    kind: "withdraw",
    // The trade this whole branch started from: three items that all print
    // "Stickers" on a grey COMMON plate, with no chroma chip and no type drawn
    // anywhere. Nothing written on the cards separates them.
    items: [
      "Stickers_G_2024:1",
      "Summer_Stickers_G_2023:1",
      "Stickers_G_2025:1",
    ],
    note: "20-item group, THREE variants in one window",
  },
  {
    kind: "withdraw",
    items: ["Dogey:1"],
    note: "pet, the tab the agent never switched to",
  },
  {
    kind: "withdraw",
    items: ["Reindeer:1"],
    note: "pet from a name group of three",
  },
  { kind: "withdraw", items: ["Luger:1"], note: "control, no lookalikes" },
  {
    kind: "withdraw",
    items: ["Icepiercer:3"],
    note: "control, quantity three",
  },
  {
    kind: "withdraw",
    items: ["Rainbow_K:2", "Bloom:1"],
    note: "control, two items",
  },
  { kind: "withdraw", items: ["Bones2019:1"], note: "name group of two" },
  {
    kind: "withdraw",
    items: ["Nova:1", "Carrots_K_2025:1"],
    note: "control, mixed",
  },
  {
    kind: "withdraw",
    items: ["Peppermint_K_2025:1", "Starfish_K_2024:1"],
    note: "two name groups at once",
  },
  // These close the loop. Every item deposited above is withdrawn again here,
  // so the matrix is inventory-neutral and can be re-run: without them the user
  // drains one item per run and later runs skip for want of stock rather than
  // testing anything.
  {
    kind: "withdraw",
    items: ["Clownfish_G_2024:1", "Floral_G_2024:1"],
    note: "two name groups at once",
  },
  {
    kind: "withdraw",
    items: ["Stockings_G_2024:1", "Gifts_K_2024:1"],
    note: "name groups of two and three",
  },
  { kind: "withdraw", items: ["Skull2021:1"], note: "pet, control" },
  // Exchanges last. They are the only rows needing the user to hand over a
  // SPECIFIC one of several cards that read alike, and the harness picks that
  // card by its quantity badge - so they have to run after the withdrawals,
  // which are what leave the user holding different numbers of each. Run
  // before them, all three of the user's "Stickers" sat at 2 and the row was
  // skipped as untargetable.
  {
    kind: "exchange",
    gives: ["Icepiercer:1"],
    takes: ["Stickers_G_2024:1"],
    note: "name-group item in",
  },
  {
    kind: "exchange",
    gives: ["Rainbow_K:1"],
    takes: ["Sandy_G_2024:1"],
    note: "name-group item in",
  },
  {
    kind: "exchange",
    gives: ["Bloom:1"],
    takes: ["Reindeer:1"],
    note: "pet in",
  },
  // Exchanges in PAIRS, each giving back exactly what the one before took, so
  // the three shapes below cost the loop nothing. Without them the exchange
  // side was 1x1 only: a single item, a single copy, which is the easiest case
  // there is and the only one that had ever run.
  {
    kind: "exchange",
    gives: ["Icepiercer:2"],
    takes: ["Clownfish_G_2024:2"],
    note: "a stack each way",
  },
  {
    kind: "exchange",
    gives: ["Clownfish_G_2024:2"],
    takes: ["Icepiercer:2"],
    note: "a stack each way, returned",
  },
  {
    kind: "exchange",
    gives: ["Rainbow_K:1", "Bloom:1"],
    takes: ["Floral_G_2024:1", "Starfish_K_2024:1"],
    note: "two items each way",
  },
  {
    kind: "exchange",
    gives: ["Floral_G_2024:1", "Starfish_K_2024:1"],
    takes: ["Rainbow_K:1", "Bloom:1"],
    note: "two items each way, returned",
  },
  {
    kind: "exchange",
    gives: ["Icepiercer:2", "Bloom:1"],
    takes: ["Clownfish_G_2024:2", "Floral_G_2024:1"],
    note: "two items each way, one of them a stack",
  },
  {
    kind: "exchange",
    gives: ["Clownfish_G_2024:2", "Floral_G_2024:1"],
    takes: ["Icepiercer:2", "Bloom:1"],
    note: "two items each way, one of them a stack, returned",
  },
  // Same name on BOTH sides of an exchange, which nothing else does: the bot
  // has to pick two look-alike cards out of its own grid and identify two more
  // in the user's offer, in the same window, at the same time.
  {
    kind: "exchange",
    gives: ["Sandy:1", "Sandy_G_2024:1"],
    takes: ["Clownfish_G_2024:2"],
    note: "two of one name out",
  },
  {
    kind: "exchange",
    gives: ["Clownfish_G_2024:2"],
    takes: ["Sandy:1", "Sandy_G_2024:1"],
    note: "two of one name in",
  },
];

// A row's two sides, whatever shape it is written in.
const sidesOf = (trade) => ({
  gives: trade.gives ?? (trade.kind === "withdraw" ? trade.items : []),
  takes: trade.takes ?? (trade.kind === "deposit" ? trade.items : []),
});
const describe = (trade) => {
  const { gives, takes } = sidesOf(trade);
  return [
    gives.length ? `gives ${gives.join(" ")}` : "",
    takes.length ? `takes ${takes.join(" ")}` : "",
  ]
    .filter(Boolean)
    .join(" / ");
};

const p = new PrismaClient();
const r = createClient({ url: "redis://localhost:6379" });
await r.connect();
const user = await p.user.findFirstOrThrow({
  where: { robloxUsername: USERNAME },
});

const say = (line) => {
  console.log(line);
  appendFileSync(LOG, `${line}\n`);
};

function ssh(command) {
  return execFileSync("ssh", ["-o", "BatchMode=yes", HOST, command], {
    encoding: "utf8",
    timeout: 180000,
  });
}

// Remote commands reach the host through cmd.exe before PowerShell sees them,
// and it eats pipes and quotes, so anything non-trivial lives in a .ps1 on the
// host and the harness arguments travel as a file rather than as a quoted line.
function runRemote(script) {
  return ssh(
    `powershell -NoProfile -ExecutionPolicy Bypass -File D:/mm2-agent/${script}`,
  );
}

// Close anything the user's screen is still showing, BEFORE the leg exists. A
// window opened for the current trade looks exactly like one left over from the
// last, so a harness that declines on startup races the bot and kills the trade
// it was about to measure - measured, three deposits died that way.
function resetUserScreen() {
  writeFileSync("harness_args.txt", "-u u_reset.py");
  execFileSync(
    "scp",
    [
      "-o",
      "BatchMode=yes",
      "-q",
      "harness_args.txt",
      `${HOST}:D:/mm2-agent/harness_args.txt`,
    ],
    { timeout: 120000 },
  );
  runRemote("runharness.ps1");
}

function startHarness(args) {
  writeFileSync("harness_args.txt", ["-u", "u_trade.py", ...args].join(" "));
  execFileSync(
    "scp",
    [
      "-o",
      "BatchMode=yes",
      "-q",
      "harness_args.txt",
      `${HOST}:D:/mm2-agent/harness_args.txt`,
    ],
    { timeout: 120000 },
  );
  runRemote("runharness.ps1");
}

function harnessLog() {
  try {
    return runRemote("gettradelog.ps1");
  } catch {
    return "";
  }
}

async function snapshot() {
  const botHash = await r.hGetAll(`bot:${BOT}:inventory`);
  const bot = {};
  for (const [id, qty] of Object.entries(botHash)) bot[id] = Number(qty);
  const rows = await p.userInventory.findMany({
    where: { userId: user.id },
    select: { itemDetailsId: true, quantity: true },
  });
  const owner = {};
  for (const row of rows) owner[row.itemDetailsId] = row.quantity;
  return { bot, user: owner };
}

function delta(before, after) {
  const out = {};
  for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const change = (after[id] ?? 0) - (before[id] ?? 0);
    if (change !== 0) out[id] = change;
  }
  return out;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The harness picks a card by the quantity badge printed on it, so the badge has
// to be read from the user's inventory AS IT IS NOW. Hardcoding it was measured
// breaking the run: a withdrawal earlier in the matrix handed the user another
// Sandy, the badge went from 15 to 16, and the harness reported "NO CARD matched
// Sandy badge=15" for a card sitting right in front of it.
async function harnessArgsFor(items) {
  const args = [];
  const used = [];
  for (const entry of items) {
    const [name, qty] = entry.split(":");
    const wanted = Number(qty ?? 1);
    const asked = await p.itemDetails.findFirstOrThrow({
      where: { inGameName: name },
    });

    // Everything the user owns whose card prints the same name. The badge is
    // the only thing separating them for the harness, so a member sharing its
    // count with another cannot be asked for by name and number alone.
    const group = await p.userInventory.findMany({
      where: {
        userId: user.id,
        itemDetails: { displayName: asked.displayName },
      },
      select: { quantity: true, itemDetails: true },
    });
    const unambiguous = (row) =>
      row.quantity >= wanted &&
      !group.some(
        (other) =>
          other.itemDetails.id !== row.itemDetails.id &&
          other.quantity === row.quantity,
      );

    // The row is a test of the GROUP, not of one member of it, so rather than
    // skipping when the asked-for member is untargetable, take any sibling that
    // is. Which of twenty "Stickers" gets deposited does not change what the
    // bot has to prove; being unable to run the row at all does.
    const pick =
      group.find(
        (row) => row.itemDetails.id === asked.id && unambiguous(row),
      ) ?? group.find(unambiguous);
    if (!pick) {
      // Two different reasons, and saying the wrong one sends the next hour
      // looking in the wrong place: not enough of it, or enough of it but no
      // way for the harness to point at the right card.
      const enough = group.filter((row) => row.quantity >= wanted);
      const held = group.find((row) => row.itemDetails.id === asked.id);
      return {
        error: enough.length
          ? `no "${asked.displayName}" the user owns has an unambiguous badge` +
            ` (counts: ${group.map((row) => `${row.itemDetails.inGameName}x${row.quantity}`).join(", ")})`
          : `user holds ${held?.quantity ?? 0} ${name}, needs ${wanted}`,
      };
    }

    const details = pick.itemDetails;
    if (details.id !== asked.id)
      say(
        `   using ${details.inGameName} instead of ${name} (badge is unique)`,
      );

    // Pets are on their own tab, and searching for one from the weapons tab
    // finds nothing: the harness reported "NO CARD matched Reindeer" for a card
    // that was there, one tab over.
    const tab = details.type?.toLowerCase() === "pet" ? "pets" : "weapons";
    args.push(
      `${details.displayName}:${pick.quantity === 1 ? "" : pick.quantity}:${wanted}:${tab}`,
    );
    used.push(`${details.inGameName}:${wanted}`);
  }
  return { args, used };
}

// The bot cannot hand over what it does not hold, and asking anyway tests the
// refusal path rather than the thing under test. Its own stock moves during the
// run too - withdrawals earlier in this matrix drained Stickers_G_2024 to zero
// and row 10 then failed as BOT_MISSING_ITEMS, correctly but uninterestingly.
async function botCanGive(items) {
  const hash = await r.hGetAll(`bot:${BOT}:inventory`);
  for (const entry of items) {
    const [name, qty] = entry.split(":");
    const details = await p.itemDetails.findFirstOrThrow({
      where: { inGameName: name },
    });
    const held = Number(hash[details.id] ?? 0);
    if (held < Number(qty ?? 1))
      return `bot holds ${held} ${name}, needs ${qty ?? 1}`;
  }
  return null;
}

async function idsFor(items) {
  const wanted = {};
  for (const entry of items) {
    const [name, qty] = entry.split(":");
    const details = await p.itemDetails.findFirstOrThrow({
      where: { inGameName: name },
    });
    wanted[details.id] = (wanted[details.id] ?? 0) + Number(qty ?? 1);
  }
  return wanted;
}

async function cleanup() {
  const open = await p.trade.findMany({
    where: { status: "IN_PROGRESS" },
    select: { id: true, userId: true, botTrades: { select: { botId: true } } },
  });
  for (const trade of open) {
    await p.botTrade.updateMany({
      where: { tradeId: trade.id },
      data: { status: "CANCELLED", cancelReason: "USER_CANCELLED" },
    });
    await p.trade.update({
      where: { id: trade.id },
      data: { status: "CANCELLED", cancelReason: "USER_CANCELLED" },
    });
    await r.del(`user:${trade.userId}:trade_lock`);
  }
  await r.del(`bot:${BOT}:in_progress_user`);
  await r.del(`bot:${BOT}:in_progress_app`);
  await r.zAdd("bots:load", [{ score: 0, value: BOT }]);
  return open.length;
}

writeFileSync(LOG, `trade matrix ${new Date().toISOString()}\n`);
const results = [];

for (const [index, trade] of TRADES.entries()) {
  const { gives, takes } = sidesOf(trade);
  say(`
=== ${index + 1}/${TRADES.length} ${trade.kind} ${describe(trade)}  (${trade.note})`);

  const stale = await cleanup();
  if (stale) say(`   cleared ${stale} stale trade(s) first`);
  resetUserScreen();
  await sleep(14000);

  const before = await snapshot();

  const short = gives.length ? await botCanGive(gives) : null;
  if (short) {
    say(`   SKIPPED: ${short}`);
    results.push({ ...trade, outcome: `skipped (${short})` });
    continue;
  }

  // Resolved BEFORE staging: the rig may hand over a sibling of the item asked
  // for when that one's badge is not unique, and the leg has to name whatever
  // is actually going to be handed over.
  let harness = [];
  let handing = takes;
  if (takes.length) {
    const resolved = await harnessArgsFor(takes);
    if (resolved.error) {
      say(`   SKIPPED: ${resolved.error}`);
      results.push({ ...trade, outcome: `skipped (${resolved.error})` });
      continue;
    }
    harness = resolved.args;
    handing = resolved.used;
    say(`   harness: ${harness.join(" ")}`);
  }

  const stage =
    trade.kind === "exchange"
      ? ["stage-exchange.mjs", ...gives, "--", ...handing]
      : trade.kind === "deposit"
        ? ["stage-deposit.mjs", ...handing]
        : ["stage-withdraw.mjs", ...gives];

  let staged;
  try {
    staged = JSON.parse(
      execFileSync("node", stage, { encoding: "utf8", timeout: 60000 }),
    );
  } catch (error) {
    say(`   STAGE FAILED: ${error.message.split("\n")[0]}`);
    results.push({ ...trade, outcome: "stage-failed" });
    continue;
  }
  say(`   botTradeId=${staged.botTradeId}`);
  startHarness(harness);

  let log = "";
  for (let waited = 0; waited < 210; waited += 6) {
    await sleep(6000);
    log = harnessLog();
    if (
      /\ndone\s*$/.test(log) ||
      /SystemExit|Traceback|no request arrived/.test(log)
    )
      break;
  }

  // The USER's rows are the verdict, not the bot's stock.
  //
  // Two writers touch bot:<id>:inventory - the settlement increment and the
  // lobby owner's periodic full resync from the game - so a read between them
  // is simply wrong, and waiting for two agreeing reads does not help when the
  // correcting resync is a minute away. Measured across consecutive rows: one
  // withdrawal showed the bot down by TWO of each item, and the next row showed
  // one of each coming back. The user's side was exactly right in both.
  //
  // user_inventory is written transactionally by the API when the leg settles,
  // so it is waited for and then believed.
  const expectedUser = {};
  for (const [id, qty] of Object.entries(await idsFor(gives)))
    expectedUser[id] = (expectedUser[id] ?? 0) + qty;
  for (const [id, qty] of Object.entries(await idsFor(handing)))
    expectedUser[id] = (expectedUser[id] ?? 0) - qty;
  for (const [id, qty] of Object.entries(expectedUser))
    if (qty === 0) delete expectedUser[id];
  const asExpected = (moved) =>
    JSON.stringify(Object.entries(moved).sort()) ===
    JSON.stringify(Object.entries(expectedUser).sort());

  // Wait for EITHER side to show exactly the leg, because neither is instantly
  // authoritative and they settle at different times: the bot's stock takes a
  // settlement write plus an asynchronous full resync from the game, and the
  // user's rows refresh on the lobby-check cycle. Measured, each side has been
  // the one that lagged. A trade that really moved the wrong thing shows a
  // DIFFERENT item on both, so agreeing with one of them is enough.
  const expectedBotSide = {};
  for (const [id, qty] of Object.entries(expectedUser))
    expectedBotSide[id] = -qty;
  const botAsExpected = (moved) =>
    JSON.stringify(Object.entries(moved).sort()) ===
    JSON.stringify(Object.entries(expectedBotSide).sort());

  await sleep(8000);
  let settled = await snapshot();
  for (let attempt = 0; attempt < 25; attempt++) {
    if (
      asExpected(delta(before.user, settled.user)) ||
      botAsExpected(delta(before.bot, settled.bot))
    )
      break;
    await sleep(4000);
    settled = await snapshot();
  }

  const row = await p.botTrade.findUnique({
    where: { id: staged.botTradeId },
    select: { status: true, cancelReason: true },
  });
  const after = settled;
  const botMoved = delta(before.bot, after.bot);
  const userMoved = delta(before.user, after.user);
  const expectedBot = {};
  for (const [id, qty] of Object.entries(expectedUser)) expectedBot[id] = -qty;

  const matches = asExpected(userMoved) || botAsExpected(botMoved);

  const names = {};
  for (const id of new Set([
    ...Object.keys(botMoved),
    ...Object.keys(userMoved),
    ...Object.keys(expectedBot),
  ])) {
    const details = await p.itemDetails.findUnique({
      where: { id },
      select: { inGameName: true },
    });
    names[id] = details?.inGameName ?? id;
  }
  const render = (d) =>
    Object.entries(d)
      .map(([id, q]) => `${names[id]}${q > 0 ? "+" : ""}${q}`)
      .join(", ") || "(nothing)";

  say(`   status=${row?.status} reason=${row?.cancelReason ?? "-"}`);
  say(`   bot moved : ${render(botMoved)}`);
  say(`   user moved: ${render(userMoved)}`);
  say(`   user should: ${render(expectedUser)}`);

  let outcome;
  if (row?.status === "COMPLETED" && matches) outcome = "PASS";
  else if (row?.status === "COMPLETED" && !matches)
    outcome = "WRONG-ITEMS-MOVED";
  else if (Object.keys(userMoved).length > 0)
    outcome = "MOVED-WITHOUT-COMPLETING";
  else outcome = `refused (${row?.cancelReason ?? row?.status})`;
  say(`   => ${outcome}`);
  if (!/^PASS/.test(outcome)) {
    // Every candidate the harness could see, not just the tail: when it cannot
    // find a card the useful question is what badges WERE on screen, because a
    // badge derived from the database is only as good as the database.
    const lines = log.trim().split("\n");
    const seen = lines.filter((l) => l.includes("candidate "));
    if (seen.length) say(`   saw: ${seen.map((l) => l.trim()).join(" | ")}`);
    say(`   harness tail: ${lines.slice(-4).join(" | ")}`);
  }
  results.push({
    ...trade,
    botTradeId: staged.botTradeId,
    status: row?.status,
    outcome,
    botMoved: render(botMoved),
  });
}

say("\n================ SUMMARY ================");
for (const [i, result] of results.entries())
  say(
    `${String(i + 1).padStart(2)}. ${result.outcome.padEnd(30)} ${result.kind} ${describe(result)}`,
  );
// A row the rig could not target is not a result about the bot. Counting those
// as failures hides the number that matters: of the trades that actually ran,
// how many moved exactly what the leg said.
const skipped = results.filter((x) =>
  /^(skipped|stage-failed)/.test(x.outcome),
);
const ran = results.filter((x) => !skipped.includes(x));
const pass = ran.filter((x) => x.outcome === "PASS").length;
const wrong = ran.filter((x) => /WRONG|MOVED-WITHOUT/.test(x.outcome)).length;
say(
  `
ran ${ran.length}, passed ${pass}/${ran.length}, wrong-item incidents ${wrong}`,
);
if (skipped.length)
  say(
    `not run (${skipped.length}): ${skipped.map((x) => describe(x)).join("; ")}`,
  );

await cleanup();
await r.quit();
await p.$disconnect();
