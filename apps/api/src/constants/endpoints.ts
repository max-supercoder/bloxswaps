export const ROBLOX_USER_API_ROOT_ENDPOINT = 'https://users.roblox.com/v1/';

// POST this endpoint with an array of usernames in the body {usernames: [...]} to get details
export const ROBLOX_USERNAME_LOOKUP_ENDPOINT = ROBLOX_USER_API_ROOT_ENDPOINT + 'usernames/users';
