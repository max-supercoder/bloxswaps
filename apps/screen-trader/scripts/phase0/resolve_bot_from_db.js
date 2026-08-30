/**
 * Resolve Bot fleet identity from DB (no cookie values printed).
 *
 * Usage:
 *   node apps/screen-trader/scripts/phase0/resolve_bot_from_db.js --name opbloxbm
 *   node apps/screen-trader/scripts/phase0/resolve_bot_from_db.js <botId>
 *
 * Env: DATABASE_URL (loaded from apps/bot/.env if unset)
 *
 * Prints one JSON object to stdout:
 *   { id, name, ip, adbPort, placeId, linkCode, serial }
 * Exits 1 if bot missing or ip/adbPort/placeId/linkCode missing.
 */
const fs = require("node:fs");
const path = require("node:path");

function loadBotEnv() {
  const envPath = path.join(__dirname, "../../../../apps/bot/.env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

loadBotEnv();

const { PrismaClient } = require("@bloxswaps/database");

const argv = process.argv.slice(2);
let botIdArg = null;
let botNameArg = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--name" && argv[i + 1]) {
    botNameArg = argv[++i];
  } else if (!argv[i].startsWith("-")) {
    botIdArg = argv[i];
  }
}

if (!botIdArg && !botNameArg) {
  console.error("Usage: resolve_bot_from_db.js --name <botName> | <botId>");
  process.exit(1);
}

const p = new PrismaClient();

(async () => {
  const where = botIdArg ? { id: botIdArg } : { name: botNameArg };
  const bot = await p.bot.findUnique({
    where,
    select: {
      id: true,
      name: true,
      ip: true,
      adbPort: true,
      placeId: true,
      linkCode: true,
    },
  });

  if (!bot) {
    console.error("Bot not found for", botNameArg || botIdArg);
    process.exit(1);
  }

  const missing = [];
  if (!bot.ip) missing.push("ip");
  if (bot.adbPort == null) missing.push("adbPort");
  if (!bot.placeId) missing.push("placeId");
  if (!bot.linkCode) missing.push("linkCode");
  if (missing.length) {
    console.error(
      `Bot ${bot.name} (${bot.id}) missing required fields: ${missing.join(", ")}`,
    );
    process.exit(1);
  }

  const serial = `${bot.ip}:${bot.adbPort}`;
  process.stdout.write(
    JSON.stringify({
      id: bot.id,
      name: bot.name,
      ip: bot.ip,
      adbPort: bot.adbPort,
      placeId: bot.placeId,
      linkCode: bot.linkCode,
      serial,
    }),
  );
  await p.$disconnect();
})().catch(async (e) => {
  console.error(String(e && e.message ? e.message : e));
  await p.$disconnect();
  process.exit(1);
});
