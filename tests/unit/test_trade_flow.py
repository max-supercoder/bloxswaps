"""Trade request / window / reconnect flow (spec §36.3)."""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
import pytest

from agent.clock import FakeClock
from agent.hit_targets import point
from agent.templates_registry import list_templates, resolve_template_root
from agent.trade_flow import (
    classify_trade_scene,
    detect_disconnect,
    detect_trade_request,
    detect_trade_window,
    ensure_reconnect,
    handle_trade_request,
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
    assert hit.template_id in (
        "trade_request",
        "trade_request_accept",
        "trade_request_sidebar",
        "tr_incoming_accept",
    )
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


@pytest.mark.parametrize(
    "name", ["disconnect_idle800.png", "disconnect_over_window800.png"]
)
def test_a_live_idle_kick_is_detected_at_the_render_resolution(name) -> None:
    """Both are real 20-minute idle kicks, on different maps.

    The 1600x900 crop resampled down scored 0.522 against these, so idle kicks
    went undetected and the bot sat in front of the modal indefinitely. The
    modal is opaque, so a native crop of it does not care what is behind.
    """
    root = Path(__file__).resolve().parents[1] / "fixtures" / "live800"
    frame = _bgr(root / name)

    hit = detect_disconnect(frame)

    assert hit is not None
    assert hit.score > 0.9
    assert classify_trade_scene(frame) == "disconnect"


def test_a_trade_window_is_not_mistaken_for_a_disconnect() -> None:
    """The modal crop must not fire on ordinary trade chrome."""
    root = Path(__file__).resolve().parents[1] / "fixtures" / "live800"
    for name in ("live1.png", "sw_sw_03_ready.png", "shots_s2_16417.png"):
        assert detect_disconnect(_bgr(root / name)) is None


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
    # The button is located rather than assumed, so the tap is its measured
    # centre; it has to agree with the pinned coordinate, not equal it.
    (tap,) = driver.taps
    pinned = point("accept_request")
    assert max(abs(tap[0] - pinned[0]), abs(tap[1] - pinned[1])) <= 8, (tap, pinned)


def test_handle_trade_request_decline(specs) -> None:
    request = _bgr(specs["trade_request"].path)
    lobby = _bgr(specs["lobby"].path)
    clock = FakeClock()
    driver = ScriptedDriver([request, lobby])
    result = handle_trade_request(driver, policy="decline", clock=clock)
    assert result.ok, result.detail
    assert result.detail == "declined"
    assert len(driver.taps) == 1 and _near(driver.taps[0], "decline_request")


def _near(tap: tuple[int, int], action_id: str, tolerance: int = 8) -> bool:
    """Tap landed on the intended button.

    The handlers tap the button where they DETECT it rather than at a stored
    coordinate scaled by the frame's resolution ratio — at 800x450 that
    construction put the confirm tap on DECLINE. So assert the tap is on the
    button, which is what actually matters, not that it equals a constant.
    """
    x, y = point(action_id)
    return abs(tap[0] - x) <= tolerance and abs(tap[1] - y) <= tolerance


def _tapped(taps, action_id: str) -> bool:
    return any(_near(t, action_id) for t in taps)


def test_ensure_reconnect(specs) -> None:
    disconnect = _bgr(specs["disconnect"].path)
    loading = _bgr(specs["loading_1"].path)
    clock = FakeClock()
    driver = ScriptedDriver([disconnect, loading])
    result = ensure_reconnect(driver, clock=clock)
    assert result.ok
    assert result.detail == "tapped"
    assert len(driver.taps) == 1 and _near(driver.taps[0], "tap_reconnect")


def test_ensure_reconnect_noop_when_absent(specs) -> None:
    lobby = _bgr(specs["lobby"].path)
    clock = FakeClock()
    driver = ScriptedDriver([lobby])
    result = ensure_reconnect(driver, clock=clock)
    assert result.ok
    assert result.detail == "not_shown"
    assert driver.taps == []


