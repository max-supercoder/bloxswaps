-- Make updated_at nullable in trade table
ALTER TABLE "trade" ALTER COLUMN "updated_at" DROP NOT NULL;