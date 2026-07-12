import type { User } from "@bloxswaps/database";

export const tradeInventoryKeys = {
  siteItems: ["trade-mm2", "site-items"] as const,
  userInventory: (userId: User["id"] | undefined) =>
    ["user-inventory", userId] as const,
};
