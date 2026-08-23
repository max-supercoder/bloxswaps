"""One tick of a trade, and the two taps that must never be confused.

The frames are real captures from live trades between two emulators.
"""

from __future__ import annotations

import cv2
import numpy as np
import pytest

from agent.clock import FakeClock
from agent.trade_driver import TradeDriver
from agent.trade_session import CancelReason, ExpectedItem, TradeSession, TradeState

FRAMES = {
    "ready": "live1.png",
    "confirm": "probe_confirm1.png",
    "committed": "probe_accepted1.png",
    "empty": "sw/sw_00_start.png",
    "cooldown": "sw/sw_03_ready.png",
    "lobby": "shots/s2_16417.png",
    "claim_single": "shots/give_user_t4.png",
    "pending": "shots/pending_dpi120.png",
}


@pytest.fixture(scope="module")
def frames(pytestconfig):
    root = pytestconfig.rootpath / "tests" / "fixtures" / "live800"
    if not root.is_dir():
        pytest.skip("live 800x450 frames not vendored")
    out = {}
    for name, rel in FRAMES.items():
        path = root / rel.replace("/", "_")
        img = cv2.imread(str(path))
        if img is None:
            pytest.skip(f"missing frame fixture: {path}")
        out[name] = img
    return out


class Recorder:
    """A driver that serves one frame and records taps."""

    def __init__(self, frame):
        self.frame = frame
        self.taps: list[tuple[int, int]] = []

    def screenshot(self):
        return self.frame

    def tap(self, x, y):
        self.taps.append((x, y))


class NullReader:
    """Reads nothing. An occupied slot then has no identity, which the driver
    must treat as an unidentified item rather than an absent one."""

    def read(self, image):
        return ""


class ScriptedReader:
    """Returns label/badge text in call order, as read_offer walks the slots.

    read_offer asks for a label then a badge, per occupied slot, in slot order.
    """

    def __init__(self, *values):
        self.values = list(values)
        self.calls = 0

    def read(self, image):
        value = self.values[self.calls] if self.calls < len(self.values) else ""
        self.calls += 1
        return value


# What the live frames actually hold, in slot order.
READY_BOT = ("Frostflame", "", "Luger", "")
CONFIRM_BOT = ("Harvester", "")


def _session(state: TradeState, clock: FakeClock, *, app=(), user=()) -> TradeSession:
    """A leg expecting nothing by default.

    NullReader reads every label as empty, so an empty leg is what "the screen
    agrees with the leg" looks like in these tests. Legs with real items are
    used deliberately, to prove the driver refuses when they do NOT agree.
    """
    session = TradeSession(
        target_username="opbloxbm", app_items=tuple(app), user_items=tuple(user)
    )
    session.enter(state, clock.now())
    return session


def _ready_session(clock):
    return _session(
        TradeState.READY,
        clock,
        app=(ExpectedItem("Frostflame", 1), ExpectedItem("Luger", 1)),
    )


def test_ready_taps_accept_once(frames) -> None:
    clock = FakeClock()
    driver = Recorder(frames["ready"])
    out = TradeDriver(_ready_session(clock), clock=clock).step(
        driver, ScriptedReader(*READY_BOT)
    )
    assert out.action == "accept"
    assert len(driver.taps) == 1
    assert out.state is TradeState.ACCEPTED


def test_ready_does_not_commit(frames) -> None:
    """The dangerous confusion: ACCEPT and ARE YOU SURE share a box."""
    clock = FakeClock()
    out = TradeDriver(_ready_session(clock), clock=clock).step(
        Recorder(frames["ready"]), ScriptedReader(*READY_BOT)
    )
    assert out.state is TradeState.ACCEPTED
    assert not any(name == "trade_committed" for name, _ in out.events)


def test_a_confirm_screen_is_needed_before_committing(frames) -> None:
    """In ACCEPTED, a screen that is not the commit prompt must not be tapped."""
    clock = FakeClock()
    driver = Recorder(frames["ready"])
    out = TradeDriver(_session(TradeState.ACCEPTED, clock), clock=clock).step(
        driver, NullReader()
    )
    assert driver.taps == []
    assert "expected confirm" in out.detail


def test_confirm_commits_and_reports_both_offers(frames) -> None:
    clock = FakeClock()
    driver = Recorder(frames["confirm"])
    session = _session(TradeState.ACCEPTED, clock, app=(ExpectedItem("Harvester", 1),))
    out = TradeDriver(session, clock=clock).step(driver, ScriptedReader(*CONFIRM_BOT))
    assert out.action == "confirm"
    assert len(driver.taps) == 1
    assert out.state is TradeState.CONFIRMING
    assert any(name == "trade_committed" for name, _ in out.events)


