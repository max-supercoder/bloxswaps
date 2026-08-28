-- Whether a screen-reading bot may be given a leg naming this item.
--
-- Was a generated TypeScript constant, so changing it meant a rebuild and a
-- deploy and could not be reviewed as data. Where two items share a name, a
-- rarity, a type and a picture, only one of them can ever be traded, and which
-- one is an operational decision rather than something the measurement decides.
ALTER TABLE "item_details" DROP COLUMN IF EXISTS "unservable";
ALTER TABLE "item_details" ADD COLUMN IF NOT EXISTS "tradable" BOOLEAN NOT NULL DEFAULT true;
