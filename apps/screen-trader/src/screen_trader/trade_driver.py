"""One tick of a trade: observe a frame, take at most one action.

The agent reports and acts; the API decides whether an offer is acceptable. What
the agent owns is the transform: the API matches items by in-game name, a card
shows a display name, a plate colour and a rainbow chip.

Two things the game does: ACCEPT is a two-stage confirm on each side, so the
second tap commits and cannot be undone; and items are not received until
claimed, one modal per item, after the window closes.
"""


from __future__ import annotations

import logging

from dataclasses import dataclass, field

import numpy as np

from screen_trader.clock import Clock, SystemClock
from screen_trader.evidence import Evidence
from screen_trader.inventory_grid import add_plan
from screen_trader.item_match import normalize, score
from screen_trader.lobby_flow import claim_all, detect_request_pending
from screen_trader.settlement import SettlementJournal
from screen_trader.trade_flow import detect_trade_window, detect_trade_window_open
from screen_trader.trade_plan import PlanItem, best_match
from screen_trader.trade_session import (
    COMMIT_RETRY_S,
    MAX_COMMIT_TAPS,
    CONFIRM_TIMEOUT_S,
    LEG_EMPTY_GRACE_S,
    LEG_ITEMS_GRACE_S,
    STATE_DISAGREE_S,
    WINDOW_TOTAL_S,
    CancelReason,
    ExpectedItem,
    TradeSession,
    TradeState,
    deadline_for,
    timeout_reason,
)
from screen_trader.trade_window import (
    ACCEPTED_BANNER,
    BADGE_H,
    BADGE_W,
    SLOTS_PER_SIDE,
    label_box,
    rarity_from_plate,
    partner_on_screen,
    read_offer,
    same_player,
    side_has_accepted,
    SLOT_H,
    SLOT_W,
    slot_box,
    slot_is_chroma,
)

logger = logging.getLogger(__name__)

# Where the quantity badge sits on an OFFER slot, so the artwork matcher does not
# read those pixels as artwork. In REFERENCE units like every box in
# trade_window, so it has to be scaled to the crop it is masking (offer_badge).
OFFER_BADGE = (BADGE_W, BADGE_H)


def offer_badge(crop) -> tuple[int, int]:
    """OFFER_BADGE scaled to the crop actually being read."""
    height, width = crop.shape[:2]
    return (
        max(1, round(BADGE_W * width / SLOT_W)),
        max(1, round(BADGE_H * height / SLOT_H)),
    )

# How long a slot may stay unidentifiable before the leg is called off by name.
# Long enough to outlast a card animating in, or a partner putting the wrong card
# down and taking it back. Short enough not to spend the whole 75-90s
# BOT_TIMEOUT, which blames the user for being slow.
UNREADABLE_GRACE_S = 20.0

# Watching for the confirm prompt rather than waiting a tick for it: a poll is
# ~15ms against the 250ms tick it replaces.
CONFIRM_POLL_S = 0.05
CONFIRM_POLLS = 8

# What an unidentified slot is reported as. NOT its raw on-card label: the API
# matches identity on this field, and for 35 of the 152 colliding groups one
# member's in-game name IS the label the card prints (`Santa2017` and `Santa`
# both read "Santa"), so the label turns a refusal into a confident wrong
# identification. No catalogue name contains a colon, so nothing can match this.
UNIDENTIFIED = "unidentified:"

# One side of a trade, in the shape TradeItemSchema takes.
Side = list[dict]
Observation = dict[str, Side]


def candidates_for(session) -> tuple[ExpectedItem, ...]:
    """The leg's items, each named ONCE.

    A leg can name the same item on both sides - a swap produces exactly that -
    and two entries for one item is not two candidates: the ranker sees a field
    whose top two share a render, calls them the same picture, and refuses.
    """
    seen: set[str] = set()
    out: list[ExpectedItem] = []
    for item in (*session.app_items, *session.user_items):
        key = item.item_details_id or item.in_game_name
        if key in seen:
            continue
        seen.add(key)
        out.append(item)
    return tuple(out)


def plan_item(expected: ExpectedItem) -> PlanItem:
    """The leg item as the inventory grid and the card reader see it."""
    return PlanItem(
        expected.label,
        expected.quantity,
        expected.rarity,
        expected.chroma,
        image=expected.image,
        lookalikes=expected.lookalikes,
        category=expected.category or "",
        item_id=expected.item_details_id or expected.in_game_name,
    )


@dataclass(frozen=True)
class _Rival:
    """A catalogue lookalike, in the shape the artwork ranker takes."""

    in_game_name: str
    image: str


# Which states a screen-driven jump may start from, and what this session must
# already have DONE for the jump to describe it. The predecessor alone is not
# enough: a window that merely LOOKS like a confirm prompt would otherwise walk
# an unapproved session into CONFIRMING, which sets has_committed and so disables
# every exit and deadline, then claims the payout for an offer the API never
# judged. Nothing is lost by also requiring the tap: both taps set their state as
# they land, so the screen only ever confirms what this session knows it did.
_CAME_FROM = {
    TradeState.ACCEPTED: (TradeState.WINDOW_OPEN, TradeState.READY),
    TradeState.CONFIRMING: (TradeState.ACCEPTED,),
}
#
# Both ask for has_accepted rather than has_committed: a window reading CANCEL
# says our commit landed, and believing that is how a swallowed commit is
# recovered - but only from a session that was in the middle of committing.
_REQUIRES = {
    TradeState.ACCEPTED: "has_accepted",
    TradeState.CONFIRMING: "has_accepted",
}


# What a name has to score when it is the ONLY evidence there is: no rival to
# confuse this item with, and no render to look at. 11 catalogue items have no
# picture at all, and refusing every one would make them untradeable.
UNGUARDED_NAME_MATCH = 0.95

