"""Minimal Scene FSM: classify_scene + legal transitions + tick (spec §36)."""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
import pytest

from agent.clock import FakeClock
from agent.cooldown import AcceptCooldown
from agent.hit_targets import point
from agent.state import (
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
    assert driver.taps == [point("accept_request")]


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


def test_tick_lobby_ensures_mode(specs) -> None:
    lobby = _bgr(specs["lobby"].path)
    before = _bgr(specs["server_setting_before_toggle"].path)
    after = _bgr(specs["server_setting_after_toggle"].path)
    clock = FakeClock()
    # ScriptedDriver holds frame until tap: tick + ensure_lobby_mode share
    # the first lobby frame, then open_server → before → toggle → after.
    driver = ScriptedDriver([lobby, before, after, lobby])
    result = tick(driver, clock=clock)
    assert result.scene == Scene.LOBBY
    assert result.ok
    assert result.action == "lobby_mode"
    assert point("open_server") in result.taps
    assert point("toggle_lobby") in result.taps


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


def test_is_legal_transition_boot_and_specials() -> None:
    assert is_legal_transition(None, Scene.LOBBY)
    assert is_legal_transition(Scene.LOBBY, Scene.UNKNOWN)
    assert is_legal_transition(Scene.TRADE_WINDOW, Scene.DISCONNECT)
    assert is_legal_transition(Scene.LOBBY, Scene.TRADE_REQUEST)
    assert is_legal_transition(Scene.TRADE_REQUEST, Scene.TRADE_WINDOW)
    assert not is_legal_transition(Scene.TRADE_WINDOW, Scene.TRADE_REQUEST)
    assert not is_legal_transition(Scene.TRADE_WINDOW, Scene.DEVICE_SELECT)
    assert not is_legal_transition(Scene.DEVICE_SELECT, Scene.TRADE_WINDOW)


def test_allowed_next_covers_all_scenes() -> None:
    assert set(ALLOWED_NEXT) == set(Scene)


def test_state_machine_rejects_illegal_and_keeps_scene() -> None:
    sm = StateMachine()
    boot = sm.consider(Scene.TRADE_WINDOW)
    assert boot.accepted and boot.reason == "boot"
    assert sm.scene == Scene.TRADE_WINDOW

    bad = sm.consider(Scene.TRADE_REQUEST)
    assert not bad.accepted
    assert bad.reason == "illegal"
    assert sm.scene == Scene.TRADE_WINDOW
    assert sm.illegal_count == 1

    ok = sm.consider(Scene.LOBBY)
    assert ok.accepted
    assert sm.scene == Scene.LOBBY


def test_state_machine_allows_unknown_soft() -> None:
    sm = StateMachine(scene=Scene.LOBBY)
    decision = sm.consider(Scene.UNKNOWN)
    assert decision.accepted
    assert decision.reason == "unknown_soft"
    assert sm.scene == Scene.UNKNOWN


def test_tick_illegal_transition_skips_handler(specs, tmp_path: Path) -> None:
    """TRADE_WINDOW → TRADE_REQUEST is illegal: soft-capture, no accept tap."""
    request = _bgr(specs["trade_request"].path)
    clock = FakeClock()
    driver = ScriptedDriver([request])
    sm = StateMachine(scene=Scene.TRADE_WINDOW)
    result = tick(
        driver,
        clock=clock,
        policy="accept",
        sm=sm,
        unknown_dir=tmp_path,
    )
    assert result.ok
    assert result.action == "illegal_transition"
    assert result.transition_accepted is False
    assert result.scene == Scene.TRADE_REQUEST
    assert result.from_scene == Scene.TRADE_WINDOW
    assert driver.taps == []
    assert sm.scene == Scene.TRADE_WINDOW
    assert sm.illegal_count == 1
    assert result.unknown_path is not None
    assert result.unknown_path.is_file()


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
    assert driver.taps == [point("accept_request")]
    assert sm.scene == Scene.TRADE_REQUEST
