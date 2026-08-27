-- CreateEnum
CREATE TYPE "ActivityAction" AS ENUM ('CREATED', 'EDITED', 'SUBMITTED', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'DELETED');

-- CreateEnum
CREATE TYPE "ActivitySubject" AS ENUM ('POST', 'PAGE', 'FAQ', 'CATEGORY', 'AUTHOR', 'TAG');

-- CreateTable
CREATE TABLE "activity_log" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actor_id" TEXT,
    "actor_name" TEXT NOT NULL,
    "action" "ActivityAction" NOT NULL,
    "subject" "ActivitySubject" NOT NULL,
    "subject_id" TEXT,
    "label" TEXT NOT NULL,
    "locale" TEXT,

    CONSTRAINT "activity_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "activity_log_created_at_idx" ON "activity_log"("created_at" DESC);