# Closing a window on the way out is a one-shot - the runner drops the session on
# the next tick - so the tap is confirmed like every other, ~1.2s per attempt.
CLOSE_ATTEMPTS = 3
CLOSE_CONFIRM_TRIES = 8
CLOSE_CONFIRM_S = 0.15


def _looks_like_itself(
    item: ExpectedItem, crop: np.ndarray | None, banner: bool
) -> bool:
    """Whether the card looks like ``item``, with nothing to rank it against.

    A one-candidate field has no runner-up, so MIN_FIT alone decides - which is
    the question here: not "which of these is it" but "is it this at all".
    """
    if crop is None or not item.image:
        logger.info("unguarded_uncheckable item=%s", item.in_game_name)
        return False

    from screen_trader.artwork import forced_choice

    winner, fit, reason = forced_choice(
        crop, [item], offer_badge(crop), ACCEPTED_BANNER if banner else None
    )
    if winner is item:
        return True
    logger.info(
        "unguarded_rejected slot does not look like %s (%s, %.3f)",
        item.in_game_name,
        reason or "poor_fit",
        fit,
    )
    return False


def _beats_lookalikes(
    item: ExpectedItem,
    crop: np.ndarray | None,
    banner: bool = False,
    label: str = "",
) -> bool:
    """Whether the artwork agrees the slot is ``item`` and not a lookalike."""
    rivals = [
        _Rival(str(row.get("itemDetailsId", "?")), str(row.get("image", "")))
        for row in item.lookalikes
        if row.get("image")
    ]
    if item.lookalikes and not rivals:
        # Lookalikes were named and none carry a render, so the ranking that
        # would separate them cannot be run. Falling through to the unguarded
        # branch below would name the item on its label alone precisely when
        # something else is known to print the same card.
        logger.info(
            "lookalike_unrenderable item=%s named=%d",
            item.in_game_name,
            len(item.lookalikes),
        )
        return False
    if not rivals:
        # No ranking to do, but "no rival" is not "no check": the name only had
        # to score 0.72 and the picture has not been consulted. A name cannot
        # stand alone where there is a picture - the label is OCR'd as fragments
        # and joined, so a card can hand back a SHORTER name that is exactly some
        # other item's (`Sparkle10` read as `Sparkle1` scores 1.000). With no
        # picture the name is the only evidence in existence.
        if crop is None or not item.image:
            return score(label, item.label) >= UNGUARDED_NAME_MATCH
        return _looks_like_itself(item, crop, banner)
    if crop is None or not item.image:
        logger.info(
            "lookalike_uncheckable item=%s rivals=%d", item.in_game_name, len(rivals)
        )
        return False

    from screen_trader.artwork import forced_choice

    winner, margin, reason = forced_choice(
        crop, [item, *rivals], offer_badge(crop), ACCEPTED_BANNER if banner else None
    )
    if winner is item:
        return True
    logger.info(
        "lookalike_rejected slot did not match %s (won by %s, margin %.3f, %s)",
        item.in_game_name,
        getattr(winner, "in_game_name", None),
        margin,
        reason or "outranked",
    )
    return False


def resolve(
    label: str,
    *,
    rarity: str | None,
    chroma: bool,
    expected: tuple[ExpectedItem, ...],
    crop: np.ndarray | None = None,
    banner: bool = False,
) -> ExpectedItem | None:
    """Which leg item this card is, or None when it cannot be told.

    ``crop`` is the slot's artwork, consulted ONLY when the written gates (name,
    rarity, chroma) leave more than one leg item standing - `Stickers_G_2025` is
    a Gun and `Summer_Stickers_K_2023` a Knife, both printing "Stickers" on a
    grey plate, and type is not drawn anywhere. The ranking is between THESE
    candidates only; open-set, the artwork picks the wrong item outright.
    """
    from screen_trader.trade_plan import matches

    pairs = [(plan_item(item), item) for item in expected]
    picked = best_match(
        label, [p for p, _ in pairs], card_is_chroma=chroma, card_rarity=rarity
    )
    if picked is not None:
        chosen = next(item for plan, item in pairs if plan is picked)
        # One candidate is not proof: the leg may name a single item while the
        # CATALOGUE holds others that read identically. Measured live, a leg for
        # Stickers_G_2025 (Gun) was settled with Summer_Stickers_K_2023 (Knife).
        if not _beats_lookalikes(chosen, crop, banner, label):
            return None
        return chosen

    viable = [
        item
        for plan, item in pairs
        if matches(label, plan, card_is_chroma=chroma, card_rarity=rarity)
    ]
    if len(viable) < 2 or crop is None:
        return None

    from screen_trader.artwork import forced_choice

    winner, margin, reason = forced_choice(
        crop, viable, offer_badge(crop), ACCEPTED_BANNER if banner else None
    )
    if winner is None:
        logger.info(
            "artwork_undecided label=%r reason=%s margin=%.3f among %s",
            label,
            reason,
            margin,
            [i.in_game_name for i in viable],
        )
        return None
    # Winning inside the LEG is not the same as being that item: the catalogue
    # group behind those rows can be twenty, two of which are the SAME PICTURE,
    # and the twin gate has nothing to fire on when only one is in the field.
    # Measured: `StickersT2025` was named `StickersX25` at margin 0.715.
    if not _beats_lookalikes(winner, crop, banner, label):
        logger.info(
            "artwork_undecided label=%r reason=lookalike_outside_the_leg won=%s",
            label,
            winner.in_game_name,
        )
        return None
    logger.info(
        "artwork_resolved label=%r -> %s margin=%.3f over %s",
        label,
        winner.in_game_name,
        margin,
        [i.in_game_name for i in viable if i is not winner],
    )
    return winner


