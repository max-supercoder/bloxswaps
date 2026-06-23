// If a giveaway draw attempt fails, try to draw  again 10 seconds later
export const GIVEAWAY_DRAW_JOB_BACKOFF_MS = 10 * 1000;

// Max number of giveaways returned in the public feed
export const GIVEAWAY_FEED_LIMIT = 50;

// Max number of recently-ended giveaways surfaced in the recent winners feed
export const RECENT_WINNERS_LIMIT = 10;
