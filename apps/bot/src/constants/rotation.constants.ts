import { HANDOVER_STAGGER_MINUTES, SHIFT_HOURS } from "@bloxswaps/common";
import {
  HANDOVER_DRAIN_TIMEOUT_MS,
  HANDOVER_LOBBY_JOIN_TIMEOUT_MS,
  TRANSFER_SETTLE_TIMEOUT_MS,
} from "./handover.constants";

// How often the scheduler wakes to check whether any position's shift has elapsed. A boundary is
// only ever noticed on a tick, so this bounds how late a handover can start.
export const ROTATION_DEFAULT_TICK_SECONDS = 30;

// Shift length when BOT_SHIFT_LENGTH_MINUTES is unset — the production six hours. The fast test
// cadence is set through that env var, never here.
export const ROTATION_DEFAULT_SHIFT_MINUTES = SHIFT_HOURS * 60;

// Per-position offset so two positions never change identity in the same instant. Mirrors the
// design's staggered handover.
export const ROTATION_DEFAULT_STAGGER_MINUTES = HANDOVER_STAGGER_MINUTES;

// A provision job runs asynchronously on the host (it hands the clone + boot to a scheduled task),
// so the scheduler polls its status until it is ready or these bounds are hit.
export const ROTATION_PROVISION_POLL_MS = 5_000;
export const ROTATION_PROVISION_TIMEOUT_MS = 8 * 60_000;

// Enough distinct-type batches to cover any bot's inventory (four types per MM2 trade, so this is
// 48 distinct item types) — used only to bound the handover-wait budget below.
export const ROTATION_MAX_TRANSFER_BATCHES = 12;

// begin() returns a handover id immediately and then runs for minutes; the scheduler follows the
// row's outcome to know when the outgoing account is safe to retire. This MUST exceed the handover's
// own worst-case internal budget (drain + lobby join + every transfer) — a shorter wait would abandon
// a handover that is still legitimately moving inventory. Even so, the scheduler never advances a
// position off a wait that timed out while the row is still PENDING.
export const ROTATION_HANDOVER_POLL_MS = 3_000;
export const ROTATION_HANDOVER_TIMEOUT_MS =
  HANDOVER_DRAIN_TIMEOUT_MS +
  HANDOVER_LOBBY_JOIN_TIMEOUT_MS +
  ROTATION_MAX_TRANSFER_BATCHES * TRANSFER_SETTLE_TIMEOUT_MS +
  60_000;

// Serializes Delta-key pool claims across concurrently-swapping positions (pg_advisory_xact_lock),
// so two swaps can never draw the same free key. Any fixed application-wide constant works.
export const DELTA_KEY_POOL_ADVISORY_LOCK = 971_240_853;

// Where Delta reads its licence key on the device (confirmed on a live guest). The file holds the
// bare KEY_ string with no trailing newline, and Delta licences it against the device's android_id —
// so an account's key is written onto whatever clone has been fingerprinted with that account's id.
// Overridable via BOT_DELTA_KEY_FILE_PATH.
export const DELTA_LICENSE_FILE_PATH = "/sdcard/Delta/Internals/Cache/license";
