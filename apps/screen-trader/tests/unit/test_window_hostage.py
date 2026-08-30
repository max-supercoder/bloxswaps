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

from screen_trader.actions import ActionRequest
from screen_trader.trade_session import (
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
    from screen_trader.runner import AgentRunner

    runner = object.__new__(AgentRunner)
    runner.session = _session(77)

    assert runner._is_for_this_leg(ActionRequest("m", "cancel_trade", {"botTradeId": named}))


def test_a_cancel_naming_another_leg_is_ignored() -> None:
    """Cancelling is bot-scoped: obeying this would close someone else's trade.

    The API's view of which leg a bot has open can go stale - re-bound, or
    cleared and rebuilt - and the bot is the only party that knows first-hand.
    """
    from screen_trader.runner import AgentRunner

    runner = object.__new__(AgentRunner)
    runner.session = _session(77)

    assert not runner._is_for_this_leg(
        ActionRequest("m", "cancel_trade", {"botTradeId": 99})
    )


def test_a_cancel_naming_no_leg_is_taken_at_face_value() -> None:
    from screen_trader.runner import AgentRunner

    runner = object.__new__(AgentRunner)
    runner.session = _session(77)

    assert runner._is_for_this_leg(ActionRequest("m", "cancel_trade", {}))


def test_no_session_means_nothing_to_cancel() -> None:
    from screen_trader.runner import AgentRunner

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
    from screen_trader.trade_window import same_player

    assert same_player(seen, "opbloxbm")


@pytest.mark.parametrize("seen", ["someone_else", "notopbloxbm", "op", ""])
def test_a_different_player_is_never_a_match(seen: str) -> None:
    from screen_trader.trade_window import same_player

    assert not same_player(seen, "opbloxbm")


def test_a_shared_suffix_is_not_a_match() -> None:
    """Two players can end the same way.

    A fuzzy ratio alone scored "bloxbm" against "opbloxbm" at 0.857 and called
    it the same person. A misread keeps the name's length; something this much
    shorter is a different shape, not a bad reading of this one.
    """
    from screen_trader.trade_window import same_player

    assert not same_player("bloxbm", "opbloxbm")


def test_an_unreadable_name_is_not_taken_as_a_match() -> None:
    """Empty means unknown, never "nobody" - and unknown is not agreement."""
    from screen_trader.trade_window import same_player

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
    from screen_trader.trade_driver import TradeDriver

    session = _session()
    driver = object.__new__(TradeDriver)
    driver.session = session

    session.enter(TradeState.WINDOW_OPEN, 100.0)
    driver._reconcile("filled_ready", 101.0)
    assert session.state is TradeState.WINDOW_OPEN, "a plain offer says nothing here"


def test_our_own_commit_is_read_off_the_button() -> None:
    """CANCEL where ARE YOU SURE was means our commit landed."""
    from screen_trader.trade_driver import TradeDriver

    session = _session()
    driver = object.__new__(TradeDriver)
    driver.session = session
    session.started_reported = True

    session.enter(TradeState.ACCEPTED, 100.0)
    driver._reconcile("bot_accepted", 100.1)

    assert session.state is TradeState.CONFIRMING


def test_a_withdrawn_acceptance_returns_to_ready_but_not_instantly() -> None:
    """Held briefly: our own tap leaves a plain offer up while the button paints."""
    from screen_trader.trade_driver import TradeDriver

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
    from screen_trader.trade_driver import TradeDriver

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
    from screen_trader.trade_driver import TradeDriver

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
    from screen_trader.trade_driver import TradeDriver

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


def test_a_stale_window_cannot_walk_an_unstarted_session_into_confirming() -> None:
    """CONFIRMING has no approval gate: it claims the payout and reports the
    trade completed. Every state must therefore prove it could have GOT there,
    and the only place a commit is ever tapped is ACCEPTED."""
    from screen_trader.trade_driver import TradeDriver

    for state in (
        TradeState.IDLE,
        TradeState.REQUESTING,
        TradeState.WINDOW_OPEN,
        TradeState.READY,
    ):
        session = _session()
        session.started_reported = True
        driver = object.__new__(TradeDriver)
        driver.session = session
        session.enter(state, 100.0)

        driver._reconcile("bot_accepted", 100.4)

        assert session.state is state, f"{state} must not jump to CONFIRMING"
        assert not session.has_committed




def test_a_window_that_merely_looks_committed_cannot_walk_us_into_confirming() -> None:
    """The predecessor alone is not enough.

    READY is a legal predecessor of ACCEPTED and ACCEPTED of CONFIRMING, so a
    window that looks like a confirm prompt and then like a committed one walked
    an UNAPPROVED session all the way into CONFIRMING - which sets
    has_committed, and that disables the declined exit, the whole-window cap,
    every per-state deadline and the close-the-window path, then claims the
    payout and reports the trade completed for an offer the API never judged.

    Each jump now also requires the tap that would have caused it.
    """
    from screen_trader.trade_driver import TradeDriver

    session = _session()
    session.started_reported = True
    driver = object.__new__(TradeDriver)
    driver.session = session
    session.enter(TradeState.READY, 100.0)
    assert not session.has_accepted

    driver._reconcile("confirm", 100.4)
    assert session.state is TradeState.READY, "we never tapped ACCEPT"

    driver._reconcile("bot_accepted", 100.8)
    assert session.state is TradeState.READY
    assert not session.has_committed, "and nothing may claim a payout"


def test_the_screen_may_still_carry_a_session_that_missed_its_own_confirm() -> None:
    """The jump this guard must NOT block: our ACCEPT landed, ARE YOU SURE was
    missed between ticks, and the window already reads CANCEL."""
    from screen_trader.trade_driver import TradeDriver

    session = _session()
    driver = object.__new__(TradeDriver)
    driver.session = session
    session.enter(TradeState.ACCEPTED, 100.0)

    driver._reconcile("bot_accepted", 100.4)

    assert session.state is TradeState.CONFIRMING
    assert session.has_committed




def test_a_button_that_could_not_be_read_does_not_drive_the_state() -> None:
    """`filled_cooldown` is what the classifier returns when the button was not
    located at all, and `open` is the CANCEL frame with its template missed.
    Reading either as "we have not accepted" is naming a state nothing saw."""
    from screen_trader.trade_driver import TradeDriver

    for kind in ("filled_cooldown", "open", "empty"):
        session = _session()
        driver = object.__new__(TradeDriver)
        driver.session = session
        session.enter(TradeState.ACCEPTED, 100.0)

        for t in (100.2, 100.4, 100.2 + STATE_DISAGREE_S + 1.0):
            driver._reconcile(kind, t)

        assert session.state is TradeState.ACCEPTED, f"{kind} is not a reading"




def test_rolling_back_throws_the_report_away_as_well_as_the_approval() -> None:
    """Otherwise the commonest trigger - our own ACCEPT tap being swallowed -
    deadlocks: nothing else on screen changed, so _in_ready sees a report that
    still matches, sends no new request, and no approval can ever arrive."""
    from screen_trader.trade_driver import TradeDriver

    session = _session()
    driver = object.__new__(TradeDriver)
    driver.session = session
    session.reported_offers = {"botItems": [], "userItems": []}
    session.reported_partner_accepted = True
    session.accept_approved = True
    session.approved_for_leg = session.bot_trade_id
    session.enter(TradeState.ACCEPTED, 100.0)

    driver._reconcile("filled_ready", 100.2)
    driver._reconcile("filled_ready", 100.2 + STATE_DISAGREE_S + 0.1)

    assert session.state is TradeState.READY
    assert session.reported_offers is None, "the API judged a screen that is gone"
    assert session.reported_partner_accepted is None


def test_a_committed_window_is_never_declined_on_the_way_out(frames_confirm) -> None:
    """_in_confirming has its own timeout, so a COMMITTED session does reach the
    close-the-window path. Tapping there deallocates the leg out from under a
    trade whose items may already have moved."""
    from screen_trader.trade_driver import TradeDriver

    clock = _Clock()
    session = _session()
    session.enter(TradeState.CONFIRMING, clock.now())
    session.reported_offers = {"botItems": [], "userItems": []}

    taps: list[tuple[int, int]] = []

    class _D:
        def screenshot(self):
            return frames_confirm

        def tap(self, x, y):
            taps.append((x, y))

    driver = TradeDriver(session, clock=clock)
    driver.session.abort(CancelReason.BOT_TIMEOUT, clock.now())
    driver._close_open_window(_D(), None, _Out())

    assert taps == [], "a committed trade must not be taken back"




def test_the_abort_path_through_step_leaves_a_committed_window_alone(
    frames_confirm,
) -> None:
    """Through step(), not by calling the closer directly: by the time step()
    looks, the state is ABORTING and nothing in it remembers the commit."""
    from screen_trader.trade_driver import TradeDriver
    from screen_trader.trade_session import CONFIRM_TIMEOUT_S, MAX_COMMIT_TAPS

    clock = _Clock()
    session = _session()
    session.reported_offers = {"botItems": [], "userItems": []}
    session.enter(TradeState.CONFIRMING, clock.now())

    taps: list[tuple[int, int]] = []

    class _D:
        def screenshot(self):
            return frames_confirm

        def tap(self, x, y):
            taps.append((x, y))

    class _Reader:
        def read(self, *a, **k):
            return []

    driver = TradeDriver(session, clock=clock)
    for _ in range(MAX_COMMIT_TAPS + 1):
        clock.sleep(CONFIRM_TIMEOUT_S + 1)
        driver.step(_D(), _Reader())

    assert session.state is TradeState.ABORTING
    # Only the bounded commit re-taps, which are the same button the commit
    # already pressed. Nothing that closes the window.
    assert len(set(taps)) <= 1, f"a committed window was tapped elsewhere: {set(taps)}"




def test_a_swallowed_decline_is_tapped_again(frames_confirm) -> None:
    """The runner drops the session on the very next tick, so this is a one-shot.

    Taps ARE swallowed - the deposit path retries its own for exactly that
    reason - and a decline that does not land leaves the window covering the
    leaderboard every later request is sent from, with nothing left in existence
    that could close it.
    """

    from screen_trader.trade_driver import TradeDriver

    clock = _Clock()
    session = _session()
    session.enter(TradeState.READY, clock.now())

    taps: list[tuple[int, int]] = []
    empty = np.zeros_like(frames_confirm)

    class _D:
        def screenshot(self):
            # The window only goes away once the SECOND tap has landed.
            return empty if len(taps) >= 2 else frames_confirm

        def tap(self, x, y):
            taps.append((x, y))

    driver = TradeDriver(session, clock=clock)
    driver.session.abort(CancelReason.USER_MISSING_ITEMS, clock.now())
    driver._close_open_window(_D(), None, _Out())

    assert len(taps) == 2, f"it must try again, not walk away: {taps}"


def test_a_cancel_for_a_leg_we_have_not_been_told_we_hold_is_kept() -> None:
    """The one case the scoping check used to drop on the floor.

    The API binds the leg and answers with its id in a later bot_state_update,
    so a cancel can arrive first. Obeying it blind would close a DIFFERENT
    user's window; dropping it holds this one open until the whole-window cap,
    which is the same hostage the cap exists to end.
    """
    from screen_trader.runner import AgentRunner

    runner = object.__new__(AgentRunner)
    runner.session = _session(None)

    assert not runner._is_for_this_leg(
        ActionRequest("m", "cancel_trade", {"botTradeId": 77})
    ), "it cannot be obeyed before we know which leg we hold"
    assert runner.session.cancel_named_leg == 77, "but it must not be forgotten"
    assert not runner.session.declined


def test_the_offer_is_reported_while_the_accept_cooldown_runs(frames_confirm) -> None:
    """The button gates the TAP, not the report.

    MEASURED: a withdrawal filled both its slots correctly, then sat for 60
    seconds saying "not offering accept (filled_cooldown)" with nothing sent to
    the API at all, and died BOT_TIMEOUT. `filled_cooldown` is also what the
    classifier returns when the button could not be LOCATED, so a button it never
    found held the whole trade in silence.
    """

    from screen_trader import trade_driver
    from screen_trader.trade_driver import TradeDriver

    clock = _Clock()
    session = _session()
    session.enter(TradeState.READY, clock.now())

    frame = np.zeros((450, 800, 3), dtype=np.uint8)
    offer = {"botItems": [{"name": "Gifts", "quantity": 1, "category": ""}],
             "userItems": []}

    trade = TradeDriver(session, clock=clock)
    trade._observe = lambda _f, _r: offer
    monkey = trade_driver.detect_trade_window
    trade_driver.detect_trade_window = lambda _f: "filled_cooldown"
    trade_driver.side_has_accepted = lambda _f, _s: False
    try:
        class _Out:
            def __init__(self):
                self.state = self.action = self.detail = None
                self.taps: list = []
                self.events: list = []

            def event(self, name, **data):
                self.events.append((name, data))

        out = trade._in_ready(None, None, frame, _Out(), clock.now())
    finally:
        trade_driver.detect_trade_window = monkey

    assert [name for name, _ in out.events] == ["trade_accept_requested"], (
        "the API cannot judge an offer it was never sent"
    )
    assert out.taps == [], "and nothing may be tapped while the button is not ready"
