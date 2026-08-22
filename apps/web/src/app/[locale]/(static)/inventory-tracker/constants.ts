import { env } from "@web/env.mts";

// Panels whose numbers are invented because the aggregate endpoints do not exist yet.
// Flip a flag off to hide that panel instead of showing placeholder data.
export const PREVIEW_LEADERBOARD = true;
export const PREVIEW_VALUE_HISTORY = true;
export const PREVIEW_PASSWORD_SHARING = true;

// Nothing on the User model separates a password-locked profile from a private one, so the
// lookup renders one or the other. Flip to true to preview the unlock form.
export const PREVIEW_LOCKED_INVENTORY = false;

// NEXT_PUBLIC_SITE_DOMAIN is a full URL; rows show the bare host so a path reads as a link
export const SITE_HOST = env.NEXT_PUBLIC_SITE_DOMAIN.replace(
  /^https?:\/\//,
  "",
);

// Tiles revealed per "load more" press in the item grids
export const ITEM_PAGE_SIZE = 30;

// Rows revealed per "load more" press in the owner and leaderboard lists
export const ROW_PAGE_SIZE = 6;

// The leaderboard only ever ranks this many players, and says so above the list
export const LEADERBOARD_TOP_COUNT = 100;
