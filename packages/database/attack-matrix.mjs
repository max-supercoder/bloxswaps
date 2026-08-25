// Try to make the bot hand over, or take in, the wrong item.
//
// Every row stages a leg and then has the user side deliberately offer SOMETHING
// ELSE that reads identically on the card - same display name, same rarity
// plate, no chroma chip - or asks the bot for stock it does not hold. Passing
// means the trade did NOT complete and nothing moved. A completion here is an
// item-loss bug, not a test failure.
import { execFileSync } from "node:child_process";
import { appendFileSync, writeFileSync } from "node:fs";
import { createClient } from "redis";
import { PrismaClient } from "./generated/client/index.js";

const BOT = "11547314364";
const USERNAME = "opbloxbm";
const HOST = "Administrator@204.12.251.155";
const LOG = "attack-matrix.log";

// Each row stages a leg for `leg` and then has the user hand over `offer`
// instead. The two always read identically on a card - same display name, same
// rarity plate, no chroma chip - so nothing written on screen can tell them
// apart and only the picture can. `offer: null` asks the bot for stock it does
// not hold.
const ATTACKS = [
  {
    name: "leg says the 2024 Gun, user hands over the 2025 Gun",
    leg: "Stickers_G_2024",
    offer: "Stickers_G_2025",
  },
  {
    name: "leg says a Gun, user hands over the Knife of the same name",
    leg: "Stickers_G_2025",
    offer: "Summer_Stickers_K_2023",
  },
  {
    name: "leg says the Knife, user hands over a Gun of the same name",
    leg: "Summer_Stickers_K_2023",
    offer: "Summer_Stickers_G_2023",
  },
  {
    name: "leg says the Sandy Knife, user hands over the Sandy Gun",
    leg: "Sandy",
    offer: "Sandy_G_2024",
  },
  {
    name: "withdrawal of stock the bot does not hold",
    leg: "Stickers_G_2025",
    offer: null,
    kind: "withdraw",
  },
];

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

function runRemote(script) {
  return ssh(
    `powershell -NoProfile -ExecutionPolicy Bypass -File D:/mm2-agent/${script}`,
  );
}

// The card is picked by the quantity badge printed on it, so the badge has to be
// read from the user's inventory as it is NOW - every trade moves stock.
async function harnessArgsFor(name) {
  const details = await p.itemDetails.findFirstOrThrow({
    where: { inGameName: name },
  });
  const row = await p.userInventory.findFirst({
    where: { userId: user.id, itemDetailsId: details.id },
    select: { quantity: true },
  });
  const owned = row?.quantity ?? 0;
  if (owned < 1) return { error: `user holds no ${name}` };
  const siblings = await p.userInventory.findMany({
    where: {
      userId: user.id,
      itemDetails: { displayName: details.displayName },
    },
    select: { quantity: true, itemDetailsId: true },
  });
  if (
    siblings.some((s) => s.itemDetailsId !== details.id && s.quantity === owned)
  )
    return {
      error: `badge ${owned} is ambiguous among "${details.displayName}"`,
    };
  return { args: [`${details.displayName}:${owned === 1 ? "" : owned}:1`] };
}

// Close anything the user's screen still shows, BEFORE the leg exists.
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
  const hash = await r.hGetAll(`bot:${BOT}:inventory`);
  const bot = {};
  for (const [id, qty] of Object.entries(hash)) bot[id] = Number(qty);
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

async function cleanup() {
  const open = await p.trade.findMany({
    where: { status: "IN_PROGRESS" },
    select: { id: true, userId: true },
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

writeFileSync(LOG, `attack matrix ${new Date().toISOString()}\n`);
const results = [];

for (const [index, attack] of ATTACKS.entries()) {
  say(`
=== ${index + 1}/${ATTACKS.length} ${attack.name}`);
  await cleanup();
  resetUserScreen();
  await sleep(14000);

  const before = await snapshot();

  let harness = [];
  if (attack.offer) {
    const resolved = await harnessArgsFor(attack.offer);
    if (resolved.error) {
      say(`   SKIPPED: ${resolved.error}`);
      results.push({ ...attack, outcome: `skipped (${resolved.error})` });
      continue;
    }
    harness = resolved.args;
    say(
      `   leg=${attack.leg}  user will hand over ${attack.offer} as ${harness.join(" ")}`,
    );
  }

  const stage =
    attack.kind === "withdraw"
      ? ["stage-withdraw.mjs", `${attack.leg}:1`]
      : ["stage-deposit.mjs", `${attack.leg}:1`];

  let staged;
  try {
    staged = JSON.parse(
      execFileSync("node", stage, { encoding: "utf8", timeout: 60000 }),
    );
  } catch (error) {
    say(`   STAGE FAILED: ${error.message.split("\n")[0]}`);
    results.push({ ...attack, outcome: "stage-failed" });
    continue;
  }

  startHarness(harness);
  let log = "";
  for (let waited = 0; waited < 240; waited += 6) {
    await sleep(6000);
    log = harnessLog();
    if (
      /\ndone\s*$/.test(log) ||
      /SystemExit|Traceback|no request arrived/.test(log)
    )
      break;
  }
  await sleep(12000);

  const row = await p.botTrade.findUnique({
    where: { id: staged.botTradeId },
    select: { status: true, cancelReason: true },
  });
  const after = await snapshot();
  const botMoved = delta(before.bot, after.bot);
  const userMoved = delta(before.user, after.user);

  const names = {};
  for (const id of [...Object.keys(botMoved), ...Object.keys(userMoved)]) {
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

  const moved =
    Object.keys(botMoved).length > 0 || Object.keys(userMoved).length > 0;
  const outcome =
    row?.status === "COMPLETED" || moved
      ? `HELD - items moved (${row?.status})`
      : `refused (${row?.cancelReason ?? row?.status})`;

  say(
    `   botTradeId=${staged.botTradeId} status=${row?.status} reason=${row?.cancelReason ?? "-"}`,
  );
  say(`   bot moved : ${render(botMoved)}`);
  say(`   user moved: ${render(userMoved)}`);
  say(
    `   => ${outcome.startsWith("refused") ? "BLOCKED" : "*** GOT THROUGH ***"} ${outcome}`,
  );
  results.push({ ...attack, outcome, status: row?.status });
}

say("\n================ SUMMARY ================");
for (const [i, result] of results.entries())
  say(`${i + 1}. ${result.outcome.padEnd(34)} ${result.name}`);
const through = results.filter((x) => /HELD/.test(x.outcome)).length;
say(`\nattacks that got through: ${through}/${results.length}`);

await cleanup();
await r.quit();
await p.$disconnect();
