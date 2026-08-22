"""Trade request / window / reconnect flow (spec §36.3)."""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
import pytest

from agent.clock import FakeClock
from agent.cooldown import AcceptCooldown
from agent.hit_targets import point
from agent.templates_registry import ACCEPT_COOLDOWN_S, list_templates, resolve_template_root
from agent.trade_flow import (
    classify_trade_scene,
    detect_disconnect,
    detect_trade_request,
    detect_trade_window,
    ensure_reconnect,
    handle_trade_request,
    handle_trade_window,
    run_trade_step,
)
from agent.vision import detect_accept_ready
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


def test_detect_trade_request(specs) -> None:
    frame = _bgr(specs["trade_request"].path)
    hit = detect_trade_request(frame)
    assert hit is not None
    assert hit.template_id in ("trade_request", "trade_request_accept", "trade_request_sidebar")
    assert detect_trade_request(_bgr(specs["lobby"].path)) is None


def test_detect_trade_window_kinds(specs) -> None:
    assert detect_trade_window(_bgr(specs["trade_window_empty"].path)) == "empty"
    assert detect_trade_window(_bgr(specs["trade_window_filled_cooldown"].path)) == (
        "filled_cooldown"
    )
    assert detect_trade_window(_bgr(specs["trade_window_filled_ready"].path)) == (
        "filled_ready"
    )
    # Confirm must win over filled_ready (templates collide ~0.99).
    assert detect_trade_window(_bgr(specs["trade_window_confirm"].path)) == "confirm"
    assert detect_trade_window(_bgr(specs["lobby"].path)) is None


def test_detect_disconnect(specs) -> None:
    assert detect_disconnect(_bgr(specs["disconnect"].path)) is not None
    assert detect_disconnect(_bgr(specs["lobby"].path)) is None


def test_detect_accept_ready_wired(specs) -> None:
    cool = _bgr(specs["trade_window_filled_cooldown"].path)
    ready = _bgr(specs["trade_window_filled_ready"].path)
    assert detect_accept_ready(cool) is False
    assert detect_accept_ready(ready) is True


def test_handle_trade_request_accept(specs) -> None:
    request = _bgr(specs["trade_request"].path)
    window = _bgr(specs["trade_window_empty"].path)
    clock = FakeClock()
    driver = ScriptedDriver([request, window])
    result = handle_trade_request(driver, policy="accept", clock=clock)
    assert result.ok, result.detail
    assert result.detail == "accepted_window"
    assert driver.taps == [point("accept_request")]


def test_handle_trade_request_decline(specs) -> None:
    request = _bgr(specs["trade_request"].path)
    lobby = _bgr(specs["lobby"].path)
    clock = FakeClock()
    driver = ScriptedDriver([request, lobby])
    result = handle_trade_request(driver, policy="decline", clock=clock)
    assert result.ok, result.detail
    assert result.detail == "declined"
    assert driver.taps == [point("decline_request")]


def test_handle_trade_window_waits_cooldown_then_accept_confirm(specs) -> None:
    cool = _bgr(specs["trade_window_filled_cooldown"].path)
    ready = _bgr(specs["trade_window_filled_ready"].path)
    confirm = _bgr(specs["trade_window_confirm"].path)
    clock = FakeClock()
    cooldown = AcceptCooldown(clock=clock, duration_s=ACCEPT_COOLDOWN_S)
    # FakeDriver advances per screenshot — cooldown → ready → confirm.
    driver = FakeDriver([cool, ready, confirm])
    result = handle_trade_window(driver, cooldown, clock=clock, timeout_s=30.0)
    assert result.ok, result.detail
    assert result.detail == "confirmed"
    assert point("accept_trade") in driver.taps
    assert point("confirm_trade") in driver.taps
    assert driver.taps.index(point("accept_trade")) < driver.taps.index(
        point("confirm_trade")
    )
    # Cooldown sleep happened before Accept.
    assert any(s >= ACCEPT_COOLDOWN_S - 0.01 for s in clock.sleeps)


