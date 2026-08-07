import { PRICE_SPREAD as DEFAULT_PRICE_SPREAD } from "@bloxswaps/common";
import { z } from "zod";

// How long it takes for the config cache in the cache service to timeout in ms
export const SETTINGS_CACHE_TTL = 60 * 1000;

const transformers = {
  string: z.string(),
  boolean: z.preprocess(
    (val) => String(val).toLowerCase() === "true",
    z.boolean(),
  ),
  number: z.preprocess((val) => Number(val), z.number().finite()),
  date: z.preprocess((val) => new Date(String(val)), z.date()),
};

// Default values for updatedable config. The keys of this object are all valid config keys. If we don't want a default, make it default null
export const settingsSchema = z.object({
  "trade.active": transformers.boolean.default(true),
  "inventory.requestsEnabled": transformers.boolean.default(true),
  // Fractional buy/sell spread applied around an item's market price. 0 = no spread, 1 = ±50%.
  "price.spread": z
    .preprocess((val) => Number(val), z.number().finite().min(0).max(1))
    .default(DEFAULT_PRICE_SPREAD),
  // When off, SCHEDULED posts stay scheduled and an editor has to publish them by hand.
  "content.autoPublishScheduled": transformers.boolean.default(true),
  // When on, a post cannot reach PUBLISHED unless the locale being published has a meta
  // description — the search snippet is otherwise left to Google to invent.
  "content.requireMetaDescription": transformers.boolean.default(true),
  // Emit FAQPage structured data on CMS pages that have FAQs. Off is for when the same questions
  // are already marked up elsewhere and Google would see them twice.
  "content.faqSchema": transformers.boolean.default(true),
});
