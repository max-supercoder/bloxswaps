"""One screen, one trade.

Measured live: two legs were dispatched to this bot at once. A request naming
the second player replaced the session, the replacement adopted the window that
was already open - the FIRST player's - and an item from one leg was tapped
into the other player's trade.
"""

from __future__ import annotations

import tempfile
from pathlib import Path

import numpy as np
import pytest

from screen_trader.actions import ActionError, ActionRequest
from screen_trader.settlement import SettlementJournal
from screen_trader.runner import AgentRunner
from screen_trader.trade_session import TradeSession, TradeState


class _Identity:
    id = "11547314364"
    name = "2namm3ako"
    socket_url = "ws://localhost:3002"
    auth_token = "token"


class _Driver:
    def screenshot(self) -> np.ndarray:
        return np.zeros((450, 800, 3), dtype=np.uint8)


def _runner() -> AgentRunner:
    runner = AgentRunner.__new__(AgentRunner)
    runner.session = None
    runner.trade = None
    runner.bot_trade_id = None
    runner.identity = _Identity()
    runner.driver = _Driver()
    runner.reader = object()
    runner.clock = None
    runner.tab = None
    # Every trade this runner opens is witnessed, so the driver it builds needs
    # one. tmp-free: these tests never reach a commit, so nothing is written.
    runner.journal = SettlementJournal(Path(tempfile.gettempdir()) / "st-tests")
    return runner


def _request(player: str) -> ActionRequest:
    return ActionRequest(
        message_id="",
        action="send_trade_request",
        data={"playerName": player, "robloxUserId": "5305925299", "userItems": []},
    )


# A driver that is not None, so "runner.trade is None" after a refusal proves
# nothing was built rather than proving the stub returns None.
DRIVER = object()


def _open_window(monkeypatch, partner: str) -> None:
    monkeypatch.setattr("screen_trader.runner.detect_trade_window", lambda frame: object())
    monkeypatch.setattr("screen_trader.runner.partner_on_screen", lambda frame, reader: partner)
    monkeypatch.setattr("screen_trader.runner.Evidence", lambda name: None)
    monkeypatch.setattr("screen_trader.runner.TradeDriver", lambda *a, **k: DRIVER)


class _Clock:
    def now(self) -> float:
        return 0.0


def test_a_second_players_leg_is_refused_while_a_window_is_open() -> None:
    runner = _runner()
    runner.session = TradeSession(
        target_username="opbloxbm", app_items=(), user_items=(), bot_trade_id=430
    )
    runner.session.enter(TradeState.WINDOW_OPEN, 0.0)

    with pytest.raises(ActionError) as caught:
        runner._send_trade_request(_request("SwirlyBloxRbx"))

    assert "opbloxbm" in str(caught.value)
    # And the leg it was already running is still the one it holds.
    assert runner.session.target_username == "opbloxbm"


def test_a_window_belonging_to_someone_else_is_not_adopted(monkeypatch) -> None:
    """The specific step that moved an item into the wrong trade."""
    runner = _runner()
    runner.clock = _Clock()
    _open_window(monkeypatch, partner="opbloxbm")

    with pytest.raises(ActionError) as caught:
        runner._send_trade_request(_request("SwirlyBloxRbx"))

    assert "opbloxbm" in str(caught.value)
    # Nothing may be left behind. A session in IDLE carries no deadline, and
    # state.tick routes every window, claim and lobby frame to the driver the
    # moment one exists - so a refusal that installs either of these stops the
    # stale-window closer AND the anti-AFK respawn, and nothing can clear it.
    assert runner.session is None and runner.trade is None


def test_an_unreadable_header_is_not_taken_as_agreement(monkeypatch) -> None:
    """Empty means unknown, which is not evidence that the window is ours."""
    runner = _runner()
    runner.clock = _Clock()
    _open_window(monkeypatch, partner="")

    with pytest.raises(ActionError):
        runner._send_trade_request(_request("SwirlyBloxRbx"))

    assert runner.session is None and runner.trade is None


def test_a_refused_window_leaves_an_earlier_session_untouched(monkeypatch) -> None:
    """A leg still only asking is replaceable, but not by a refusal: the run
    that raises must not half-swap the session it is refusing to start."""
    runner = _runner()
    runner.clock = _Clock()
    runner.session = TradeSession(
        target_username="opbloxbm", app_items=(), user_items=(), bot_trade_id=430
    )
    runner.session.enter(TradeState.REQUESTING, 0.0)
    _open_window(monkeypatch, partner="opbloxbm")

    with pytest.raises(ActionError):
        runner._send_trade_request(_request("SwirlyBloxRbx"))

    assert runner.session.target_username == "opbloxbm"
    assert runner.trade is None


def test_the_players_own_window_is_still_adopted(monkeypatch) -> None:
    runner = _runner()
    runner.clock = _Clock()
    _open_window(monkeypatch, partner="SwirlyBloxRbx")

    assert runner._send_trade_request(_request("SwirlyBloxRbx")) == {
        "action": "send_trade_request",
        "playerName": "SwirlyBloxRbx",
    }
    assert runner.session.state is TradeState.WINDOW_OPEN


def test_a_leg_that_is_only_asking_is_still_replaced(monkeypatch) -> None:
    """Nothing is open yet, so there is no window to steal and no reason to
    make the API wait for a player who may never answer."""
    runner = _runner()
    runner.clock = _Clock()
    runner.session = TradeSession(
        target_username="opbloxbm", app_items=(), user_items=(), bot_trade_id=430
    )
    runner.session.enter(TradeState.REQUESTING, 0.0)
    _open_window(monkeypatch, partner="SwirlyBloxRbx")

    runner._send_trade_request(_request("SwirlyBloxRbx"))

    assert runner.session.target_username == "SwirlyBloxRbx"
