-- CreateEnum
CREATE TYPE "BotDriver" AS ENUM ('LUA', 'AGENT');

-- AlterTable
ALTER TABLE "bot" ADD COLUMN "driver" "BotDriver" NOT NULL DEFAULT 'LUA';