def test_an_already_committed_window_is_not_tapped_again(frames) -> None:
    """CANCEL sits where ACCEPT was; tapping it would withdraw our commit."""
    clock = FakeClock()
    driver = Recorder(frames["committed"])
    out = TradeDriver(_session(TradeState.ACCEPTED, clock), clock=clock).step(
        driver, NullReader()
    )
    assert driver.taps == []
    assert out.state is TradeState.CONFIRMING


def test_a_cooldown_window_is_not_accepted(frames) -> None:
    clock = FakeClock()
    driver = Recorder(frames["cooldown"])
    TradeDriver(_session(TradeState.READY, clock), clock=clock).step(driver, NullReader())
    assert driver.taps == []


def test_window_closing_before_commit_is_a_cancel(frames) -> None:
    clock = FakeClock()
    session = _session(TradeState.READY, clock)
    out = TradeDriver(session, clock=clock).step(Recorder(frames["lobby"]), NullReader())
    assert session.state is TradeState.ABORTING
    assert session.cancel_reason is CancelReason.DECLINED_IN_GAME
    assert any(name == "trade_cancelled" for name, _ in out.events)


def test_a_partner_taking_their_time_is_not_treated_as_gone(frames) -> None:
    """A partner still choosing items looks exactly like one who left.

    The game resolves it: it closes the window itself 20-40s after a client
    dies. A timer here would only abort trades that were going to succeed.
    """
    clock = FakeClock()
    session = _ready_session(clock)
    clock.sleep(30)
    driver = Recorder(frames["ready"])

    out = TradeDriver(session, clock=clock).step(driver, ScriptedReader(*READY_BOT))

    assert out.action == "accept"
    assert session.cancel_reason is None


def test_request_that_stops_pending_without_a_window_is_a_decline(frames) -> None:
    clock = FakeClock()
    session = _session(TradeState.REQUESTING, clock)
    out = TradeDriver(session, clock=clock).step(Recorder(frames["lobby"]), NullReader())
    assert session.state is TradeState.ABORTING
    assert any(name == "trade_cancelled" for name, _ in out.events)


def test_a_still_pending_request_keeps_waiting(frames) -> None:
    clock = FakeClock()
    session = _session(TradeState.REQUESTING, clock)
    driver = Recorder(frames["pending"])
    out = TradeDriver(session, clock=clock).step(driver, NullReader())
    assert session.state is TradeState.REQUESTING
    assert driver.taps == []
    assert out.events == []


def test_request_becoming_a_window_advances(frames) -> None:
    clock = FakeClock()
    session = _session(TradeState.REQUESTING, clock)
    out = TradeDriver(session, clock=clock).step(Recorder(frames["ready"]), NullReader())
    assert session.state is TradeState.WINDOW_OPEN
    assert any(name == "trade_window_opened" for name, _ in out.events)


def test_it_refuses_to_accept_an_offer_that_is_not_the_leg(frames) -> None:
    """The leg wants an item; the screen shows none. Do not tap."""
    clock = FakeClock()
    session = _session(TradeState.READY, clock, app=(ExpectedItem("Harvester", 1),))
    driver = Recorder(frames["ready"])

    out = TradeDriver(session, clock=clock).step(driver, NullReader())

    assert driver.taps == []
    assert session.state is TradeState.ABORTING
    assert session.cancel_reason is CancelReason.BOT_MISSING_ITEMS
    assert any(name == "trade_cancelled" for name, _ in out.events)


def test_it_refuses_to_commit_when_the_offer_changed_since_the_accept(frames) -> None:
    """The leg wants an item from the partner; their side is empty. Do not commit."""
    clock = FakeClock()
    session = _session(
        TradeState.ACCEPTED,
        clock,
        app=(ExpectedItem("Harvester", 1),),
        user=(ExpectedItem("Corrupt", 1),),
    )
    driver = Recorder(frames["confirm"])

    out = TradeDriver(session, clock=clock).step(driver, ScriptedReader(*CONFIRM_BOT))

    assert driver.taps == [], "must not commit against an offer it cannot verify"
    assert session.cancel_reason is CancelReason.USER_MISSING_ITEMS
    assert any(name == "trade_cancelled" for name, _ in out.events)


def test_an_unreadable_slot_is_an_unidentified_item_not_an_absent_one(frames) -> None:
    """A slot with something in it that cannot be named must stop the trade."""
    clock = FakeClock()
    session = _session(
        TradeState.READY,
        clock,
        app=(ExpectedItem("Frostflame", 1), ExpectedItem("Luger", 1)),
    )
    driver = Recorder(frames["ready"])

    out = TradeDriver(session, clock=clock).step(driver, NullReader())

    assert driver.taps == []
    assert session.state is TradeState.ABORTING
    assert any(name == "trade_cancelled" for name, _ in out.events)
