/*
  Warnings:

  - You are about to drop the column `access_code` on the `bot` table. All the data in the column will be lost.
  - You are about to drop the column `port` on the `bot` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "bot" DROP COLUMN "access_code",
DROP COLUMN "port",
ADD COLUMN     "adb_port" INTEGER,
ADD COLUMN     "link_code" TEXT,
ADD COLUMN     "lobby_owner" BOOLEAN NOT NULL DEFAULT false;
