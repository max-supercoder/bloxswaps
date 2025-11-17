import { ItemRarity } from '@bloxswaps/database';

export const ROBLOX_USER_API_ROOT_ENDPOINT = 'https://users.roproxy.com/v1/';

// POST this endpoint with an array of usernames in the body {usernames: [...]} to get details
export const ROBLOX_USERNAME_LOOKUP_ENDPOINT = ROBLOX_USER_API_ROOT_ENDPOINT + 'usernames/users/';

// GET this endpoint with an :id URL parameter to get user details
export const ROBLOX_USER_ID_LOOKUP_ENDPOINT = ROBLOX_USER_API_ROOT_ENDPOINT + 'users/';

export const SUPREME_VALUES_BASE_URL = 'https://supremevalues.com/mm2/'
export const UNIQUES_ITEM_ENDPOINT = SUPREME_VALUES_BASE_URL + 'uniques.html';
export const ANCIENTS_ITEM_ENDPOINT = SUPREME_VALUES_BASE_URL + 'ancients.html';
export const VINTAGES_ITEM_ENDPOINT = SUPREME_VALUES_BASE_URL + 'vintages.html';
export const GODLIES_ITEM_ENDPOINT = SUPREME_VALUES_BASE_URL + 'godlies.html';
export const LEGENDARIES_ITEM_ENDPOINT = SUPREME_VALUES_BASE_URL + 'legendaries.html';
export const RARES_ITEM_ENDPOINT = SUPREME_VALUES_BASE_URL + 'rares.html';
export const UNCOMMONS_ITEM_ENDPOINT = SUPREME_VALUES_BASE_URL + 'uncommons.html';
export const COMMONS_ITEM_ENDPOINT = SUPREME_VALUES_BASE_URL + 'commons.html';
export const CHROMAS_ITEM_ENDPOINT = SUPREME_VALUES_BASE_URL + 'chromas.html';

export const ITEM_ENDPOINT_DETAILS = [
  {
    endpoint: UNIQUES_ITEM_ENDPOINT,
    rarity: ItemRarity.UNIQUE,
    chroma: false,
  },
  {
    endpoint: ANCIENTS_ITEM_ENDPOINT,
    rarity: ItemRarity.ANCIENT,
    chroma: false,
  },
  {
    endpoint: VINTAGES_ITEM_ENDPOINT,
    rarity: ItemRarity.VINTAGE,
    chroma: false,
  },
  {
    endpoint: GODLIES_ITEM_ENDPOINT,
    rarity: ItemRarity.GODLY,
    chroma: false,
  },
  {
    endpoint: LEGENDARIES_ITEM_ENDPOINT,
    rarity: ItemRarity.LEGENDARY,
    chroma: false,
  },
  {
    endpoint: RARES_ITEM_ENDPOINT,
    rarity: ItemRarity.RARE,
    chroma: false,
  },
  {
    endpoint: UNCOMMONS_ITEM_ENDPOINT,
    rarity: ItemRarity.UNCOMMON,
    chroma: false,
  },
  {
    endpoint: COMMONS_ITEM_ENDPOINT,
    rarity: ItemRarity.COMMON,
    chroma: false,
  },
  {
    endpoint: CHROMAS_ITEM_ENDPOINT,
    chroma: true,
  },
];
