"""Lobby entry: tablet choice + immediate lobby-mode switch."""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
import pytest

from screen_trader.clock import FakeClock
from screen_trader.hit_targets import point
from screen_trader.lobby_flow import (
    detect_device_select,
    detect_lobby,
    detect_lobby_mode_active,
    ensure_lobby_mode,
    run_join_entry,
    tap_tablet_choice,
)
from screen_trader.templates_registry import list_templates, resolve_template_root
from tests.harness.scripted_driver import ScriptedDriver


def _bgr(path: Path) -> np.ndarray:
    img = cv2.imread(str(path), cv2.IMREAD_COLOR)
    assert img is not None, path
    return img


@pytest.fixture(scope="module")
def specs():
    root = resolve_template_root()
    return list_templates(root)


def test_detect_device_select_on_tablet_frame(specs) -> None:
    frame = _bgr(specs["device_select"].path)
    hit = detect_device_select(frame)
    assert hit is not None
    assert hit.template_id in ("tablet_button", "device_select")


def test_detect_lobby_on_lobby1(specs) -> None:
    frame = _bgr(specs["lobby"].path)
    assert detect_lobby(frame)
    assert detect_lobby_mode_active(frame) is None  # settings closed


def test_lobby_mode_color_discrimination(specs) -> None:
    before = _bgr(specs["server_setting_before_toggle"].path)
    after = _bgr(specs["server_setting_after_toggle"].path)
    assert detect_lobby_mode_active(before) is False
    assert detect_lobby_mode_active(after) is True


def test_tap_tablet_choice_taps_card_center(specs) -> None:
    frame = _bgr(specs["device_select"].path)
    # Pad/crop to D1 shape if needed
    from screen_trader.driver import SCREEN_SHAPE

    if frame.shape != SCREEN_SHAPE:
        # templates are HxWx3 = 900x1600
        assert frame.shape == SCREEN_SHAPE or frame.shape[1] == 1600
    clock = FakeClock()
    driver = ScriptedDriver([frame, frame])
    result = tap_tablet_choice(driver, clock=clock)
    assert result.ok
    assert result.detail.startswith("tapped_")
    assert len(driver.taps) == 1
    assert driver.taps[0] == point("tap_tablet")


def test_ensure_lobby_mode_opens_toggles_closes(specs) -> None:
    lobby = _bgr(specs["lobby"].path)
    before = _bgr(specs["server_setting_before_toggle"].path)
    after = _bgr(specs["server_setting_after_toggle"].path)
    clock = FakeClock()
    driver = ScriptedDriver([lobby, before, after, lobby])
    result = ensure_lobby_mode(driver, clock=clock, timeout_s=30.0)
    assert result.ok, result.detail
    assert result.detail == "toggled"
    # gear + lobby button (+ optional close)
    assert len(driver.taps) >= 2
    assert point("open_server") in driver.taps
    assert point("toggle_lobby") in driver.taps


def test_run_join_entry_tablet_then_lobby(specs) -> None:
    tablet = _bgr(specs["device_select"].path)
    lobby = _bgr(specs["lobby"].path)
    before = _bgr(specs["server_setting_before_toggle"].path)
    after = _bgr(specs["server_setting_after_toggle"].path)
    clock = FakeClock()
    # tap tablet → next frames are lobby path
    driver = ScriptedDriver([tablet, lobby, before, after, lobby])
    result = run_join_entry(driver, clock=clock, lobby_timeout_s=30.0)
    assert result.tablet and result.tablet.ok
    assert result.lobby_mode and result.lobby_mode.ok, result.lobby_mode
    assert result.ok
