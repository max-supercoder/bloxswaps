-- AlterTable
ALTER TABLE "bot_identity" ADD COLUMN     "ram_mb" INTEGER NOT NULL,
ADD COLUMN     "screen_dpi" INTEGER NOT NULL,
ADD COLUMN     "screen_height" INTEGER NOT NULL,
ADD COLUMN     "screen_width" INTEGER NOT NULL;


-- Android serves tablet layouts at or above 600dp on the short edge, and the Roblox client prints
-- "Tablet" in its user agent when it does. Host 38's 380x380 at 95dpi is 640dp, which is how a fleet
-- of phones ends up announcing itself as tablets on a square screen. Enforced rather than documented.
ALTER TABLE "bot_identity"
  ADD CONSTRAINT "bot_identity_phone_shaped_screen"
  CHECK (
    LEAST("screen_width", "screen_height")::numeric / ("screen_dpi"::numeric / 160) < 600
    AND "screen_dpi" > 0
  );
