// Lobby reads run in batches of this size. Each one is a live round trip through the bot service into
// an emulator, so the whole fleet at once would both queue behind itself and stack timeouts.
export const IMPERSONATOR_SCAN_CONCURRENCY = 4;
