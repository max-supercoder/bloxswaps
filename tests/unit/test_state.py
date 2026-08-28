"""Minimal Scene FSM: classify_scene + legal transitions + tick (spec §36)."""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
import pytest

from agent.clock import FakeClock
from agent.join import LOADING_STALL_S
from agent.hit_targets import point
from agent.state import (
    RESPAWN_INTERVAL_S,
    EXPECTED_WINDOW_S,
    ALLOWED_NEXT,
    Scene,
    StateMachine,
    classify_scene,
    is_legal_transition,
    tick,
)
from agent.templates_registry import list_templates, resolve_template_root
from tests.harness.fake_driver import FakeDriver
from tests.harness.scripted_driver import ScriptedDriver


def _bgr(path: Path) -> np.ndarray:
    img = cv2.imread(str(path), cv2.IMREAD_COLOR)
    assert img is not None, path
    return img


@pytest.fixture(scope="module")
def specs():
    root = resolve_template_root()
    return list_templates(root)


def test_classify_scene_priority(specs) -> None:
    assert classify_scene(_bgr(specs["disconnect"].path)) == Scene.DISCONNECT
    assert classify_scene(_bgr(specs["trade_window_empty"].path)) == Scene.TRADE_WINDOW
    assert classify_scene(_bgr(specs["trade_request"].path)) == Scene.TRADE_REQUEST
    assert classify_scene(_bgr(specs["device_select"].path)) == Scene.DEVICE_SELECT
    assert classify_scene(_bgr(specs["loading_1"].path)) == Scene.LOADING
    assert classify_scene(_bgr(specs["lobby"].path)) == Scene.LOBBY


def test_the_in_game_loading_screen_is_loading_not_unknown() -> None:
    """MM2's "Loading Character..." is a different screen from Roblox's splash.

    Only the splash was captured, so a booting bot sat in UNKNOWN — soft, but it
    left the agent unable to tell "still coming up" from "stuck". Live frame.
    """
    root = Path(__file__).resolve().parents[1] / "fixtures" / "live800"

    assert classify_scene(_bgr(root / "loading_character800.png")) == Scene.LOADING


class _Screen:
    """Serves one 800x450 frame. FakeDriver asserts the 1600x900 contract, and
    these are live captures at the resolution the fleet actually renders."""

    def __init__(self, frame):
        self.frame = frame

    def screenshot(self):
        return self.frame

    def tap(self, x, y):
        pass


def test_a_loading_screen_that_never_clears_is_rejoined() -> None:
    """MM2 sits on "Loading Character..." indefinitely when a join is lost.

    Nothing on screen distinguishes that from a slow join, so it is judged on
    how long the scene has held, and only another join clears it.
    """
    root = Path(__file__).resolve().parents[1] / "fixtures" / "live800"
    frame = _bgr(root / "loading_character800.png")
    clock = FakeClock()
    sm = StateMachine()
    driver = _Screen(frame)
    joins = []

    first = tick(driver, clock=clock, sm=sm, rejoin=lambda: joins.append(clock.now()))
    assert first.action == "loading"
    assert joins == []

    clock.sleep(LOADING_STALL_S + 1)
    second = tick(driver, clock=clock, sm=sm, rejoin=lambda: joins.append(clock.now()))

    assert second.action == "rejoin"
    assert len(joins) == 1


def test_classify_scene_unknown_noise() -> None:
    frame = np.zeros((900, 1600, 3), dtype=np.uint8)
    frame[:, :] = (17, 33, 51)
    assert classify_scene(frame) == Scene.UNKNOWN


def test_tick_disconnect_taps_reconnect(specs) -> None:
    frame = _bgr(specs["disconnect"].path)
    clock = FakeClock()
    driver = ScriptedDriver([frame, frame])
    result = tick(driver, clock=clock)
    assert result.scene == Scene.DISCONNECT
    assert result.ok
    assert result.action == "reconnect"
    assert result.detail == "tapped"
    assert driver.taps == [point("tap_reconnect")]


def test_tick_trade_request_accept(specs) -> None:
    request = _bgr(specs["trade_request"].path)
    window = _bgr(specs["trade_window_empty"].path)
    clock = FakeClock()
    driver = ScriptedDriver([request, window])
    result = tick(driver, clock=clock, policy="accept")
    assert result.scene == Scene.TRADE_REQUEST
    assert result.ok
    assert result.action == "trade_request"
    assert result.detail == "accepted_window"
    # The button is located rather than assumed, so the tap is its measured
    # centre; it has to agree with the pinned coordinate, not equal it.
    (tap,) = driver.taps
    pinned = point("accept_request")
    assert max(abs(tap[0] - pinned[0]), abs(tap[1] - pinned[1])) <= 8, (tap, pinned)


