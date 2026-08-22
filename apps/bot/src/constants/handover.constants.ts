import { MIN_MS } from "@bloxswaps/common";
import { BotCycleState } from "@bloxswaps/database";

// Cycle states in which a bot keeps its socket and stays driveable but must NOT be allocated new
// trades: it is warming into a shift, draining one, or moving its inventory to its successor.
// Bot.enabled is not usable for this — it drops the bot from the socket manager and the start/check
// loops, i.e. the very machinery a handover needs to drive the bot.
export const OFF_ROTATION_CYCLE_STATES = [
  BotCycleState.WARMING,
  BotCycleState.DRAINING,
  BotCycleState.HANDING_OVER,
  BotCycleState.RETIRING,
];

// MM2 fits four distinct item types per side of a trade, so a handover moves the outgoing bot's
// inventory in batches of this many stacks — mirrors apps/api item-counts-check.step.ts. Quantity
// per stack is unbounded, so only the number of distinct types decides the batch count.
export const TRANSFER_ITEM_TYPES_PER_TRADE = 4;

// How long the outgoing and incoming bots have to finish every leg they already hold. Above the
// 15-minute trade validity would mean a stuck leg blocks a shift change forever, below the 120s
// in-game trade cap would abandon legs a user is actively completing.
export const HANDOVER_DRAIN_TIMEOUT_MS = 5 * MIN_MS;
export const HANDOVER_DRAIN_POLL_MS = 5 * 1000;

// The outgoing bot relaunches Roblox into the incoming bot's link code, so this has to cover a cold
// app start plus the join — the reconnect loop's own budget is 3 minutes.
export const HANDOVER_LOBBY_JOIN_TIMEOUT_MS = 4 * MIN_MS;
export const HANDOVER_LOBBY_POLL_MS = 5 * 1000;

// One in-game transfer: trade request, auto-accept, four OfferItem fires, both accepts. Generous
// because a missed window costs the whole handover, and the loop below is bounded by it.
export const TRANSFER_SETTLE_TIMEOUT_MS = 90 * 1000;

// The default gun and knife MM2 hands every account. They are untradeable and present in every
// inventory, so a handover must never try to move them — offering an untradeable item declines the
// whole in-game trade. Matched on the in-game name the inventory snapshot carries.
export const UNTRADEABLE_ITEM_NAMES = new Set(["DefaultGun", "DefaultKnife"]);
