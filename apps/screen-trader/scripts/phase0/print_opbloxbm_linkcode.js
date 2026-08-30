/** Print opbloxbm Bot.linkCode (full value). No inject/launch. */
const fs = require("node:fs");
const path = require("node:path");

const envPath = path.join(__dirname, "../../../../apps/bot/.env");
for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
  if (!m) continue;
  let val = m[2].trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1);
  }
  if (process.env[m[1]] === undefined) process.env[m[1]] = val;
}

const { PrismaClient } = require("@bloxswaps/database");
const p = new PrismaClient();

(async () => {
  const bot = await p.bot.findUnique({
    where: { name: "opbloxbm" },
    select: { id: true, name: true, placeId: true, linkCode: true },
  });
  if (!bot) {
    console.error("bot not found: opbloxbm");
    process.exit(1);
  }
  console.log(
    JSON.stringify(
      {
        query:
          'prisma.bot.findUnique({ where: { name: "opbloxbm" }, select: { id, name, placeId, linkCode } })',
        script: "apps/screen-trader/scripts/phase0/print_opbloxbm_linkcode.js",
        table: "bot",
        prismaField: "linkCode",
        dbColumn: "link_code",
        botId: bot.id,
        botName: bot.name,
        placeId: bot.placeId,
        linkCode: bot.linkCode,
      },
      null,
      2,
    ),
  );
  await p.$disconnect();
})().catch(async (e) => {
  console.error(String(e && e.message ? e.message : e));
  await p.$disconnect();
  process.exit(1);
});
