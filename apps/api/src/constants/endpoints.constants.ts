import { ItemRarity } from '@bloxswaps/database';

export const ROBLOX_USER_API_ROOT_ENDPOINT = 'https://users.roblox.com/v1/';

// POST this endpoint with an array of usernames in the body {usernames: [...]} to get details
export const ROBLOX_USERNAME_LOOKUP_ENDPOINT = ROBLOX_USER_API_ROOT_ENDPOINT + 'usernames/users/';

// GET this endpoint with an :id URL parameter to get user details
export const ROBLOX_USER_ID_LOOKUP_ENDPOINT = ROBLOX_USER_API_ROOT_ENDPOINT + 'users/';

export const UNIQUES_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/uniques.html';
export const ANCIENTS_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/ancients.html';
export const VINTAGES_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/vintages.html';
export const CHROMAS_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/chromas.html';
export const GODLIES_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/godlies.html';
export const LEGENDARIES_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/legendaries.html';
export const RARES_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/rares.html';
export const UNCOMMONS_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/uncommons.html';
export const COMMONS_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/commons.html';

export const ITEM_ENDPOINTS_BY_RARITY = {
  [ItemRarity.UNIQUE]: UNIQUES_ITEM_ENDPOINT,
  [ItemRarity.ANCIENT]: ANCIENTS_ITEM_ENDPOINT,
  [ItemRarity.VINTAGE]: VINTAGES_ITEM_ENDPOINT,
  [ItemRarity.CHROMA]: CHROMAS_ITEM_ENDPOINT,
  [ItemRarity.GODLY]: GODLIES_ITEM_ENDPOINT,
  [ItemRarity.LEGENDARY]: LEGENDARIES_ITEM_ENDPOINT,
  [ItemRarity.RARE]: RARES_ITEM_ENDPOINT,
  [ItemRarity.UNCOMMON]: UNCOMMONS_ITEM_ENDPOINT,
  [ItemRarity.COMMON]: COMMONS_ITEM_ENDPOINT,
};
