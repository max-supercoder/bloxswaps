-- CreateTable
CREATE TABLE "banner" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "anchor_text" TEXT NOT NULL,
    "link_url" TEXT NOT NULL,
    "image_url" TEXT,
    "heading" TEXT,
    "body" TEXT,

    CONSTRAINT "banner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_PostBanners" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_PostBanners_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_PostBanners_B_index" ON "_PostBanners"("B");

-- AddForeignKey
ALTER TABLE "_PostBanners" ADD CONSTRAINT "_PostBanners_A_fkey" FOREIGN KEY ("A") REFERENCES "banner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PostBanners" ADD CONSTRAINT "_PostBanners_B_fkey" FOREIGN KEY ("B") REFERENCES "post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