def test_tick_device_select_taps_tablet(specs) -> None:
    frame = _bgr(specs["device_select"].path)
    clock = FakeClock()
    driver = ScriptedDriver([frame, frame])
    result = tick(driver, clock=clock)
    assert result.scene == Scene.DEVICE_SELECT
    assert result.ok
    assert result.action == "tablet_choice"
    assert result.detail.startswith("tapped_")
    assert driver.taps == [point("tap_tablet")]


def test_tick_lobby_is_idle_and_taps_nothing(specs) -> None:
    """Server Settings render only for the VIP server's owner, and this agent is
    never the owner, so the lobby is an idle scene rather than a gear to tap."""
    lobby = _bgr(specs["lobby"].path)
    driver = ScriptedDriver([lobby])
    result = tick(driver, clock=FakeClock())
    assert result.scene == Scene.LOBBY
    assert result.ok
    assert result.action == "lobby"
    assert result.taps == []


def test_tick_loading_waits(specs) -> None:
    frame = _bgr(specs["loading_1"].path)
    clock = FakeClock()
    driver = FakeDriver([frame])
    result = tick(driver, clock=clock)
    assert result.scene == Scene.LOADING
    assert result.ok
    assert result.action == "loading"
    assert result.detail == "wait"
    assert driver.taps == []


def test_tick_unknown_captures_soft(tmp_path: Path) -> None:
    frame = np.zeros((900, 1600, 3), dtype=np.uint8)
    frame[:, :] = (9, 18, 27)
    clock = FakeClock()
    driver = FakeDriver([frame])
    result = tick(
        driver,
        clock=clock,
        unknown_dir=tmp_path,
        serial="127.0.0.1:16416",
    )
    assert result.scene == Scene.UNKNOWN
    assert result.ok
    assert result.action == "unknown"
    assert result.detail == "captured"
    assert result.unknown_path is not None
    assert result.unknown_path.is_file()
    assert driver.taps == []
    # Soft: no abort — tick returned ok.
    assert list(tmp_path.glob("unknown_*.png"))


def test_an_unexpected_sequence_is_noted_but_still_acted_on() -> None:
    """A scene is read from its own anchor on the frame in front of the agent,
    so a scene that was READ is real whether or not the previous one predicted
    it.

    MEASURED on the agent's own captures: a REAL incoming trade request, Accept
    and Decline on screen, arrived while the machine's last scene was the join
    prompt. `join_prompt -> trade_request` was not in the table, the request was
    refused for 20 consecutive seconds until it expired, and one trade was lost.
    """
    from agent.state import is_expected_transition

    assert is_expected_transition(None, Scene.LOBBY)
    assert is_expected_transition(Scene.LOBBY, Scene.TRADE_REQUEST)
    assert is_expected_transition(Scene.TRADE_REQUEST, Scene.TRADE_WINDOW)

    # Surprising, and every one of these has been seen live.
    assert not is_expected_transition(Scene.TRADE_WINDOW, Scene.TRADE_REQUEST)
    assert not is_expected_transition(Scene.JOIN_PROMPT, Scene.TRADE_REQUEST)

    # And none of them is a reason to do nothing.
    assert is_legal_transition(Scene.TRADE_WINDOW, Scene.TRADE_REQUEST)
    assert is_legal_transition(Scene.JOIN_PROMPT, Scene.TRADE_REQUEST)
    assert is_legal_transition(Scene.DEVICE_SELECT, Scene.TRADE_WINDOW)


def test_allowed_next_covers_all_scenes() -> None:
    assert set(ALLOWED_NEXT) == set(Scene)


def test_the_machine_counts_a_surprise_and_follows_the_screen() -> None:
    sm = StateMachine()
    boot = sm.consider(Scene.TRADE_WINDOW)
    assert boot.accepted and boot.reason == "boot"
    assert sm.scene == Scene.TRADE_WINDOW

    surprising = sm.consider(Scene.TRADE_REQUEST)
    assert surprising.accepted, "the request is on the screen; refusing it loses a trade"
    assert surprising.reason == "unexpected"
    assert sm.scene == Scene.TRADE_REQUEST, "the machine follows what was read"
    assert sm.illegal_count == 1, "and it is still counted, so it can be looked at"

    ok = sm.consider(Scene.LOBBY)
    assert ok.accepted
    assert sm.scene == Scene.LOBBY


def test_state_machine_allows_unknown_soft() -> None:
    sm = StateMachine(scene=Scene.LOBBY)
    decision = sm.consider(Scene.UNKNOWN)
    assert decision.accepted
    assert decision.reason == "unknown_soft"
    assert sm.scene == Scene.UNKNOWN


