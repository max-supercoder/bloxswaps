/**
 * Grants a role to a CMS account. There is no self-service promotion — everyone who comes through
 * the proxy starts as an EDITOR, and this is how someone becomes an ADMIN.
 *
 *   node scripts/set-role.mjs <email> <ADMIN|EDITOR>
 *
 * The account is created if it does not exist yet, so a role can be granted before the person's
 * first sign-in.
 */

import { config } from "dotenv";

config({ path: ".env" });

const [email, role] = process.argv.slice(2);
if (!email || (role !== "ADMIN" && role !== "EDITOR")) {
  console.error("Usage: node scripts/set-role.mjs <email> <ADMIN|EDITOR>");
  process.exit(2);
}

const { PrismaClient } = await import("../generated/client/index.js");
const prisma = new PrismaClient();

const user = await prisma.cmsUser.upsert({
  where: { email },
  create: { email, name: email.split("@")[0] ?? email, role },
  update: { role },
});

console.log(`${user.email} is now ${user.role}`);
await prisma.$disconnect();
