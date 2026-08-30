"""Per-trade state that survives across ticks (spec §15).

Holding the state here is what lets ``step`` observe one frame and take at most
one action: a handler that looped until the trade finished ran a whole trade
inside one tick, which put the kill switch out of reach.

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
# How long a committed session tolerates ARE YOU SURE still being on screen
# before assuming its commit tap was swallowed and repeating it.
COMMIT_RETRY_S = 2.5
MAX_COMMIT_TAPS = 3

# A leg that owes NOTHING sends no add_items_to_trade, so there is nothing in
# flight to wait for. The old 8s grace bound every time, making the floor for a
# deposit leg 8.0s of doing nothing; kept non-zero only so a leg still binding
# gets a beat before the first report.
LEG_EMPTY_GRACE_S = 1.0
# A leg that owes items waits far longer: add_items_to_trade was measured
# arriving 12s after the window opened.
LEG_ITEMS_GRACE_S = 45.0
PARTNER_TIMEOUT_S = 30.0
# How long the screen must keep disagreeing with the state machine before the
# state machine gives way and goes BACKWARDS. Forwards is immediate; backwards
# is held because our own ACCEPT tap leaves a plain offer on screen for a frame
# or two before ARE YOU SURE paints, and reacting to that would bounce out of
# ACCEPTED and tap ACCEPT a second time.
STATE_DISAGREE_S = 1.5
# A hard cap on one open window, NOT reset by anything inside it: every other
# deadline restarts on a state change, so a partner accepting and un-accepting
# on a loop could hold the bot for as long as they cared to. Set above the
# backend's own trade timeout, so this is only the backstop.
WINDOW_TOTAL_S = 150.0
USER_ITEMS_TIMEOUT_S = 120.0
# Once committed, the only outcomes are completion or the game closing the
# window, and aborting early un-commits nothing - so this is generous.
CONFIRM_TIMEOUT_S = 180.0


@dataclass(frozen=True)
class ExpectedItem:
    """One TradeItem row, plus the ItemDetails columns a screen can see.

    A card shows a display name, a plate colour and a chip, never an in-game
    name; these are what turn one into the other, and they come from the API.
    """

    in_game_name: str
    quantity: int
    display_name: str | None = None
    rarity: str | None = None
    chroma: bool = False
    # 388 items share display name AND rarity AND chroma, differing only in
    # artwork, so none of those three can say which item a leg means.
    item_details_id: str | None = None
    # Catalogue render, for telling apart items the card cannot.
    image: str | None = None
    # Catalogue items indistinguishable from this one on screen, each with its
    # own render. Supplied by the API, which is the only side that can know.
    lookalikes: tuple = ()
    category: str = ""

    @property
    def label(self) -> str:
        """What this item's card reads. Most items name themselves."""
        return self.display_name or self.in_game_name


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
    # From the send_trade_request action. Cannot be read off a screen, and the
    # gateway rejects the events that carry it if it is absent.
    roblox_user_id: str = ""

    state: TradeState = TradeState.IDLE
    bot_trade_id: int | None = None
    state_entered_at: float = 0.0
    offered: list[str] = field(default_factory=list)
    # What this bot PUT IN, in the shape the offer is reported in. Each card was
    # proved against its lookalikes before tapping, so this side of the window
    # is known rather than deduced - and it is the only side that ever can be.
    deposited: list[dict] = field(default_factory=list)
    taps: list[tuple[int, int]] = field(default_factory=list)
    cancel_reason: CancelReason | None = None
    # The exact screen last sent up, and whether the API approved it. Approval
    # belongs to that screen: if the offers move afterwards it is void.
    reported_offers: dict | None = None
    # Tracked apart from the offers so a partner accepting an unchanged offer
    # still makes the last report stale.
    reported_partner_accepted: bool | None = None
    # What the API says this bot owes. None means it never SAID, which is not
    # zero: a leg owing nothing proceeds at once, a leg whose count never
    # arrived must wait. One caller (bot-socketio's operator path) sends none.
    expected_app_count: int | None = None
    accept_approved: bool = False
    # WHICH leg the API approved. An approval permits one irreversible tap for
    # one leg's offer, so it must carry that leg's id or the next leg inherits
    # it: with a bare flag the agent tapped ACCEPT and COMMIT for a leg the API
    # had never seen.
    approved_for_leg: int | None = None
    # The API told us to stop. Acted on at a tick boundary, never mid-tap.
    declined: bool = False
    # When the window first opened. The per-state clock restarts on every
    # transition; this one does not, so it can bound the whole visit.
    window_opened_at: float | None = None
    # When the screen first disagreed with `state`, cleared the moment they
    # agree again. Only a disagreement that PERSISTS moves the state backwards.
    disagreed_since: float | None = None
    # Whether the COMMIT tap has landed. Not derivable from ``state``: abort()
    # replaces the state with ABORTING, and this is what decides whether a
    # window may be tapped on the way out.
    has_committed: bool = False
    # Whether the ACCEPT tap has landed. Its own fact for the same reason
    # has_committed is: the screen can show a state this session never caused,
    # and only this separates "our tap landed" from "somebody else's window".
    has_accepted: bool = False
    # A cancel that arrived for a leg this session had not yet been told it
    # holds. Obeying it blind would close a DIFFERENT user's window; dropping it
    # holds this one open for the whole window cap after the API gave up on it.
    cancel_named_leg: int | None = None
    started_reported: bool = False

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
        if state is TradeState.WINDOW_OPEN and self.window_opened_at is None:
            self.window_opened_at = now
        if state is TradeState.ACCEPTED:
            self.has_accepted = True
        if state is TradeState.CONFIRMING:
            self.has_committed = True

    def window_elapsed(self, now: float) -> float:
        """Seconds this trade window has been open, whatever happened inside."""
        if self.window_opened_at is None:
            return 0.0
        return now - self.window_opened_at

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
        TradeState.AWAITING_USER: USER_ITEMS_TIMEOUT_S,
        TradeState.READY: USER_ITEMS_TIMEOUT_S,
        TradeState.ACCEPTED: USER_ITEMS_TIMEOUT_S,
        TradeState.CONFIRMING: CONFIRM_TIMEOUT_S,
    }.get(state)


def timeout_reason(state: TradeState) -> CancelReason:
    """Which cancel reason a blown deadline in ``state`` maps to."""
    return {
        TradeState.AWAITING_PARTNER: CancelReason.PLAYER_LEFT,
        TradeState.AWAITING_USER: CancelReason.USER_MISSING_ITEMS,
        TradeState.READY: CancelReason.USER_MISSING_ITEMS,
        # Nothing has moved: the commit prompt only appears once they accept.
        TradeState.ACCEPTED: CancelReason.USER_MISSING_ITEMS,
        TradeState.CONFIRMING: CancelReason.BOT_TIMEOUT,
    }[state]
