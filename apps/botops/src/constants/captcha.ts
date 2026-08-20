// NegTVN takes the cookie and both solves and redeems the challenge server-side, so nothing here
// ever holds a challenge id or a token. NEGTVN_BASE_URL overrides it.
export const NEGTVN_DEFAULT_BASE_URL = "https://negtvn.xyz";

// Job statuses NegTVN never moves off — anything else is still in flight. Copied from the captcha
// poller, which is the list proven against live jobs.
export const NEGTVN_TERMINAL_STATUSES: ReadonlySet<string> = new Set([
  "success",
  "success_no_captcha",
  "no_captcha",
  "failed",
  "dead",
  "cancelled",
  "error",
  "in_progress",
  "already_queued",
  "queue_blacklisted",
  "captcha_failed",
]);

// ...of which only these mean the account should now be clear
export const NEGTVN_CLEARED_STATUSES: ReadonlySet<string> = new Set([
  "success",
  "success_no_captcha",
  "no_captcha",
]);

// One poll is one NegTVN read. Nothing runs on our side between two of them, so this is also the
// pace the whole solve advances at.
export const CAPTCHA_SOLVE_POLL_INTERVAL_MS = 3_000;

// Redemption is async: a cleared account still answers with the challenge for a moment, so their
// success is re-probed this many times before the account is called clear.
export const CAPTCHA_CONFIRM_PROBES = 3;
export const CAPTCHA_CONFIRM_PROBE_DELAY_MS = 2_000;

// A NegTVN call that hangs would hang the operator's poll with it
export const NEGTVN_REQUEST_TIMEOUT_MS = 15_000;

// Every key the solve owns lives under this, so a flush of the read model leaves it alone
export const CAPTCHA_KEY_PREFIX = "botops:captcha:";
// A job settles in ~90s; the record outlives the slowest one by far so that a tab reopened later
// still gets an answer, and expires on its own because nothing else ever deletes it.
export const CAPTCHA_JOB_TTL_SECONDS = 30 * 60;
