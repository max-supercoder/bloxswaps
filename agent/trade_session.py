"""Per-trade state that survives across ticks (spec §15).

The existing ``trade_flow.handle_trade_window`` runs its own loop for up to 60s,
so a whole trade happens inside one tick and the kill switch is unreachable.
This module holds that loop's state instead, so ``step`` observes one frame and
takes at most one action.

Mirrors the DB: one BotTrade leg == one trade window, with at most 4 distinct
items per side. ``TradeRole.APP`` items are the ones the bot offers.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum


class TradeState(str, Enum):
    IDLE = "idle"
    REQUESTING = "requesting"
    AWAITING_PARTNER = "awaiting_partner"
    WINDOW_OPEN = "window_open"
    LEG_BOUND = "leg_bound"
    OFFERING = "offering"
    AWAITING_USER = "awaiting_user"
    READY = "ready"
    ACCEPTED = "accepted"
    CONFIRMING = "confirming"
    DONE = "done"
    ABORTING = "aborting"


class CancelReason(str, Enum):
    """Subset of the DB TradeCancelReason the agent can itself determine."""

    DECLINED_IN_GAME = "DECLINED_IN_GAME"
    PLAYER_LEFT = "PLAYER_LEFT"
    BOT_TIMEOUT = "BOT_TIMEOUT"
    USER_MISSING_ITEMS = "USER_MISSING_ITEMS"
    BOT_MISSING_ITEMS = "BOT_MISSING_ITEMS"
    BOT_ITEMS_MISMATCHED = "BOT_ITEMS_MISMATCHED"


# One trade window holds four slots per side; a leg is built to fit exactly one.
MAX_SLOTS_PER_SIDE = 4

# Deadlines, seconds. LEG_BIND mirrors the Lua waitForBotTradeId 50 x 0.1s.
LEG_BIND_TIMEOUT_S = 5.0
PARTNER_TIMEOUT_S = 30.0
USER_ITEMS_TIMEOUT_S = 120.0
# Once this bot has committed, its items are locked in and the only outcomes are
# completion or the game closing the window. The partner may still be adding, so
# this is deliberately generous: aborting early does not un-commit anything.
CONFIRM_TIMEOUT_S = 180.0


@dataclass(frozen=True)
class ExpectedItem:
    """One TradeItem row, flattened to what the screen can verify."""

    in_game_name: str
    quantity: int


@dataclass
class TradeSession:
    """Everything a trade needs to survive between ticks.

    ``bot_trade_id`` is assigned by the backend after ``trade_started``; the bot
    must not offer anything before it arrives, so that no items move against a
    leg the backend has not acknowledged.
    """

    target_username: str
    app_items: tuple[ExpectedItem, ...]
    user_items: tuple[ExpectedItem, ...]

    state: TradeState = TradeState.IDLE
    bot_trade_id: int | None = None
    state_entered_at: float = 0.0
    offered: list[str] = field(default_factory=list)
    taps: list[tuple[int, int]] = field(default_factory=list)
    cancel_reason: CancelReason | None = None

    def __post_init__(self) -> None:
        for side, items in (("app", self.app_items), ("user", self.user_items)):
            if len(items) > MAX_SLOTS_PER_SIDE:
                raise ValueError(
                    f"{side} side has {len(items)} distinct items, "
                    f"window holds {MAX_SLOTS_PER_SIDE}"
                )

    def enter(self, state: TradeState, now: float) -> None:
        self.state = state
        self.state_entered_at = now

    def elapsed(self, now: float) -> float:
        return now - self.state_entered_at

    def abort(self, reason: CancelReason, now: float) -> None:
        self.cancel_reason = reason
        self.enter(TradeState.ABORTING, now)

    @property
    def remaining_app_items(self) -> tuple[ExpectedItem, ...]:
        return tuple(i for i in self.app_items if i.in_game_name not in self.offered)


def deadline_for(state: TradeState) -> float | None:
    """Seconds a state may sit before it is a failure. None means no deadline."""
    return {
        TradeState.AWAITING_PARTNER: PARTNER_TIMEOUT_S,
        TradeState.WINDOW_OPEN: LEG_BIND_TIMEOUT_S,
        TradeState.AWAITING_USER: USER_ITEMS_TIMEOUT_S,
        TradeState.READY: USER_ITEMS_TIMEOUT_S,
        TradeState.CONFIRMING: CONFIRM_TIMEOUT_S,
    }.get(state)


def timeout_reason(state: TradeState) -> CancelReason:
    """Which cancel reason a blown deadline in ``state`` maps to."""
    return {
        TradeState.AWAITING_PARTNER: CancelReason.PLAYER_LEFT,
        TradeState.WINDOW_OPEN: CancelReason.BOT_TIMEOUT,
        TradeState.AWAITING_USER: CancelReason.USER_MISSING_ITEMS,
        TradeState.READY: CancelReason.USER_MISSING_ITEMS,
        TradeState.CONFIRMING: CancelReason.BOT_TIMEOUT,
    }[state]
