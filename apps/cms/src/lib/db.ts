import { PrismaClient } from "../../generated/client";

// Next's dev server re-evaluates modules on every change, and each evaluation would otherwise open
// a new pool until Postgres refuses connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