def test_tick_acts_on_a_request_that_arrives_out_of_sequence(
    specs, tmp_path: Path
) -> None:
    """TRADE_WINDOW -> TRADE_REQUEST is surprising, and the request is still real.

    This used to soft-capture and skip the handler. Measured live on
    join_prompt -> trade_request: 20 seconds of refusing a request that was on
    the screen, until it expired.
    """
    request = _bgr(specs["trade_request"].path)
    clock = FakeClock()
    driver = ScriptedDriver([request] * 6)
    sm = StateMachine(scene=Scene.TRADE_WINDOW)
    result = tick(
        driver,
        clock=clock,
        policy="decline",
        sm=sm,
        unknown_dir=tmp_path,
    )
    assert result.transition_accepted is True
    assert result.scene == Scene.TRADE_REQUEST
    assert sm.scene == Scene.TRADE_REQUEST
    assert sm.illegal_count == 1, "counted, so an odd sequence can still be found"
    assert result.action == "trade_request", "and the request was handled"


def test_tick_legal_transition_dispatches(specs) -> None:
    request = _bgr(specs["trade_request"].path)
    window = _bgr(specs["trade_window_empty"].path)
    clock = FakeClock()
    driver = ScriptedDriver([request, window])
    sm = StateMachine(scene=Scene.LOBBY)
    result = tick(driver, clock=clock, policy="accept", sm=sm)
    assert result.ok
    assert result.transition_accepted
    assert result.action == "trade_request"
    assert result.detail == "accepted_window"
    # The button is located rather than assumed, so the tap is its measured
    # centre; it has to agree with the pinned coordinate, not equal it.
    (tap,) = driver.taps
    pinned = point("accept_request")
    assert max(abs(tap[0] - pinned[0]), abs(tap[1] - pinned[1])) <= 8, (tap, pinned)
    assert sm.scene == Scene.TRADE_REQUEST


def test_a_live_trade_owns_the_window_and_the_claims() -> None:
    """The trade FSM is a tenant of one branch, not a second loop: it is handed
    the frame the tick already captured and takes at most one action with it."""
    root = Path(__file__).resolve().parents[1] / "fixtures" / "live800"
    frame = _bgr(root / "live1.png")

    class Trade:
        def __init__(self):
            self.frames = []

        def step(self, driver, reader, given):
            self.frames.append(given)
            from agent.trade_driver import TickOutcome
            from agent.trade_session import TradeState as TS

            return TickOutcome(state=TS.READY, action="report", detail="awaiting approval")

    trade = Trade()
    driver = _Screen(frame)

    result = tick(driver, clock=FakeClock(), trade=trade)

    assert result.action == "report"
    assert len(trade.frames) == 1, "the driver must reuse the tick's frame"
    assert trade.frames[0] is frame


def test_a_window_from_a_player_with_no_trade_is_closed_at_once() -> None:
    """Nothing legitimate can be tapped without a leg, and the window covers the
    leaderboard every later request is sent from - so holding it costs trades.

    The API sends the names it has an approved trade with; nobody is on that
    list here, so there is nothing to wait for."""
    root = Path(__file__).resolve().parents[1] / "fixtures" / "live800"
    driver = _Screen(_bgr(root / "live1.png"))

    result = tick(
        driver,
        clock=FakeClock(),
        sm=StateMachine(),
        expected_traders=frozenset(),
    )

    assert result.action == "leave_trade_window"
    assert result.taps, "it must actually tap DECLINE"


def test_a_window_is_waited_on_while_the_api_has_not_answered() -> None:
    """An EMPTY list says "nobody here is owed a trade". None says the API has
    not been heard from, and the two are not the same thing.

    Measured live: treating them alike declined a real trade 1.3s before its leg
    arrived, because the agent accepts an INCOMING request and the window
    therefore opens before any leg exists."""
    root = Path(__file__).resolve().parents[1] / "fixtures" / "live800"
    driver = _Screen(_bgr(root / "live1.png"))

    result = tick(driver, clock=FakeClock(), sm=StateMachine())

    assert result.detail == "no_leg", "unknown must not be read as 'no trade'"
    assert not result.taps