def test_handle_trade_window_never_accepts_during_cooldown(specs) -> None:
    cool = _bgr(specs["trade_window_filled_cooldown"].path)
    clock = FakeClock()
    cooldown = AcceptCooldown(clock=clock, duration_s=ACCEPT_COOLDOWN_S)
    # ScriptedDriver holds cooldown frame until a tap — Accept must never fire.
    driver = ScriptedDriver([cool])
    result = handle_trade_window(driver, cooldown, clock=clock, timeout_s=8.0)
    assert point("accept_trade") not in driver.taps
    assert driver.taps == []
    assert result.ok is False
    assert result.detail == "accept_timeout"


def test_handle_trade_window_ready_requires_cooldown_clear(specs) -> None:
    """Even if frame looks ready, AcceptCooldown can still block the tap."""
    ready = _bgr(specs["trade_window_filled_ready"].path)
    confirm = _bgr(specs["trade_window_confirm"].path)
    clock = FakeClock()
    cooldown = AcceptCooldown(clock=clock, duration_s=ACCEPT_COOLDOWN_S)
    cooldown.note_offer_change(side="either")
    assert not cooldown.can_accept()
    # First shots stay ready while cooldown elapses via wait_until_ready.
    driver = FakeDriver([ready, ready, confirm])
    result = handle_trade_window(driver, cooldown, clock=clock, timeout_s=30.0)
    assert result.ok, result.detail
    assert point("accept_trade") in driver.taps
    assert any(s >= ACCEPT_COOLDOWN_S - 0.01 for s in clock.sleeps)


def test_ensure_reconnect(specs) -> None:
    disconnect = _bgr(specs["disconnect"].path)
    loading = _bgr(specs["loading_1"].path)
    clock = FakeClock()
    driver = ScriptedDriver([disconnect, loading])
    result = ensure_reconnect(driver, clock=clock)
    assert result.ok
    assert result.detail == "tapped"
    assert driver.taps == [point("tap_reconnect")]


def test_ensure_reconnect_noop_when_absent(specs) -> None:
    lobby = _bgr(specs["lobby"].path)
    clock = FakeClock()
    driver = ScriptedDriver([lobby])
    result = ensure_reconnect(driver, clock=clock)
    assert result.ok
    assert result.detail == "not_shown"
    assert driver.taps == []


def test_classify_and_run_trade_step_request(specs) -> None:
    request = _bgr(specs["trade_request"].path)
    window = _bgr(specs["trade_window_empty"].path)
    assert classify_trade_scene(request) == "request"
    clock = FakeClock()
    # ScriptedDriver: classify screenshot in run_trade_step keeps frame until tap.
    driver = ScriptedDriver([request, window])
    result = run_trade_step(driver, policy="accept", clock=clock)
    assert result.ok, result.detail
    assert result.action == "trade_request"
    assert driver.taps[0] == point("accept_request")


def test_run_trade_step_window_reuses_classify_frame(specs) -> None:
    """Live race: classify sees window, next ADB frame is lobby — must still act."""
    empty = _bgr(specs["trade_window_empty"].path)
    ready = _bgr(specs["trade_window_filled_ready"].path)
    confirm = _bgr(specs["trade_window_confirm"].path)
    lobby = _bgr(specs["lobby"].path)
    clock = FakeClock()
    # FakeDriver: classify consumes empty; without frame reuse, handler would see lobby.
    # With reuse: empty → ready → confirm; lobby never used as first handler frame.
    driver = FakeDriver([empty, ready, confirm, lobby])
    result = run_trade_step(driver, clock=clock, window_timeout_s=30.0)
    assert result.ok, result.detail
    assert result.action == "trade_window"
    assert result.detail == "confirmed"
    assert point("accept_trade") in driver.taps


def test_run_trade_step_reconnect(specs) -> None:
    disconnect = _bgr(specs["disconnect"].path)
    loading = _bgr(specs["loading_1"].path)
    clock = FakeClock()
    driver = ScriptedDriver([disconnect, loading])
    result = run_trade_step(driver, clock=clock)
    assert result.ok
    assert result.action == "reconnect"
    assert driver.taps == [point("tap_reconnect")]
