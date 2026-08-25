"""A partner must not be able to hold the bot in a trade window.

Two ways they could, both seen live:

- Accept, then take the acceptance back. The bot had tapped ACCEPT and was
  waiting for ARE YOU SURE, which now can never appear, so it sat doing nothing
  until a deadline. Re-accepting did not wake it either.
- Do that on a loop. Every per-state deadline restarts on a transition, so
  bouncing the bot between READY and ACCEPTED rolled the clock back each time.
"""

import numpy as np
import pytest

from agent.actions import ActionRequest
from agent.trade_session import (
    ACCEPT_ROLLBACK_S,
    WINDOW_TOTAL_S,
    CancelReason,
    TradeSession,
    TradeState,
)


class _Clock:
    def __init__(self) -> None:
        self.t = 1000.0

    def now(self) -> float:
        return self.t

    def sleep(self, seconds: float) -> None:
        self.t += seconds


def _session(bot_trade_id: int | None = 77) -> TradeSession:
    session = TradeSession(target_username="opbloxbm", app_items=(), user_items=())
    session.bot_trade_id = bot_trade_id
    return session


def test_the_window_clock_survives_a_state_change() -> None:
    """The whole-visit clock is what bounds a hostage, so it must not reset."""
    session = _session()
    session.enter(TradeState.WINDOW_OPEN, 100.0)

    session.enter(TradeState.READY, 150.0)
    session.enter(TradeState.ACCEPTED, 160.0)
    session.enter(TradeState.READY, 170.0)

    assert session.elapsed(170.0) == 0.0, "the per-state clock does restart"
    assert session.window_elapsed(170.0) == 70.0, "the window clock must not"


def test_the_window_clock_starts_once_and_only_once() -> None:
    session = _session()
    session.enter(TradeState.WINDOW_OPEN, 100.0)
    session.enter(TradeState.READY, 120.0)
    session.enter(TradeState.WINDOW_OPEN, 140.0)

    assert session.window_elapsed(200.0) == 100.0


def test_the_cap_is_longer_than_a_rolled_back_accept() -> None:
    """Bouncing back to READY must not be mistaken for the hostage case."""
    assert ACCEPT_ROLLBACK_S < WINDOW_TOTAL_S


@pytest.mark.parametrize("named", [77, "77"])
def test_a_cancel_naming_this_leg_is_obeyed(named) -> None:
    from agent.runner import AgentRunner

    runner = object.__new__(AgentRunner)
    runner.session = _session(77)

    assert runner._is_for_this_leg(ActionRequest("m", "cancel_trade", {"botTradeId": named}))


def test_a_cancel_naming_another_leg_is_ignored() -> None:
    """Cancelling is bot-scoped: obeying this would close someone else's trade.

    The API's view of which leg a bot has open can go stale - re-bound, or
    cleared and rebuilt - and the bot is the only party that knows first-hand.
    """
    from agent.runner import AgentRunner

    runner = object.__new__(AgentRunner)
    runner.session = _session(77)

    assert not runner._is_for_this_leg(
        ActionRequest("m", "cancel_trade", {"botTradeId": 99})
    )


def test_a_cancel_naming_no_leg_is_taken_at_face_value() -> None:
    from agent.runner import AgentRunner

    runner = object.__new__(AgentRunner)
    runner.session = _session(77)

    assert runner._is_for_this_leg(ActionRequest("m", "cancel_trade", {}))


def test_no_session_means_nothing_to_cancel() -> None:
    from agent.runner import AgentRunner

    runner = object.__new__(AgentRunner)
    runner.session = None

    assert not runner._is_for_this_leg(ActionRequest("m", "cancel_trade", {}))


# --- whose window is this ----------------------------------------------------
#
# DECLINE closes whatever window is on screen. If the leg was re-bound, or the
# API's view went stale, that window can belong to someone else entirely - and
# declining it would end a stranger's live trade. The name beside THEIR OFFER is
# the only first-hand answer, so it is read right before the tap.


@pytest.mark.parametrize(
    "seen",
    ["opbloxbm", "OpBloxBM", "0pbloxbm", "opbloxbn", "opbloxb", "opblox"],
)
def test_the_same_player_survives_ocr_and_clipping(seen: str) -> None:
    """Names run long and OCR mangles them; a correct window must still match."""
    from agent.trade_window import same_player

    assert same_player(seen, "opbloxbm")


@pytest.mark.parametrize("seen", ["someone_else", "notopbloxbm", "op", ""])
def test_a_different_player_is_never_a_match(seen: str) -> None:
    from agent.trade_window import same_player

    assert not same_player(seen, "opbloxbm")


def test_a_shared_suffix_is_not_a_match() -> None:
    """Two players can end the same way.

    A fuzzy ratio alone scored "bloxbm" against "opbloxbm" at 0.857 and called
    it the same person. A misread keeps the name's length; something this much
    shorter is a different shape, not a bad reading of this one.
    """
    from agent.trade_window import same_player

    assert not same_player("bloxbm", "opbloxbm")


def test_an_unreadable_name_is_not_taken_as_a_match() -> None:
    """Empty means unknown, never "nobody" - and unknown is not agreement."""
    from agent.trade_window import same_player

    assert not same_player("", "opbloxbm")
    assert not same_player("opbloxbm", "")