def test_an_idle_lobby_respawns_on_the_interval() -> None:
    """Roblox kicks an idle client after 20 minutes and screenshots are not
    input, so a bot that only watches gets kicked. Measured today: three kicks
    in one afternoon, because nothing ever called respawn."""
    root = Path(__file__).resolve().parents[1] / "fixtures" / "live800"
    driver = _Screen(_bgr(root / "shots_s2_16417.png"))
    clock, sm = FakeClock(), StateMachine()

    assert tick(driver, clock=clock, sm=sm).action == "respawn"

    clock.sleep(RESPAWN_INTERVAL_S - 1)
    assert tick(driver, clock=clock, sm=sm).action == "lobby"

    clock.sleep(2)
    assert tick(driver, clock=clock, sm=sm).action == "respawn"


def test_a_live_trade_is_never_interrupted_to_respawn() -> None:
    """The Roblox menu draws over the trade window, so a respawn mid-trade is an
    input the trade FSM did not ask for."""
    root = Path(__file__).resolve().parents[1] / "fixtures" / "live800"
    driver = _Screen(_bgr(root / "shots_s2_16417.png"))
    clock, sm = FakeClock(), StateMachine()
    clock.sleep(RESPAWN_INTERVAL_S * 10)

    class Trade:
        def step(self, *_args):
            from agent.trade_driver import TickOutcome
            from agent.trade_session import TradeState as TS

            return TickOutcome(state=TS.READY, action="report")

    # The lobby belongs to the trade while one is live — a session waiting for
    # the partner reads the pending panel there. What must never happen is the
    # menu opening over it.
    assert tick(driver, clock=clock, sm=sm, trade=Trade()).action != "respawn"


def test_a_respawn_that_was_never_confirmed_is_not_a_respawn() -> None:
    """Tapping the menu's Respawn raises "Are you sure you want to respawn your
    character?" and the menu tabs are GONE behind it. So "the menu closed" is
    satisfied by the dialog itself, and the old code reported success while the
    modal sat there unanswered — seen live, three idle kicks in one afternoon."""
    root = Path(__file__).resolve().parents[1] / "fixtures" / "live800"
    dialog = _bgr(root / "respawn_confirm800.png")

    from agent.lobby_flow import detect_roblox_menu, respawn

    assert detect_roblox_menu(dialog) is None, "the dialog hides the menu tabs"

    result = respawn(_Screen(dialog), clock=FakeClock())

    # Whatever it reports, it must not be success: nothing on this screen has
    # respawned and the dialog is still waiting to be answered.
    assert not result.ok
    assert result.detail != "respawned"


def test_a_window_from_an_expected_trader_is_waited_on(monkeypatch) -> None:
    """The API has an approved trade with this player, so the leg is on its way.

    Closing here is worse than waiting: a stray window costs seconds, a window
    closed on a real trade costs the trade."""
    import agent.trade_window as tw

    root = Path(__file__).resolve().parents[1] / "fixtures" / "live800"
    driver = _Screen(_bgr(root / "live1.png"))
    clock, sm = FakeClock(), StateMachine()
    monkeypatch.setattr(tw, "partner_on_screen", lambda frame, reader: "opbloxbm")

    held = tick(
        driver,
        clock=clock,
        sm=sm,
        reader=object(),
        expected_traders=frozenset({"opbloxbm"}),
    )
    assert held.detail == "no_leg", "a real trade must be waited for"

    # But not forever: a leg that never arrives still has to release the bot.
    clock.sleep(EXPECTED_WINDOW_S + 1)
    result = tick(
        driver,
        clock=clock,
        sm=sm,
        reader=object(),
        expected_traders=frozenset({"opbloxbm"}),
    )
    assert result.action == "leave_trade_window"
    assert result.taps, "it must actually tap DECLINE"


def test_a_join_that_flaps_between_the_app_and_loading_still_ages() -> None:
    """MEASURED on the agent's own captures: 814 consecutive frames of the
    Roblox app home screen, 203 SECONDS, no action and no rejoin, while a leg
    was live on the backend. The two labels alternate while a join limps along,
    and `held_for` restarts on every change - so the stall clock was reset by
    the very flapping that proves it is stuck."""
    from agent.join import LOADING_STALL_S
    from agent.state import Scene, StateMachine

    sm = StateMachine()
    sm.consider(Scene.LOBBY, 0.0)
    assert sm.out_of_game_for(0.0) == 0.0

    at = 1.0
    sm.consider(Scene.ROBLOX_APP, at)
    for step in range(1, 40):
        at += LOADING_STALL_S / 8
        sm.consider(Scene.LOADING if step % 2 else Scene.ROBLOX_APP, at)

    assert sm.held_for(at) < LOADING_STALL_S, "each label is young"
    assert sm.out_of_game_for(at) >= LOADING_STALL_S, "the condition is not"

    sm.consider(Scene.LOBBY, at + 1)
    assert sm.out_of_game_for(at + 1) == 0.0, "back in the game clears it"
