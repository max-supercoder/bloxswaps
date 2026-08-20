import { ItemRarity } from "@bloxswaps/database";

export const ROBLOX_USER_API_ROOT_ENDPOINT = "https://users.roproxy.com/v1/";
export const BLOXSWAPS_PROXY_URL = "https://proxy.bloxswaps.com";

export const PROXIED_USERNAME_LOOKUP_ENDPOINT = `${BLOXSWAPS_PROXY_URL}/v1/usernames/users/`;
export const PROXIED_USER_ID_LOOKUP_ENDPOINT = `${BLOXSWAPS_PROXY_URL}/v1/users/`;
export const PROXIED_AVATAR_HEADSHOT_ENDPOINT = `${BLOXSWAPS_PROXY_URL}/v1/users/avatar-headshot`;
export const ROBLOX_HEADSHOT_SIZE = "180x180";

// POST this endpoint with an array of usernames in the body {usernames: [...]} to get details
export const ROBLOX_USERNAME_LOOKUP_ENDPOINT = `${ROBLOX_USER_API_ROOT_ENDPOINT}usernames/users/`;

// GET this endpoint with an :id URL parameter to get user details
export const ROBLOX_USER_ID_LOOKUP_ENDPOINT = `${ROBLOX_USER_API_ROOT_ENDPOINT}users/`;

export const SUPREME_VALUES_BASE_URL = "https://supremevalues.com/mm2/";
export const UNIQUES_ITEM_ENDPOINT = `${SUPREME_VALUES_BASE_URL}uniques`;
export const ANCIENTS_ITEM_ENDPOINT = `${SUPREME_VALUES_BASE_URL}ancients`;
export const VINTAGES_ITEM_ENDPOINT = `${SUPREME_VALUES_BASE_URL}vintages`;
export const GODLIES_ITEM_ENDPOINT = `${SUPREME_VALUES_BASE_URL}godlies`;
export const LEGENDARIES_ITEM_ENDPOINT = `${SUPREME_VALUES_BASE_URL}legendaries`;
export const RARES_ITEM_ENDPOINT = `${SUPREME_VALUES_BASE_URL}rares`;
export const UNCOMMONS_ITEM_ENDPOINT = `${SUPREME_VALUES_BASE_URL}uncommons`;
export const COMMONS_ITEM_ENDPOINT = `${SUPREME_VALUES_BASE_URL}commons`;
export const CHROMAS_ITEM_ENDPOINT = `${SUPREME_VALUES_BASE_URL}chromas`;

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
