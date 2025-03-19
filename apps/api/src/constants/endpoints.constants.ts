export const ROBLOX_USER_API_ROOT_ENDPOINT = 'https://users.roblox.com/v1/';

// POST this endpoint with an array of usernames in the body {usernames: [...]} to get details
export const ROBLOX_USERNAME_LOOKUP_ENDPOINT = ROBLOX_USER_API_ROOT_ENDPOINT + 'usernames/users/';

// GET this endpoint with an :id URL parameter to get user details
export const ROBLOX_USER_ID_LOOKUP_ENDPOINT = ROBLOX_USER_API_ROOT_ENDPOINT + 'users/';

export const ANCIENTS_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/ancients.html';
export const VINTAGES_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/vintages.html';
export const CHROMAS_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/chromas.html';
export const GODLIES_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/godlies.html';
export const LEGENDARIES_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/legendaries.html';
export const RARES_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/rares.html';
export const UNCOMMONS_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/uncommons.html';
export const COMMONS_ITEM_ENDPOINT = 'https://supremevaluelist.com/mm2/commons.html';

export const ITEM_ENDPOINTS = [
  ANCIENTS_ITEM_ENDPOINT,
  VINTAGES_ITEM_ENDPOINT,
  CHROMAS_ITEM_ENDPOINT,
  GODLIES_ITEM_ENDPOINT,
  LEGENDARIES_ITEM_ENDPOINT,
  RARES_ITEM_ENDPOINT,
  UNCOMMONS_ITEM_ENDPOINT,
  COMMONS_ITEM_ENDPOINT,
];
