import { PrismaClient } from "../../generated/client";

// Flips every existing profile to private, to match the new publicProfile default.
//
// Deliberately a script and not a migration: Prisma runs a migration file in one transaction, and at
// ~1.5M rows a single UPDATE holds FOR NO KEY UPDATE row locks on every user until it commits — which
// stalls balance-settlement writes for the whole run and drains the bot's Prisma pool. Each batch here
// is its own autocommit statement, so locks are released ~25k rows at a time and trading stays up.
//
// Resumable and idempotent: `AND public_profile` makes already-flipped rows a no-op, so a re-run after
// an interruption costs one index scan and changes nothing.
//
// Run against production AFTER the SET DEFAULT migration has been applied.

const BATCH_SIZE = 25_000;
// Breathing room between batches so concurrent writes to "user" aren't starved.
const PAUSE_MS = 250;

const prisma = new PrismaClient();

async function main() {
  let cursor = "";
  let flipped = 0;
  let batches = 0;

  for (;;) {
    // Keyset pagination on the primary key — a range scan per batch, no growing OFFSET.
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "user" WHERE id > ${cursor} ORDER BY id LIMIT ${BATCH_SIZE}
    `;
    if (!rows.length) break;

    const lastId = rows[rows.length - 1].id;
    flipped += await prisma.$executeRaw`
      UPDATE "user"
      SET public_profile = false
      WHERE id > ${cursor} AND id <= ${lastId} AND public_profile
    `;
    cursor = lastId;
    batches++;
    console.log(
      `batch ${batches}: ${flipped} profiles set private (cursor ${cursor})`,
    );

    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  }

  console.log(
    `Done — ${flipped} profiles set private across ${batches} batches`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
