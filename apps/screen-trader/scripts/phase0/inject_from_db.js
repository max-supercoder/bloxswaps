/**
 * Pull one bot_cookie from DB and inject into local MuMu via inject_cookie.py.
 * Does not print cookie values.
 *
 * Usage:
 *   node apps/screen-trader/scripts/phase0/inject_from_db.js [botId]
 *   node apps/screen-trader/scripts/phase0/inject_from_db.js --name opbloxbm
 * Env: DATABASE_URL (from apps/bot/.env). ADB target = Bot.ip:Bot.adbPort (required).
 */
const { spawnSync } = require("node:child_process");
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

const p = new PrismaClient();

(async () => {
  let where;
  if (botIdArg) {
    where = { botId: botIdArg };
  } else if (botNameArg) {
    where = { bot: { name: botNameArg } };
  } else {
    where = { bot: { name: "opbloxbm" } };
  }

  const row = await p.botCookie.findFirst({
    where,
    orderBy: { id: "desc" },
    include: {
      bot: {
        select: {
          id: true,
          name: true,
          ip: true,
          adbPort: true,
          placeId: true,
          linkCode: true,
        },
      },
    },
  });

  if (!row?.cookie) {
    console.error(
      "No bot_cookie row found for",
      botNameArg || botIdArg || "opbloxbm",
    );
    process.exit(1);
  }

  if (row.bot.name !== "opbloxbm" && !botIdArg && !botNameArg) {
    console.error("Refusing default inject for unexpected bot:", row.bot.name);
    process.exit(1);
  }

  // Fleet identity + VIP must come from Bot row — never env-fallback ADB or placeId-only launch.
  const ip = row.bot.ip;
  const port = row.bot.adbPort;
  const placeId = row.bot.placeId;
  const linkCode = row.bot.linkCode;
  const missing = [];
  if (!ip) missing.push("ip");
  if (port == null) missing.push("adbPort");
  if (!placeId) missing.push("placeId");
  if (!linkCode) missing.push("linkCode");
  if (missing.length) {
    console.error(
      `Refusing inject/launch: bot ${row.bot.name} missing ${missing.join(", ")}`,
    );
    process.exit(1);
  }

  console.log(
    JSON.stringify({
      sourceBotId: row.bot.id,
      sourceBotName: row.bot.name,
      injectTarget: `${ip}:${port}`,
      placeId,
      linkCodeField: "bot.linkCode",
      linkCodeDbColumn: "link_code",
      linkCodeLen: linkCode.length,
      linkCode,
      cookieChars: row.cookie.length,
      joinUriTemplate:
        'adb shell am start -a android.intent.action.VIEW -d "roblox://experiences/start?placeId={placeId}&linkCode={linkCode}" -p com.roblox.client',
    }),
  );

  const py = process.env.VIRTUAL_ENV
    ? path.join(process.env.VIRTUAL_ENV, "Scripts", "python.exe")
    : "python";
  const script = path.join(__dirname, "inject_cookie.py");
  const env = {
    ...process.env,
    ROBLOSECURITY: row.cookie,
    ROBLOX_PLACE_ID: String(placeId),
    ROBLOX_LINK_CODE: linkCode,
  };
  const args = [
    script,
    "--ip",
    ip,
    "--port",
    String(port),
    "--launch",
    "--link-code",
    linkCode,
    "--place-id",
    String(placeId),
  ];

  const result = spawnSync(py, args, { env, encoding: "utf-8" });
  // Redact any accidental cookie leaks from child output
  const scrub = (s) =>
    (s || "")
      .replace(/_\|[A-Za-z0-9.\-_]+/g, "_[REDACTED]")
      .replace(/.ROBLOSECURITY[=:].*/gi, ".ROBLOSECURITY=[REDACTED]");
  if (result.stdout) process.stdout.write(scrub(result.stdout));
  if (result.stderr) process.stderr.write(scrub(result.stderr));
  await p.$disconnect();
  process.exit(result.status ?? 1);
})().catch(async (e) => {
  console.error(String(e && e.message ? e.message : e));
  await p.$disconnect();
  process.exit(1);
});
