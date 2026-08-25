-- CreateEnum
CREATE TYPE "CmsRole" AS ENUM ('ADMIN', 'EDITOR');

-- CreateTable
CREATE TABLE "cms_user" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "email" CITEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "CmsRole" NOT NULL DEFAULT 'EDITOR',

    CONSTRAINT "cms_user_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cms_user_email_key" ON "cms_user"("email");
