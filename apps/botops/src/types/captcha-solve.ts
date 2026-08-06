import type { Bot, BotCookie } from "@bloxswaps/database";
import type { JoinProbe } from "@bloxswaps/roblox";

// A solve outlives any one request, so a start hands back the id the job is followed by. What it
// charged for rides along: a solve costs money, so the operator sees the balance it came out of.
export interface CaptchaSolveHandle {
  // NegTVN's own id, and the only handle a later poll has on the job
  jobId: string;
  // False when NegTVN refunded the job instead of running it. Null when it did not say.
  queued: boolean | null;
  // Balance left after the charge, in centipoints. Null when NegTVN quoted none.
  balanceCp: number | null;
}

export interface CaptchaSolve {
  jobId: CaptchaSolveHandle["jobId"];
  /**
   * `solved` is our own join probe coming back clean, never NegTVN calling it a success. `failed` is
   * the job ending without a solve — `status` says which ending. `not-solved` is NegTVN clearing the
   * job while the probe still could not get in, and `join` says whether that was the challenge again
   * or something else; that is a different outcome from `failed` and the two never collapse into one.
   */
  state: "running" | "solved" | "not-solved" | "failed";
  // NegTVN's own job status, verbatim. Null while they have reported none at all.
  status: string | null;
  // Their reason where they gave one — null is NegTVN saying nothing, not this console dropping it
  detail: string | null;
  // The confirming probe. Null while the job runs: nothing has been asked of Roblox yet.
  join: JoinProbe | null;
}

// What a settled job came to. A job in flight has no outcome, which is why `running` is not one.
export type CaptchaSolveOutcome = Omit<CaptchaSolve, "jobId" | "state"> & {
  state: Exclude<CaptchaSolve["state"], "running">;
};

// Kept in Redis under the job id for as long as the job can be polled, so a poll cannot be pointed
// at another bot's job by editing the URL. The cookie itself is never written here.
export interface CaptchaSolveJob {
  botId: Bot["id"];
  cookieId: BotCookie["id"];
  // Epoch millis, like every other reading in the console
  startedAt: number;
  // Written once the job settles — the confirming probe costs live Roblox calls, so it runs once
  // rather than on every poll that follows
  outcome: CaptchaSolveOutcome | null;
}
