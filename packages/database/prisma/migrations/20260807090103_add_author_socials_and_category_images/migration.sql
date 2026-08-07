-- AlterTable
ALTER TABLE "author" ADD COLUMN     "social_links" TEXT[];

-- AlterTable
ALTER TABLE "category" ADD COLUMN     "featured_image_url" TEXT,
ADD COLUMN     "icon_url" TEXT;
