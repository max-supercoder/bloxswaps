-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN');

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "roles" "Role"[] DEFAULT ARRAY[]::"Role"[];
