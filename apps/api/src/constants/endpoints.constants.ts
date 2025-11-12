
export const ROBLOX_USER_API_ROOT_ENDPOINT = 'https://users.roproxy.com/v1/';

// POST this endpoint with an array of usernames in the body {usernames: [...]} to get details
export const ROBLOX_USERNAME_LOOKUP_ENDPOINT = ROBLOX_USER_API_ROOT_ENDPOINT + 'usernames/users/';

// GET this endpoint with an :id URL parameter to get user details
export const ROBLOX_USER_ID_LOOKUP_ENDPOINT = ROBLOX_USER_API_ROOT_ENDPOINT + 'users/';

export const COSMIC_VALUES_API_ENDPOINT = 'https://mm2.cosmicvalues.gg/api/v1/values?limit=1000';
export const COSMIC_VALUES_REFERER = 'https://mm2.cosmicvalues.gg';
