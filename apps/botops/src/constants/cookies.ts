// Two cookies is the floor for a working rotation — under it a rejected cookie has nothing to fall
// back to. The fleet table and the Auth & cookies screen both read the same bot_cookie row count,
// so they flag the same bots.
export const MIN_COOKIE_ROTATION = 2;
