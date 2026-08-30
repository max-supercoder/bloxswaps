const { PrismaClient } = require("@bloxswaps/database");

const p = new PrismaClient();

(async () => {
  const bots = await p.bot.findMany({
    select: {
      id: true,
      name: true,
      ip: true,
      adbPort: true,
      placeId: true,
      linkCode: true,
      enabled: true,
      _count: { select: { cookie: true } },
    },
    orderBy: { id: "asc" },
  });
  console.log(JSON.stringify(bots, null, 2));
  await p.$disconnect();
})().catch(async (e) => {
  console.error(e);
  await p.$disconnect();
  process.exit(1);
});
