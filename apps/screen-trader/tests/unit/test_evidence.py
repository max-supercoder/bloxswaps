"""Frames kept from a completed trade, for a human to check afterwards.

The agent is the only party that ever sees the trade, so if these are not
written at the right moments there is no record of it beyond the rows the API
was told to write.
"""

from __future__ import annotations

import os
import time

import cv2
import numpy as np
import pytest

from screen_trader.clock import FakeClock
from screen_trader.evidence import Evidence, prune
from screen_trader.trade_driver import TradeDriver
from screen_trader.trade_session import ExpectedItem, TradeSession, TradeState


@pytest.fixture(scope="module")
def frames(pytestconfig):
    root = pytestconfig.rootpath / "tests" / "fixtures" / "live800"
    out = {}
    # A REAL commit frame: the partner's accepted notice is up, which the bot
    # now re-reads on the very frame it commits on.
    for name, rel in (
        ("confirm", "commit_partner_accepted800.png"),
        ("claim", "shots_give_user_t4.png"),
    ):
        img = cv2.imread(str(root / rel))
        if img is None:
            pytest.skip(f"missing frame fixture: {rel}")
        out[name] = img
    return out


class Replay:
    """Serves frames in order, and records taps."""

    def __init__(self, *frames):
        self.frames = list(frames)
        self.taps: list[tuple[int, int]] = []

    def screenshot(self):
        return self.frames[0] if len(self.frames) == 1 else self.frames.pop(0)

    def tap(self, x, y):
        self.taps.append((x, y))


class ScriptedReader:
    def __init__(self, *values):
        self.values = list(values)
        self.calls = 0

    def read(self, image):
        value = self.values[self.calls] if self.calls < len(self.values) else ""
        self.calls += 1
        return value


def test_the_commit_frame_is_kept_before_the_tap(frames, tmp_path) -> None:
    """Taken with both offers still whole; a frame after the tap shows a
    window already tearing down."""
    clock = FakeClock()
    session = TradeSession(
        target_username="opbloxbm",
        app_items=(ExpectedItem("Harvester", 1, category="knife"),),
        user_items=(),
    )
    session.enter(TradeState.ACCEPTED, clock.now())
    session.reported_offers = {
        "botItems": [{"name": "Harvester", "quantity": 1, "category": "knife"}],
        "userItems": [],
    }
    session.accept_approved = True
    evidence = Evidence("trade-1", root=tmp_path)
    driver = Replay(frames["confirm"])

    out = TradeDriver(session, clock=clock, evidence=evidence).step(
        driver, ScriptedReader("Harvester", "")
    )

    assert out.action == "confirm"
    assert evidence.files == ["00_commit.jpg"]
    kept = cv2.imread(str(evidence.dir / "00_commit.jpg"))
    assert kept.shape == frames["confirm"].shape


def test_every_claim_modal_is_kept(frames, tmp_path) -> None:
    """The window is gone by the time items are claimed, so the modals are the
    only witness to the incoming half."""
    clock = FakeClock()
    session = TradeSession(target_username="opbloxbm", app_items=(), user_items=())
    session.enter(TradeState.CONFIRMING, clock.now())
    evidence = Evidence("trade-2", root=tmp_path)
    lobby = np.zeros_like(frames["claim"])
    driver = Replay(lobby, frames["claim"], lobby)

    out = TradeDriver(session, clock=clock, evidence=evidence).step(
        driver, ScriptedReader("Harvester", "")
    )

    assert evidence.files == ["00_claim.jpg"]
    (_name, payload), = out.events
    assert payload["evidence"] == ["00_claim.jpg"]


def test_a_driver_without_evidence_still_completes(frames, tmp_path) -> None:
    """Keeping frames is a side channel; a trade must not depend on it."""
    clock = FakeClock()
    session = TradeSession(target_username="opbloxbm", app_items=(), user_items=())
    session.enter(TradeState.CONFIRMING, clock.now())
    lobby = np.zeros_like(frames["claim"])

    out = TradeDriver(session, clock=clock).step(Replay(lobby), ScriptedReader())

    assert out.state is TradeState.DONE
    (_name, payload), = out.events
    assert payload["evidence"] == []


def test_prune_removes_only_what_is_past_the_window(tmp_path) -> None:
    frame = np.zeros((8, 8, 3), dtype=np.uint8)
    old, recent = Evidence("old", root=tmp_path), Evidence("recent", root=tmp_path)
    old.keep(frame, "commit")
    recent.keep(frame, "commit")
    stale = time.time() - 40 * 86400
    os.utime(old.dir, (stale, stale))

    assert prune(tmp_path, keep_days=30) == 1
    assert not old.dir.exists()
    assert recent.dir.exists()


def test_a_committed_leg_never_cancels_itself_however_it_closed(frames, tmp_path) -> None:
    """After the commit tap the items may ALREADY have moved, so a committed
    session must report and let the API judge - never cancel itself.

    A cancel here is not a neutral act: the backend deallocates the leg's
    reservation on it, so a receipt that merely arrived late would hand the
    items over and release the stock as though nothing had happened. The window
    closing is no evidence either way, because a partner declining at ARE YOU
    SURE closes it exactly as a settled trade does. Only stock separates them,
    and only the API can read it."""
    clock = FakeClock()
    session = TradeSession(
        target_username="opbloxbm",
        app_items=(),
        user_items=(ExpectedItem("Nova", 1),),
    )
    session.enter(TradeState.CONFIRMING, clock.now())
    session.reported_offers = {
        "botItems": [],
        "userItems": [{"name": "Nova", "quantity": 1, "category": "weapons"}],
    }
    lobby = np.zeros_like(frames["claim"])

    out = TradeDriver(session, clock=clock).step(Replay(lobby), ScriptedReader())

    (name, payload), = out.events
    assert name == "trade_completed"
    # The empty receipt is REPORTED, not acted on. tradeItems is what was on
    # screen at the commit, which is an observation and not a claim that it
    # moved: the API used to accept it as settlement proof, which credited a
    # user who accepted and then declined at ARE YOU SURE.
    assert payload["receivedItems"] == []
    assert payload["tradeItems"] == session.reported_offers
    assert out.detail == "closed_without_receipt"


def test_a_give_only_leg_reports_without_claiming_it_settled(frames, tmp_path) -> None:
    """A give-only leg pays this bot nothing, so it has no receipt either way
    and the screen cannot witness it at all: the payout lands in the PARTNER's
    inventory, which no bot can see. The agent reports what it observed and does
    not cancel - the API settles this one against the bot's own stock, read by
    the lobby owner. Refusing here instead would strand every withdrawal."""
    clock = FakeClock()
    session = TradeSession(
        target_username="opbloxbm",
        app_items=(ExpectedItem("Nova", 1),),
        user_items=(),
    )
    session.enter(TradeState.CONFIRMING, clock.now())
    session.reported_offers = {
        "botItems": [{"name": "Nova", "quantity": 1, "category": "weapons"}],
        "userItems": [],
    }
    lobby = np.zeros_like(frames["claim"])

    out = TradeDriver(session, clock=clock).step(Replay(lobby), ScriptedReader())

    (name, payload), = out.events
    assert name == "trade_completed"
    assert payload["tradeItems"] == session.reported_offers
    # An observation, never a claim that it settled. The API proves that part.
    assert payload["receivedItems"] == []
    assert out.detail == "closed_without_receipt"
