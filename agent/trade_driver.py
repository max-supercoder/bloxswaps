"""One tick of a trade: observe a frame, take at most one action.

The trade sequence this drives was established by running real trades on two
emulators. Two properties of it shape everything here:

- **ACCEPT is a two-stage confirm on each side.** Tapping green ACCEPT turns the
  bot's OWN button into ARE YOU SURE; it is not a handshake. Both taps land on
  the same box, so the second one commits and cannot be taken back. Which state
  the button is in is the only thing separating "offer to trade" from "give the
  items away", and it is read from the button, never remembered.

- **Items are not received until claimed.** A completed trade closes the window
  and then shows one modal per received item. Skipping that leaves the payout
  stranded, and the claim is the bot's only first-hand evidence of what actually
  came back.

Both offers are re-read from the frame immediately before ACCEPT and again
before the commit, because the partner can edit theirs at any point up to the
moment they commit. A cached read is not evidence.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from agent.clock import Clock, SystemClock
from agent.lobby_flow import claim_all, detect_claim, detect_request_pending
from agent.trade_flow import detect_trade_window, detect_trade_window_open
from agent.trade_session import (
    CancelReason,
    TradeSession,
    TradeState,
    deadline_for,
    timeout_reason,
)
from agent.inventory_grid import add_plan
from agent.item_match import normalize
from agent.trade_plan import PlanItem
from agent.trade_window import SLOTS_PER_SIDE, read_offer

# A partner whose client dies leaves their items on screen for 20-40s before the
# game closes the window, so a stale "ready" can outlive the partner. Nothing
# may sit in a committable state longer than this without the offers changing.
STALE_READY_LIMIT_S = 25.0


@dataclass
class TickOutcome:
    """What one tick did, and what the backend should be told."""

    state: TradeState
    action: str = "observe"
    detail: str = ""
    events: list[tuple[str, dict]] = field(default_factory=list)
    taps: list[tuple[int, int]] = field(default_factory=list)

    def event(self, name: str, **data) -> None:
        self.events.append((name, data))


class TradeDriver:
    """Drives one trade. ``step`` is the whole interface."""

    def __init__(
        self,
        session: TradeSession,
        *,
        clock: Clock | None = None,
        rarities: dict[str, str] | None = None,
    ) -> None:
        self.session = session
        self.clock = clock or SystemClock()
        # Rarity per item, from ItemDetails. It is what separates same-named
        # items, so without it an add can pick the wrong one.
        self.rarities = rarities or {}

    def step(self, driver, reader, frame: np.ndarray | None = None) -> TickOutcome:
        session = self.session
        now = self.clock.now()
        if frame is None:
            frame = driver.screenshot()

        out = TickOutcome(state=session.state)

        deadline = deadline_for(session.state)
        if deadline is not None and session.elapsed(now) > deadline:
            reason = timeout_reason(session.state)
            session.abort(reason, now)
            out.state, out.action, out.detail = session.state, "abort", reason.value
            out.event("trade_cancelled", reason=reason.value)
            return out

        handler = getattr(self, "_in_" + session.state.value, None)
        if handler is None:
            return out
        return handler(driver, reader, frame, out, now)

    # ------------------------------------------------------------------ states

    def _in_requesting(self, driver, reader, frame, out, now) -> TickOutcome:
        """Waiting for the partner to accept the request we sent."""
        if detect_trade_window_open(frame):
            self.session.enter(TradeState.WINDOW_OPEN, now)
            out.state, out.action, out.detail = self.session.state, "opened", "window_open"
            out.event("trade_window_opened")
            return out

        if detect_request_pending(frame) is None:
            # The pending panel is gone and no window opened: declined, or it
            # expired. The screen cannot say which, so report the observable one.
            self.session.abort(CancelReason.DECLINED_IN_GAME, now)
            out.state, out.action, out.detail = (
                self.session.state, "abort", "request_no_longer_pending",
            )
            out.event("trade_cancelled", reason=CancelReason.DECLINED_IN_GAME.value)
        return out

    def _in_window_open(self, driver, reader, frame, out, now) -> TickOutcome:
        """Window is up. Put the leg's items in, then verify what actually landed."""
        if detect_trade_window(frame) is None:
            return self._window_vanished(out, now)

        plan = [
            PlanItem(i.in_game_name, i.quantity, self.rarities.get(i.in_game_name))
            for i in self.session.remaining_app_items
        ]
        if not plan:
            self.session.enter(TradeState.READY, now)
            out.state, out.detail = self.session.state, "nothing_to_offer"
            return out

        try:
            added = add_plan(driver, reader, plan, clock=self.clock)
        except Exception as exc:  # noqa: BLE001 — a failed add is a cancel, not a crash
            self.session.abort(CancelReason.BOT_MISSING_ITEMS, now)
            out.state, out.action, out.detail = self.session.state, "abort", str(exc)
            out.event("trade_cancelled", reason=CancelReason.BOT_MISSING_ITEMS.value)
            return out

        self.session.offered.extend(added)
        mine = read_offer(driver.screenshot(), reader, "bot")
        out.event("offers_observed", bot=mine, partner=[])
        self.session.enter(TradeState.READY, now)
        out.state, out.action, out.detail = self.session.state, "offer", f"added {added}"
        return out

    def _in_ready(self, driver, reader, frame, out, now) -> TickOutcome:
        """Both offers are in. Verify, then tap ACCEPT — the first of two taps."""
        kind = detect_trade_window(frame)
        if kind is None:
            return self._window_vanished(out, now)
        if kind != "filled_ready":
            return out

        if self.session.elapsed(now) > STALE_READY_LIMIT_S:
            # Ready for this long without either side moving is what a departed
            # partner looks like: their items linger on screen after they go.
            self.session.abort(CancelReason.PLAYER_LEFT, now)
            out.state, out.action, out.detail = self.session.state, "abort", "stale_ready"
            out.event("trade_cancelled", reason=CancelReason.PLAYER_LEFT.value)
            return out

        mine = read_offer(frame, reader, "bot")
        theirs = read_offer(frame, reader, "partner")
        out.event("offers_observed", bot=mine, partner=theirs)

        problem = self._offers_match_leg(mine, theirs)
        if problem is not None:
            reason, detail = problem
            self.session.abort(reason, now)
            out.state, out.action, out.detail = self.session.state, "abort", detail
            out.event("trade_cancelled", reason=reason.value, detail=detail)
            return out

        button = self._accept_button(frame)
        if button is None:
            out.detail = "accept_button_not_located"
            return out

        driver.tap(*button.center)
        self.session.enter(TradeState.ACCEPTED, now)
        out.state, out.action, out.detail = self.session.state, "accept", "tapped_accept"
        out.taps = [button.center]
        return out

    def _in_accepted(self, driver, reader, frame, out, now) -> TickOutcome:
        """Our button should now read ARE YOU SURE. The next tap COMMITS."""
        kind = detect_trade_window(frame)
        if kind is None:
            return self._window_vanished(out, now)

        if kind == "bot_accepted":
            # Already committed — an earlier tap landed, or the agent restarted.
            self.session.enter(TradeState.CONFIRMING, now)
            out.state, out.detail = self.session.state, "already_committed"
            return out

        if kind != "confirm":
            # ACCEPT did not take, or the offer changed and reset the state.
            out.detail = f"expected confirm, screen says {kind}"
            return out

        # Last look before the irreversible tap. The partner can edit right up
        # to their own commit, so this is re-read rather than reused, and
        # re-checked rather than assumed unchanged since the accept.
        mine = read_offer(frame, reader, "bot")
        theirs = read_offer(frame, reader, "partner")
        out.event("offers_observed", bot=mine, partner=theirs)

        problem = self._offers_match_leg(mine, theirs)
        if problem is not None:
            reason, detail = problem
            self.session.abort(reason, now)
            out.state, out.action, out.detail = self.session.state, "abort", detail
            out.event("trade_cancelled", reason=reason.value, detail=detail)
            return out

        button = self._confirm_button(frame)
        if button is None:
            out.detail = "confirm_button_not_located"
            return out

        driver.tap(*button.center)
        self.session.enter(TradeState.CONFIRMING, now)
        out.state, out.action, out.detail = self.session.state, "confirm", "committed"
        out.taps = [button.center]
        out.event("trade_committed", bot=mine, partner=theirs)
        return out

    def _in_confirming(self, driver, reader, frame, out, now) -> TickOutcome:
        """Committed. Waiting for the partner to commit and the window to close."""
        kind = detect_trade_window(frame)
        if kind is not None:
            out.detail = f"waiting on partner ({kind})"
            return out

        # Window gone after we committed. Claim decides whether it completed.
        claimed = claim_all(driver, clock=self.clock, reader=reader)
        self.session.enter(TradeState.DONE, now)
        out.state, out.action = self.session.state, "claim"
        out.detail = "completed" if claimed else "closed_without_receipt"
        out.event("trade_completed", claimed=claimed)
        return out

    # ------------------------------------------------------------------ helpers

    def _window_vanished(self, out, now) -> TickOutcome:
        """The window closed before we committed: nothing moved."""
        self.session.abort(CancelReason.DECLINED_IN_GAME, now)
        out.state, out.action, out.detail = self.session.state, "abort", "window_closed"
        out.event("trade_cancelled", reason=CancelReason.DECLINED_IN_GAME.value)
        return out

    def _offers_match_leg(self, mine, theirs):
        """Both sides must be exactly the leg. Returns (reason, detail) or None.

        Checked immediately before BOTH taps, not once: the partner can change
        their offer at any point until they commit, and a bot that accepted an
        offer it saw ten seconds ago is trading against a screen that no longer
        exists.
        """
        checks = (
            ("bot", mine, self.session.app_items, CancelReason.BOT_MISSING_ITEMS),
            ("partner", theirs, self.session.user_items, CancelReason.USER_MISSING_ITEMS),
        )
        for side, observed, expected, missing in checks:
            want = {normalize(e.in_game_name): e.quantity for e in expected}
            got: dict[str, int] = {}
            for label, quantity in observed:
                got[normalize(label)] = got.get(normalize(label), 0) + quantity

            for key, quantity in want.items():
                seen = got.get(key, 0)
                if seen < quantity:
                    return missing, f"{side} short: want {quantity} {key}, saw {seen}"
                if seen > quantity:
                    return (
                        CancelReason.BOT_ITEMS_MISMATCHED,
                        f"{side} over: want {quantity} {key}, saw {seen}",
                    )
            for key in got:
                if key not in want:
                    return (
                        CancelReason.BOT_ITEMS_MISMATCHED,
                        f"{side} has unplanned {key!r}",
                    )
        return None

    @staticmethod
    def _accept_button(frame):
        from agent.trade_flow import _hit, _specs

        return _hit(frame, _specs(None), "tw_accept_ready", threshold=0.80, color=True)

    @staticmethod
    def _confirm_button(frame):
        from agent.trade_flow import _hit, _specs

        specs = _specs(None)
        return _hit(frame, specs, "tw_are_you_sure", threshold=0.80, color=True) or _hit(
            frame, specs, "trade_window_are_you_sure", threshold=0.75
        )


def offer_is_full(frame: np.ndarray, reader, side: str) -> bool:
    """Whether a side has used every slot the window has."""
    return len(read_offer(frame, reader, side)) >= SLOTS_PER_SIDE
