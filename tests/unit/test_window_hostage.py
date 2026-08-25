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
    STATE_DISAGREE_S,
    WINDOW_TOTAL_S,
    CancelReason,
    TradeSession,
    TradeState,
)


class _Out:
    """The minimum a TickOutcome needs to record a tap."""

    taps: list = []


class _Clock:
    def __init__(self) -> None:
        self.t = 1000.0

    def now(self) -> float:
        return self.t

    def sleep(self, seconds: float) -> None:
        self.t += seconds


@pytest.fixture
def frames_confirm(pytestconfig):
    import cv2

    path = (
        pytestconfig.rootpath
        / "tests"
        / "fixtures"
        / "live800"
        / "commit_partner_accepted800.png"
    )
    frame = cv2.imread(str(path))
    if frame is None:
        pytest.skip("live 800x450 frames not vendored")
    return frame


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


def test_the_cap_outlasts_a_single_disagreement() -> None:
    """Following the screen backwards must not be mistaken for the hostage case."""
    assert STATE_DISAGREE_S < WINDOW_TOTAL_S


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


# --- the state follows the screen --------------------------------------------
#
# A trade does not only run forwards. A partner can take an acceptance back,
# which drops the window from a confirm prompt to a plain offer. A machine that
# only ever advances then waits for a prompt that can no longer appear.


def _driver_at(kind_frames, name):
    class _D:
        def screenshot(self):
            return kind_frames[name]

        def tap(self, x, y):
            pass

    return _D()


def test_the_screen_can_only_drive_what_it_can_actually_see() -> None:
    """A plain ACCEPT cannot separate WINDOW_OPEN from READY - both look so.

    Letting it try skipped WINDOW_OPEN, which is where trade_started is emitted
    and the leg is bound, so the leg never bound at all.
    """
    from agent.trade_driver import TradeDriver

    session = _session()
    driver = object.__new__(TradeDriver)
    driver.session = session

    session.enter(TradeState.WINDOW_OPEN, 100.0)
    driver._reconcile("filled_ready", 101.0)
    assert session.state is TradeState.WINDOW_OPEN, "a plain offer says nothing here"


def test_our_own_commit_is_read_off_the_button() -> None:
    """CANCEL where ARE YOU SURE was means our commit landed."""
    from agent.trade_driver import TradeDriver

    session = _session()
    driver = object.__new__(TradeDriver)
    driver.session = session
    session.started_reported = True

    session.enter(TradeState.ACCEPTED, 100.0)
    driver._reconcile("bot_accepted", 100.1)

    assert session.state is TradeState.CONFIRMING


def test_a_withdrawn_acceptance_returns_to_ready_but_not_instantly() -> None:
    """Held briefly: our own tap leaves a plain offer up while the button paints."""
    from agent.trade_driver import TradeDriver

    session = _session()
    driver = object.__new__(TradeDriver)
    driver.session = session
    session.accept_approved = True
    session.enter(TradeState.ACCEPTED, 100.0)

    driver._reconcile("filled_ready", 100.2)
    assert session.state is TradeState.ACCEPTED, "not on one frame of disagreement"

    driver._reconcile("filled_ready", 100.2 + STATE_DISAGREE_S + 0.1)
    assert session.state is TradeState.READY
    assert not session.accept_approved, "the yes was for a screen that is gone"


def test_a_flicker_does_not_move_the_state() -> None:
    from agent.trade_driver import TradeDriver

    session = _session()
    driver = object.__new__(TradeDriver)
    driver.session = session
    session.enter(TradeState.ACCEPTED, 100.0)

    driver._reconcile("filled_ready", 100.2)
    driver._reconcile("confirm", 100.4)
    driver._reconcile("filled_ready", 100.6)

    assert session.state is TradeState.ACCEPTED
    assert session.disagreed_since == 100.6, "the clock restarts when they agree"


def test_a_committed_trade_never_goes_backwards() -> None:
    """Past that tap the items may already have moved."""
    from agent.trade_driver import TradeDriver

    session = _session()
    driver = object.__new__(TradeDriver)
    driver.session = session
    session.enter(TradeState.CONFIRMING, 100.0)

    for t in (101.0, 105.0, 200.0):
        driver._reconcile("filled_ready", t)

    assert session.state is TradeState.CONFIRMING


# --- giving up must close the trade, not just stop thinking about it ---------


def test_every_abort_path_closes_the_window(frames_confirm) -> None:
    """abort() only moves the state; it never touched the window.

    There is no handler for ABORTING and the runner drops the session the moment
    it sees that state, so eight of the ten places that gave up used to walk
    away leaving the window wide open with nothing left that could close it.

    MEASURED: a partner who cancels the instant ARE YOU SURE appears trips the
    pre-commit check, the leg is reported cancelled, and the bot sits in that
    window unable to be given anything else.
    """
    from agent.trade_driver import TradeDriver

    clock = _Clock()
    session = _session()
    session.enter(TradeState.ACCEPTED, clock.now())
    session.reported_offers = {"botItems": [], "userItems": []}

    taps: list[tuple[int, int]] = []

    class _D:
        def screenshot(self):
            return frames_confirm

        def tap(self, x, y):
            taps.append((x, y))

    driver = TradeDriver(session, clock=clock)
    driver.session.abort(CancelReason.BOT_ITEMS_MISMATCHED, clock.now())
    driver._close_open_window(_D(), None, _Out())

    assert taps, "an abandoned trade must be declined, not left open"
