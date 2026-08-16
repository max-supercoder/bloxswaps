// Lobby reads run in batches of this size. Each one is a live round trip through the bot service into
// an emulator, so the whole fleet at once would both queue behind itself and stack timeouts.
export const IMPERSONATOR_SCAN_CONCURRENCY = 4;

// Not polled: a scan costs one lobby read per live bot, so it runs when an operator asks for it and
// the answer is marked stale rather than refreshed behind their back.
export const IMPERSONATOR_SCAN_STALE_MS = 60_000;