@dataclass
class TickOutcome:
    """What one tick did, and what the backend should be told."""

    state: TradeState
    action: str = "observe"
    detail: str = ""
    events: list[tuple[str, dict]] = field(default_factory=list)
    taps: list[tuple[int, int]] = field(default_factory=list)

    def event(self, name: str, **data) -> None:
        # An absent value and a null are not the same to the gateway: a null
        # fails validation, which drops the whole frame silently.
        self.events.append((name, {k: v for k, v in data.items() if v is not None}))


class TradeDriver:
    """Drives one trade. ``step`` is the whole interface."""

    def __init__(
        self,
        session: TradeSession,
        *,
        clock: Clock | None = None,
        tab: str = "weapons",
        evidence: Evidence | None = None,
        journal: SettlementJournal | None = None,
    ) -> None:
        self.session = session
        self.clock = clock or SystemClock()
        # Frames kept for a human to check afterwards. Nothing else in the
        # system ever sees this trade.
        self.evidence = evidence
        # The durable witness that this leg's items moved. None only in tests
        # that never reach a commit - a live trade without one cannot commit.
        self.journal = journal
        # Which inventory tab the leg's items live on. The selection sticks
        # between trades, so it is asserted every time rather than assumed.
        self.tab = tab
        # Bounded: a commit that keeps not landing is a broken screen, not a
        # reason to keep tapping a button that moves items.
        self.commit_taps = 0
        # When a slot first became unidentifiable, and which side it was on.
        # Without this the leg sits until the 75-90s trade timeout and is
        # recorded as BOT_TIMEOUT, which blames the user for a decision the agent
        # made in under a second.
        self._unreadable_since: float | None = None
        self._unreadable_side: str | None = None

    def step(self, driver, reader, frame: np.ndarray | None = None) -> TickOutcome:
        session = self.session
        now = self.clock.now()
        if frame is None:
            frame = driver.screenshot()

        # Read the screen and bring the state into line with it BEFORE anything
        # below looks at that state: the deadline checked, the handler run and
        # the state reported all have to be the one the window agrees with, not
        # the one we were in when the tick began.
        self._reconcile(detect_trade_window(frame), now)

        out = TickOutcome(state=session.state)

        # Once committed, NOTHING diverts this session away from _in_confirming.
        # When the exits below fired first, _leave answered "too late to leave"
        # without changing state and the handler was never reached again: no
        # claim, no trade_completed, and a session that never cleared.
        committed = session.has_committed

        if session.declined and not committed:
            return self._leave(driver, frame, out, now, reader=reader)

        if session.window_elapsed(now) > WINDOW_TOTAL_S and not committed:
            # Bounded from when the window OPENED: every per-state deadline
            # restarts on a transition, so a partner toggling their acceptance
            # resets the clock and holds the bot for as long as they like.
            logger.info(
                "window_held_too_long state=%s for %.0fs",
                session.state.value,
                session.window_elapsed(now),
            )
            return self._leave(
                driver, frame, out, now, CancelReason.BOT_TIMEOUT, reader=reader
            )

        deadline = deadline_for(session.state)
        if deadline is not None and session.elapsed(now) > deadline and not committed:
            # Same exit as a decline: a timed-out trade that leaves its window
            # open blocks the leaderboard for every trade after it.
            return self._leave(
                driver, frame, out, now, timeout_reason(session.state), reader=reader
            )

        handler = getattr(self, "_in_" + session.state.value, None)
        if handler is None:
            return out
        result = handler(driver, reader, frame, out, now)

        # Giving up on a trade has to CLOSE the trade, not just stop thinking
        # about it. abort() only moves the state to ABORTING, and the runner
        # drops the session as soon as it sees it - so an abort that does not tap
        # leaves the window wide open with nothing left that could ever close it,
        # and the bot cannot be given anything else.
        if self.session.state is TradeState.ABORTING:
            self._close_open_window(driver, reader, result)
        return result

    def _close_open_window(self, driver, reader, out: TickOutcome) -> None:
        """Tap DECLINE if a window is still up, on the way out of a trade.

        Read fresh: the handler that just aborted may itself have tapped, and a
        frame from the start of the tick would send this at a window that has
        already gone.
        """
        if self.session.has_committed:
            # Past the commit the items may already have moved, and a decline
            # then deallocates the leg out from under them. _in_confirming has
            # its own timeout that aborts, so a committed session DOES reach here.
            logger.info("abort_left_window_open committed reason=%s", self.session.cancel_reason)
            return

        frame = driver.screenshot()
        kind = detect_trade_window(frame)
        if kind is None:
            return
        if kind == "bot_accepted":
            # CANCEL in the ACCEPT box: this bot's commit has landed. Whatever
            # this session believes, the screen is the one that watched the tap.
            logger.info("abort_left_window_open screen says this side committed")
            return

        # Same guard as every other decline: closing is bot-scoped, so a window
        # that positively belongs to somebody else is left alone.
        seen = partner_on_screen(frame, reader) if reader is not None else ""
        if seen and not same_player(seen, self.session.target_username):
            logger.info(
                "abort_decline_withheld window belongs to %r, not %r",
                seen,
                self.session.target_username,
            )
            return

        # Tapped, then CHECKED, then tapped again. The runner drops this session
        # on the very next tick, so there is no second chance: a swallowed
        # decline leaves the window up with nothing left that could close it, and
        # it covers the leaderboard every later request is sent from.
        for attempt in range(CLOSE_ATTEMPTS):
            button = self._decline_button(frame)
            if button is None:
                logger.info("abort_left_window_open decline_button_not_located")
                return
            driver.tap(*button.center)
            out.taps = [*out.taps, button.center]
            for _ in range(CLOSE_CONFIRM_TRIES):
                self.clock.sleep(CLOSE_CONFIRM_S)
                frame = driver.screenshot()
                if detect_trade_window(frame) is None:
                    logger.info(
                        "abort_closed_window reason=%s attempt=%d",
                        self.session.cancel_reason,
                        attempt + 1,
                    )
                    return
            logger.info("abort_decline_did_not_land attempt=%d", attempt + 1)
        logger.info(
            "abort_left_window_open decline never landed reason=%s",
            self.session.cancel_reason,
        )

    def _state_on_screen(self, kind: str) -> TradeState | None:
        """What the window says about OUR side, or None if it says nothing.

        The button is the tell: ARE YOU SURE once we have accepted, CANCEL once
        our commit has landed. A plain ACCEPT means only "not accepted" and
        cannot separate WINDOW_OPEN from READY, so the screen is given no say
        between them - and WINDOW_OPEN is where the leg binds.

        Only `filled_ready` is a button that was READ. `filled_cooldown` is
        returned when the button could not be located at all, and `open` is what
        a CANCEL frame degrades to when its template misses - the one frame that
        means we have ALREADY accepted. Reading either as "not accepted" is
        naming a state nothing saw.
        """
        if kind == "confirm":
            return TradeState.ACCEPTED
        if kind == "bot_accepted":
            return TradeState.CONFIRMING
        if kind == "filled_ready":
            return TradeState.READY
        return None

    def _reconcile(self, kind: str | None, now: float) -> None:
        """Make the state follow the screen, rather than the screen follow it.

        A trade does not only run forwards: a partner can take an acceptance
        back, and a machine that only ever advances then waits for a prompt that
        can no longer appear.

        Two things are left alone. A COMMITTED trade never reverses - past that
        tap the items may already have moved. And a window that has not yet
        reported itself is not hurried out of WINDOW_OPEN, because that is where
        the leg is bound.
        """
        session = self.session
        if kind is None or session.state is TradeState.CONFIRMING:
            session.disagreed_since = None
            return

        seen = self._state_on_screen(kind)
        if seen is None or seen is session.state:
            session.disagreed_since = None
            return

        # Only our own accept and commit are legible on screen, so those are the
        # only transitions it may drive.
        if seen is TradeState.READY and session.state is not TradeState.ACCEPTED:
            session.disagreed_since = None
            return
        if seen in (TradeState.ACCEPTED, TradeState.CONFIRMING):
            # A jump has to name a state it could plausibly have come FROM.
            # Without that, `bot_accepted` on a stale window walked an IDLE or
            # REQUESTING session straight into CONFIRMING, which has no approval
            # gate at all: it claims the payout for an offer never made.
            if session.state not in _CAME_FROM[seen]:
                session.disagreed_since = None
                return
            if not getattr(session, _REQUIRES[seen]):
                logger.info(
                    "state_not_ours screen=%s but this session never %s",
                    kind,
                    _REQUIRES[seen].replace("has_", ""),
                )
                session.disagreed_since = None
                return
            if session.state is TradeState.WINDOW_OPEN and not session.started_reported:
                session.disagreed_since = None
                return
            session.disagreed_since = None
            session.enter(seen, now)
            return

        # Backwards: our accept is gone from the window. Held briefly, because
        # our own tap leaves a plain offer on screen for a frame or two before
        # ARE YOU SURE paints.
        if session.disagreed_since is None:
            session.disagreed_since = now
            return
        if now - session.disagreed_since < STATE_DISAGREE_S:
            return

        # Gone backwards and stayed there. Whatever the API approved, it
        # approved a screen that no longer exists, so the offer has to be
        # re-read and re-judged before anything is tapped again.
        logger.info("state_followed_screen from=accepted to=ready window=%s", kind)
        session.disagreed_since = None
        session.accept_approved = False
        # And the report with it. _in_ready only asks the API again when what it
        # sees differs from what it last SENT, so leaving the old report behind
        # deadlocks an unchanged window - which is what a swallowed ACCEPT tap,
        # the commonest trigger, leaves behind.
        session.reported_offers = None
        session.reported_partner_accepted = None
        session.enter(TradeState.READY, now)

    # ------------------------------------------------------------------ states

    def _in_requesting(self, driver, reader, frame, out, now) -> TickOutcome:
        """Waiting for the partner to answer the request we sent."""
        if detect_trade_window_open(frame):
            self.session.enter(TradeState.WINDOW_OPEN, now)
            out.state, out.action, out.detail = (
                self.session.state,
                "opened",
                "window_open",
            )
            return out

        if detect_request_pending(frame) is None:
            # The pending panel is gone and no window opened: declined, or it
            # expired. The screen cannot say which.
            self.session.abort(CancelReason.DECLINED_IN_GAME, now)
            out.state, out.action, out.detail = (
                self.session.state,
                "abort",
                "request_no_longer_pending",
            )
            out.event(
            "trade_cancelled",
            botTradeId=self.session.bot_trade_id,
            reason=CancelReason.DECLINED_IN_GAME.value,
        )
        return out

    def _in_window_open(self, driver, reader, frame, out, now) -> TickOutcome:
        """Window is up. Put the leg's items in, then report what landed."""
        if detect_trade_window(frame) is None:
            return self._window_vanished(out, now)

        if not self.session.started_reported:
            # The API binds the leg on this event and keeps re-requesting the
            # trade until it arrives, so it is emitted on entering the window
            # rather than on the one path that happens to notice it open.
            self.session.started_reported = True
            out.event(
                "trade_started",
                userId=self.session.roblox_user_id,
                username=self.session.target_username,
                gameData={},
            )

        plan = [plan_item(item) for item in self.session.remaining_app_items]
        if not plan:
            # The leg arrives as an add_items_to_trade action AFTER the window
            # is reported open, so an empty plan here usually means it is still
            # in flight; a leg where the bot gives nothing never sends one at
            # all. The API says up front how many items this bot owes, so the
            # wait below is bounded by that rather than guessed.
            owed = self.session.expected_app_count
            # Only a stated ZERO is allowed to hurry. An unstated count is not
            # zero: it is an answer that has not arrived.
            grace = LEG_EMPTY_GRACE_S if owed == 0 else LEG_ITEMS_GRACE_S
            if self.session.elapsed(now) < grace:
                out.detail = f"waiting for the leg (owes {owed})"
                return out
            if owed != 0:
                # None as well as a positive count: `if owed:` treated "the API
                # never said" like "the API said zero", and reported an EMPTY
                # offer as final.
                self.session.abort(CancelReason.BOT_MISSING_ITEMS, now)
                out.state, out.action, out.detail = (
                    self.session.state,
                    "abort",
                    f"leg never arrived; {owed} item(s) owed",
                )
                out.event(
                    "trade_cancelled",
                    botTradeId=self.session.bot_trade_id,
                    reason=CancelReason.BOT_MISSING_ITEMS.value,
                )
                return out
            self.session.enter(TradeState.READY, now)
            out.state, out.detail = self.session.state, "nothing_to_offer"
            return out

        if plan:
            try:
                added = add_plan(driver, reader, plan, clock=self.clock, tab=self.tab)
            except Exception as exc:
                self.session.abort(CancelReason.BOT_MISSING_ITEMS, now)
                out.state, out.action, out.detail = self.session.state, "abort", str(exc)
                out.event(
                    "trade_cancelled",
                    botTradeId=self.session.bot_trade_id,
                    reason=CancelReason.BOT_MISSING_ITEMS.value,
                )
                return out
            # add_plan answers by plan key, which is this item's identity, so
            # what went in is known exactly rather than read off the card.
            by_key = {
                plan_item(item).key: item
                for item in self.session.remaining_app_items
            }
            for key, count in added.items():
                item = by_key.get(key)
                if item is None:
                    continue
                self.session.offered.append(item.in_game_name)
                self.session.deposited.append(
                    {
                        "name": item.in_game_name,
                        "quantity": count,
                        "category": item.category or "",
                    }
                )
            out.action, out.detail = "offer", f"added {added}"
            frame = driver.screenshot()

        self.session.enter(TradeState.READY, now)
        out.state = self.session.state
        observed = self._observe(frame, reader)
        if observed is not None:
            out.event(
                "trade_updated",
                botTradeId=self.session.bot_trade_id,
                userId=self.session.roblox_user_id,
                **observed,
            )
        return out

    def _in_ready(self, driver, reader, frame, out, now) -> TickOutcome:
        """Report both offers, and tap ACCEPT only once the API has approved."""
        if self.session.remaining_app_items:
            # More of the leg arrived after this side was already filled.
            self.session.enter(TradeState.WINDOW_OPEN, now)
            out.state, out.detail = self.session.state, "more items to add"
            return out

        kind = detect_trade_window(frame)
        if kind is None:
            return self._window_vanished(out, now)

        # The button gates the TAP, not the report. Returning here without
        # reporting left the API blind while the accept cooldown ran - and
        # `filled_cooldown` is also what the classifier returns when the button
        # could not be located, so a trade sat 60s in silence and died
        # BOT_TIMEOUT. Reporting through the cooldown is also faster: the yes is
        # already in hand when the button turns green.
        observed = self._observe(frame, reader)
        if observed is None:
            out.detail = "a slot holds something that cannot be read"
            return out

        stuck = self._unreadable_too_long(now)
        if stuck is not None:
            # Reporting this slot under its raw label can never be approved, so
            # waiting only spends the bot's timeout on the same refusal.
            logger.info(
                "slot_unreadable_giving_up side=%s reason=%s",
                self._unreadable_side,
                stuck.value,
            )
            self.session.abort(stuck, now)
            out.state, out.action, out.detail = (
                self.session.state,
                "abort",
                f"a {self._unreadable_side} slot could not be identified",
            )
            out.event(
                "trade_cancelled",
                botTradeId=self.session.bot_trade_id,
                reason=stuck.value,
            )
            return out

        if self.session.bot_trade_id is None:
            # The API binds the leg on trade_started and answers with the id.
            # Reporting before that arrives sends a null the gateway rejects
            # outright, and the offer never gets judged at all.
            out.detail = "waiting for the leg to be bound"
            return out

        # Whether the partner has accepted is an observation like any other, so
        # it is reported rather than acted on. It has to be part of what makes a
        # report stale, or a partner accepting an unchanged offer would ask the
        # API nothing.
        partner_accepted = side_has_accepted(frame, "partner")

        stale = (
            observed != self.session.reported_offers
            or partner_accepted != self.session.reported_partner_accepted
        )
        if stale:
            # Either nothing has been reported yet, or the screen moved since.
            # Both are the same thing: the API has not judged what is there now.
            self.session.reported_offers = observed
            self.session.reported_partner_accepted = partner_accepted
            self.session.accept_approved = False
            out.action, out.detail = (
                "report",
                f"awaiting approval (partner_accepted={partner_accepted})",
            )
            out.event(
                "trade_accept_requested",
                botTradeId=self.session.bot_trade_id,
                userId=self.session.roblox_user_id,
                tradeItems=observed,
                partnerAccepted=partner_accepted,
            )
            return out

        if not self._approved_for_this_leg():
            # Whether the partner has accepted decides whether the API will ever
            # approve, so a held trade that times out is unreadable without it.
            out.detail = f"awaiting approval (partner_accepted={partner_accepted})"
            return out

        if kind != "filled_ready":
            # Approved, but the button is not offering itself yet: the accept
            # cooldown is still running, or it could not be located on this
            # frame. Either way there is nothing to tap, and the approval keeps.
            out.detail = f"approved, waiting for the button ({kind})"
            return out

        button = self._accept_button(frame)
        if button is None:
            out.detail = "accept_button_not_located"
            return out

        driver.tap(*button.center)
        self.session.enter(TradeState.ACCEPTED, now)
        out.state, out.action, out.detail = (
            self.session.state,
            "accept",
            "tapped_accept",
        )
        out.taps = [button.center]

        # ARE YOU SURE replaces the button we just tapped, usually within a
        # frame or two, and handing the tick back would freeze the offer for a
        # full 250ms poll with the partner free to change their mind. So it is
        # watched instead of waited out, and the SAME committing path re-runs
        # every guard it carries on a FRESH frame, none skipped for speed.
        for _ in range(CONFIRM_POLLS):
            self.clock.sleep(CONFIRM_POLL_S)
            fresh = driver.screenshot()
            if detect_trade_window(fresh) == "confirm":
                return self._in_accepted(
                    driver, reader, fresh, out, self.clock.now()
                )
        return out

    def _approved_for_this_leg(self) -> bool:
        """Whether the API's yes was for the leg this session is bound to NOW.

        An approval is permission for one irreversible tap on one leg's offer.
        Held as a bare flag it survived the leg being re-bound underneath it,
        shipping the previous leg's window as this one's settlement.
        """
        session = self.session
        return session.accept_approved and session.approved_for_leg == session.bot_trade_id

    def _in_accepted(self, driver, reader, frame, out, now) -> TickOutcome:
        """Our button should now read ARE YOU SURE. The next tap COMMITS."""
        kind = detect_trade_window(frame)
        if kind is None:
            return self._window_vanished(out, now)

        if kind == "bot_accepted":
            # Committed already — an earlier tap landed, or the agent restarted.
            self.session.enter(TradeState.CONFIRMING, now)
            out.state, out.detail = self.session.state, "already_committed"
            return out

        if kind != "confirm":
            # Not the confirm prompt yet. If the window has genuinely gone back
            # to a plain offer, _reconcile returns this session to READY on a
            # later tick and the offer is re-read and re-judged there.
            out.detail = f"expected confirm, screen says {kind}"
            return out

        observed = self._observe(frame, reader)
        if observed is None:
            out.detail = "a slot holds something that cannot be read"
            return out
        if observed != self.session.reported_offers:
            # The approval was for a different screen, and this tap is final.
            self.session.abort(CancelReason.BOT_ITEMS_MISMATCHED, now)
            out.state, out.action, out.detail = (
                self.session.state,
                "abort",
                "offers changed since approval",
            )
            out.event(
                "trade_cancelled",
                botTradeId=self.session.bot_trade_id,
                reason=CancelReason.BOT_ITEMS_MISMATCHED.value,
            )
            return out

        button = self._confirm_button(frame)
        if button is None:
            out.detail = "confirm_button_not_located"
            return out

        # Checked here rather than earlier on purpose: this is the tap that
        # cannot be taken back, and a session that has ALREADY committed must not
        # be diverted by anything - including this. An approval is for one leg's
        # offer, so if the leg moved there is no yes for what is on screen now.
        if not self._approved_for_this_leg():
            logger.info(
                "approval_belongs_to_another_leg approved=%s now=%s",
                self.session.approved_for_leg,
                self.session.bot_trade_id,
            )
            self.session.abort(CancelReason.BOT_ITEMS_MISMATCHED, now)
            out.state, out.action, out.detail = (
                self.session.state,
                "abort",
                "the leg changed after the API approved this offer",
            )
            out.event(
                "trade_cancelled",
                botTradeId=self.session.bot_trade_id,
                reason=CancelReason.BOT_ITEMS_MISMATCHED.value,
            )
            return out

        # Re-read on THIS frame, not trusted from the report that won approval:
        # a partner who takes their acceptance back leaves the window open with
        # the strip gone, and the offers alone look exactly as they did when
        # approved. The strip does not mean "the partner tapped ACCEPT" - MM2
        # only tells the other side once the SECOND tap has landed - so a strip
        # up here means the partner is already fully committed. Captured fresh
        # (~16ms) rather than reusing this tick's frame, because the gap between
        # looking and tapping is the one the partner can back out in.
        if not side_has_accepted(driver.screenshot(), "partner"):
            self.session.abort(CancelReason.DECLINED_IN_GAME, now)
            out.state, out.action, out.detail = (
                self.session.state,
                "abort",
                "the partner took their acceptance back before this tap",
            )
            out.event(
                "trade_cancelled",
                botTradeId=self.session.bot_trade_id,
                reason=CancelReason.DECLINED_IN_GAME.value,
            )
            return out

        if self.evidence is not None:
            # Taken before the tap, with both offers still whole on screen: a
            # frame after it would show a window already tearing down.
            self.evidence.keep(frame, "commit")

        if self.journal is not None:
            # Before the tap, and allowed to abort it. Past this point the items
            # can move, and a move nothing witnessed is a leg that strands
            # IN_PROGRESS until player_left cancels it uncredited.
            try:
                self.journal.write_pending(self.session)
            except Exception as exc:  # noqa: BLE001 - refusing is the safe half
                logger.error("commit_refused_no_witness reason=%s", exc)
                out.detail = "no settlement witness could be written"
                return out

        driver.tap(*button.center)
        self.session.enter(TradeState.CONFIRMING, now)
        out.state, out.action, out.detail = self.session.state, "confirm", "committed"
        out.taps = [button.center]
        return out

    def _in_confirming(self, driver, reader, frame, out, now) -> TickOutcome:
        """Committed. Waiting for the partner to commit and the window to close."""
        kind = detect_trade_window(frame)
        if kind is not None:
            # Bounded, because nothing else can divert a committed session any
            # more: a partner who never commits would otherwise hold this bot for
            # the life of the process. The commit tap can also be swallowed - at
            # a 0.25s tick it lands ~0.5s after ACCEPT, while the button is still
            # animating - and both sides then wait forever, so the same button is
            # re-tapped, which is what the commit is anyway.
            if kind == "confirm" and self.session.elapsed(now) > COMMIT_RETRY_S:
                button = self._confirm_button(frame)
                if button is not None and self.commit_taps < MAX_COMMIT_TAPS:
                    self.commit_taps += 1
                    driver.tap(*button.center)
                    self.session.enter(TradeState.CONFIRMING, now)
                    out.action = "confirm"
                    out.detail = f"commit re-tapped ({self.commit_taps})"
                    out.taps = [button.center]
                    return out

            if self.session.elapsed(now) > CONFIRM_TIMEOUT_S:
                self.session.abort(CancelReason.BOT_TIMEOUT, now)
                out.state, out.action, out.detail = (
                    self.session.state,
                    "abort",
                    f"partner never committed ({kind})",
                )
                out.event(
                    "trade_cancelled",
                    botTradeId=self.session.bot_trade_id,
                    reason=CancelReason.BOT_TIMEOUT.value,
                )
                return out
            out.detail = f"waiting on partner ({kind})"
            return out

        claimed = claim_all(
            driver, clock=self.clock, reader=reader, on_frame=self._keep_claim
        )

        self.session.enter(TradeState.DONE, now)
        out.state, out.action = self.session.state, "claim"
        out.detail = "settled_with_receipt" if claimed else "closed_without_receipt"
        if self.journal is not None:
            # The same claim as the trade_completed event below, from the same
            # evidence, written here so it survives this process dying before
            # the event is acknowledged. Never raises: the items are gone either
            # way, and aborting now would help nobody.
            self.journal.mark_settled(
                self.session,
                [{"name": name, "quantity": quantity} for name, quantity in claimed],
            )
        if self._owed_a_receipt() and not claimed:
            # Reported, never acted on. This bot has ALREADY committed, so it
            # must not cancel here whatever it sees: the items may already have
            # moved and a cancel deallocates the leg out from under them. Nor is
            # the window closing evidence either way - a partner who declines at
            # ARE YOU SURE closes it exactly as a settled trade does.
            logger.info(
                "closed_without_the_receipt_it_owed botTradeId=%s owed=%s",
                self.session.bot_trade_id,
                self.session.reported_offers.get("userItems"),
            )
        out.event(
            "trade_completed",
            botTradeId=self.session.bot_trade_id,
            receivedItems=[
                {"name": name, "quantity": quantity, "category": ""}
                for name, quantity in claimed
            ],
            tradeItems=self.session.reported_offers,
            evidence=self.evidence.files if self.evidence else [],
        )
        return out

    def _owed_a_receipt(self) -> bool:
        """Whether a settled trade had to pay this bot something.

        Read off the frozen offer the API approved rather than the leg, because
        the window is what would actually have moved. A give-only leg pays the
        bot nothing and the screen cannot witness it at all - the payout lands in
        the PARTNER's inventory - so that leg is settled by the API instead.
        """
        offers = self.session.reported_offers
        return bool(offers and offers.get("userItems"))

    def _keep_claim(self, frame) -> None:
        """One payout modal. The window is already gone, so this is the only
        witness to the incoming half of the trade."""
        if self.evidence is not None:
            self.evidence.keep(frame, "claim")

    def _observe(self, frame, reader) -> Observation | None:
        """Both offers, named the way the API names items.

        None means a slot holds something whose label could not be read at all.
        Reporting the trade minus that item would be a lie about what is in it,
        and the slot count is the one thing that is never in doubt.
        """
        sides: Observation = {}
        unreadable: str | None = None
        # Boxes are written against a reference 800x450 screen and every read of
        # a slot scales them to the frame first. The artwork crop did not, so off
        # that size it read the wrong pixels and refused every colliding item
        # while the label and plate still came back fine.
        screen = (frame.shape[1], frame.shape[0])
        for side, key in (("bot", "botItems"), ("partner", "userItems")):
            if side == "bot":
                mine = self._own_offer(frame, reader)
                if mine is not None:
                    sides[key] = mine
                    continue

            # A side that has accepted has the game's green "HAS ACCEPTED" strip
            # painted across its own items, so those rows say nothing about
            # which item is there.
            banner = side_has_accepted(frame, side)
            entries: Side = []
            expected = candidates_for(self.session)
            for index, (label, quantity) in enumerate(read_offer(frame, reader, side)):
                if not normalize(label):
                    return None
                card_rarity = rarity_from_plate(
                    frame, label_box(side, index).scaled(screen)
                )
                card_chroma = slot_is_chroma(frame, side, index)
                item = resolve(
                    label,
                    rarity=card_rarity,
                    chroma=card_chroma,
                    expected=expected,
                    crop=slot_box(side, index).scaled(screen).crop(frame),
                    banner=banner,
                )
                if item is None:
                    unreadable = side
                    # Reported under UNIDENTIFIED, never the raw label, and
                    # logged with everything the decision had so a refusal names
                    # its cause instead of a bare "missing item".
                    logger.info(
                        "slot_unresolved side=%s index=%d label=%r rarity=%s "
                        "chroma=%s expected=%s",
                        side,
                        index,
                        label,
                        card_rarity,
                        card_chroma,
                        [(e.label, e.rarity, e.chroma) for e in expected],
                    )
                entries.append(
                    {
                        "name": item.in_game_name if item else UNIDENTIFIED + label,
                        "quantity": quantity,
                        "category": item.category if item else "",
                    }
                )
            if len(entries) > SLOTS_PER_SIDE:
                return None
            sides[key] = entries
        self._note_unreadable(unreadable)
        return sides

    def _own_offer(self, frame, reader) -> Side | None:
        """This bot's own side of the window, from what it PUT THERE.

        The bot chose these cards out of its own grid and ranked each against its
        full lookalike field before tapping. Re-deriving that identity from a
        78x78 crop and an OCR label afterwards asks the reading that CANNOT
        answer it: `Stickers_G_2024`, `Stickers_G_2025` and
        `Summer_Stickers_K_2023` print one card, so the pixels can only ever say
        "a Stickers".

        The screen still has the last word on how much is in the window: the
        names come from provenance, the SHAPE is checked against the slots, and a
        disagreement returns None so the caller reads the pixels as before - as
        does a leg that has deposited nothing yet.
        """
        deposited = self.session.deposited
        if not deposited:
            return None

        # Merged by identity first: a leg can be filled in more than one pass,
        # and the same item deposited twice is TWO records but ONE slot holding
        # two units, which a record-against-slot count would call a disagreement.
        merged: dict[tuple[str, str], dict] = {}
        for entry in deposited:
            key = (str(entry["name"]), str(entry.get("category", "")))
            if key in merged:
                merged[key]["quantity"] += int(entry["quantity"])
            else:
                merged[key] = dict(entry)

        mine = list(merged.values())
        slots = read_offer(frame, reader, "bot")
        units = sum(quantity for _label, quantity in slots)
        owed = sum(int(entry["quantity"]) for entry in mine)
        if len(slots) != len(mine) or units != owed:
            logger.info(
                "own_offer_disagrees slots=%d units=%d deposited=%d owed=%d",
                len(slots),
                units,
                len(mine),
                owed,
            )
            return None
        return mine

    def _note_unreadable(self, side: str | None) -> None:
        """Start or clear the clock on a slot nothing can identify."""
        if side is None:
            self._unreadable_since = None
            self._unreadable_side = None
            return
        if self._unreadable_since is None or side != self._unreadable_side:
            self._unreadable_since = self.clock.now()
            self._unreadable_side = side

    def _unreadable_too_long(self, now: float) -> CancelReason | None:
        """The named reason for giving up on a slot, once waiting is pointless.

        Held briefly first because a card mid-animation reads as unidentifiable
        for a frame or two. Past that it will not resolve: the references do not
        change while a window is open.
        """
        if self._unreadable_since is None:
            return None
        if now - self._unreadable_since < UNREADABLE_GRACE_S:
            return None
        return (
            CancelReason.BOT_ITEMS_MISMATCHED
            if self._unreadable_side == "bot"
            else CancelReason.USER_MISSING_ITEMS
        )

    def _leave(
        self, driver, frame, out, now, reason=CancelReason.DECLINED_IN_GAME, reader=None
    ) -> TickOutcome:
        """The API called the trade off. Close the window, do not just stop.

        An abandoned window covers the leaderboard the next request has to be
        sent from, and leaves the partner looking at a dead offer.
        """
        if self.session.state is TradeState.CONFIRMING:
            # Our commit has already landed, so the items may have moved. There
            # is nothing left to decline; let the normal path reach the claims.
            out.detail = "committed, too late to leave"
            return out

        if detect_trade_window(frame) is not None:
            # DECLINE closes whatever window is on screen, so the only safe
            # moment to check whose it is, is right before tapping it: a re-bound
            # leg or a stale API view can leave the bot in front of a stranger's
            # live trade.
            #
            # Only a positive mismatch stops the tap. An unreadable name is not
            # evidence either way and must not wedge the bot in a window.
            seen = partner_on_screen(frame, reader) if reader is not None else ""
            if seen and not same_player(seen, self.session.target_username):
                logger.info(
                    "decline_withheld window belongs to %r, not %r",
                    seen,
                    self.session.target_username,
                )
                out.detail = f"not this bot's trade: the window is with {seen}"
                return out

            button = self._decline_button(frame)
            if button is None:
                out.detail = "decline_button_not_located"
                return out
            driver.tap(*button.center)
            out.taps = [button.center]

        self.session.abort(reason, now)
        out.state, out.action, out.detail = self.session.state, "decline", reason.value
        out.event(
            "trade_cancelled",
            botTradeId=self.session.bot_trade_id,
            reason=reason.value,
        )
        return out

    @staticmethod
    def _decline_button(frame):
        from screen_trader.trade_flow import _hit, _specs

        return _hit(frame, _specs(None), "tw_decline", threshold=0.70, color=True)

    def _window_vanished(self, out, now) -> TickOutcome:
        """The window closed before we committed: nothing moved."""
        self.session.abort(CancelReason.DECLINED_IN_GAME, now)
        out.state, out.action, out.detail = (
            self.session.state,
            "abort",
            "window_closed",
        )
        out.event(
            "trade_cancelled",
            botTradeId=self.session.bot_trade_id,
            reason=CancelReason.DECLINED_IN_GAME.value,
        )
        return out

    @staticmethod
    def _accept_button(frame):
        from screen_trader.trade_flow import _hit, _specs

        return _hit(frame, _specs(None), "tw_accept_ready", threshold=0.80, color=True)

    @staticmethod
    def _confirm_button(frame):
        from screen_trader.trade_flow import _hit, _specs

        specs = _specs(None)
        return _hit(frame, specs, "tw_are_you_sure", threshold=0.80, color=True) or _hit(
            frame, specs, "trade_window_are_you_sure", threshold=0.75
        )
