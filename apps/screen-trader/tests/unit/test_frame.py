"""Frame freshness and resolution-following taps."""

from __future__ import annotations

import numpy as np
import pytest

from screen_trader.clock import FakeClock
from screen_trader.frame import (
    MAX_ACTION_AGE_S,
    Frame,
    StaleFrameError,
    capture,
    require_fresh,
    tap,
)
from screen_trader.hit_targets import point


class RecordingDriver:
    def __init__(self, size: tuple[int, int]) -> None:
        w, h = size
        self._image = np.zeros((h, w, 3), dtype=np.uint8)
        self.taps: list[tuple[int, int]] = []

    def screenshot(self) -> np.ndarray:
        return self._image

    def tap(self, x: int, y: int) -> None:
        self.taps.append((x, y))


class DeadDriver(RecordingDriver):
    def screenshot(self):  # type: ignore[override]
        return None


def test_frame_reports_its_own_size() -> None:
    assert Frame(np.zeros((450, 800, 3), np.uint8), 0.0).size == (800, 450)


def test_capture_stamps_the_time_before_the_read() -> None:
    clock = FakeClock()
    clock.sleep(7.0)
    frame = capture(RecordingDriver((800, 450)), clock=clock)
    assert frame.captured_at == 7.0
    assert frame.age(now=9.5) == 2.5


def test_capture_raises_when_the_driver_returns_nothing() -> None:
    with pytest.raises(StaleFrameError, match="no frame"):
        capture(DeadDriver((800, 450)), clock=FakeClock())


def test_fresh_frame_passes() -> None:
    clock = FakeClock()
    frame = capture(RecordingDriver((800, 450)), clock=clock)
    require_fresh(frame, clock=clock)


def test_stale_frame_is_refused() -> None:
    clock = FakeClock()
    frame = capture(RecordingDriver((800, 450)), clock=clock)
    clock.sleep(MAX_ACTION_AGE_S + 0.01)
    with pytest.raises(StaleFrameError, match="re-observe before acting"):
        require_fresh(frame, clock=clock)


def test_tap_scales_to_the_frame_not_the_reference() -> None:
    clock = FakeClock()
    driver = RecordingDriver((800, 450))
    frame = capture(driver, clock=clock)
    landed = tap(driver, frame, "tap_tablet", clock=clock)
    assert landed == point("tap_tablet", screen=(800, 450)) == (205, 225)
    assert driver.taps == [landed]


def test_tap_at_reference_resolution_is_unscaled() -> None:
    clock = FakeClock()
    driver = RecordingDriver((1600, 900))
    frame = capture(driver, clock=clock)
    assert tap(driver, frame, "tap_tablet", clock=clock) == (410, 450)


def test_stale_frame_never_taps() -> None:
    clock = FakeClock()
    driver = RecordingDriver((800, 450))
    frame = capture(driver, clock=clock)
    clock.sleep(5.0)
    with pytest.raises(StaleFrameError):
        tap(driver, frame, "tap_tablet", clock=clock)
    assert driver.taps == []
