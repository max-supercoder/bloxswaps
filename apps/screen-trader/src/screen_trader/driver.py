"""Driver errors + protocol (emu-screen-reader-bot.md §6)."""

from __future__ import annotations

from typing import Any, Protocol, runtime_checkable

import numpy as np

# tablet.1 landscape freeze: spec §23's 1920×1080 landed portrait on this host.
SCREEN_HEIGHT = 900
SCREEN_WIDTH = 1600
SCREEN_CHANNELS = 3
SCREEN_SHAPE = (SCREEN_HEIGHT, SCREEN_WIDTH, SCREEN_CHANNELS)


class DriverError(Exception):
    """Base for all Driver-normalized failures."""


class DriverConnectionError(DriverError):
    """Transport disconnected / unreachable."""


class DriverTimeoutError(DriverError):
    """Transport or operation timed out."""


class DriverInputError(DriverError):
    """Tap/swipe/key failed."""


class DriverScreenshotError(DriverError):
    """Screenshot failed or violated D1 contract."""


class ReplayExhausted(Exception):
    """FakeDriver/ScriptedDriver has no more frames — not a connection error."""


def assert_screenshot_contract(frame: np.ndarray) -> np.ndarray:
    """D1: BGR uint8 ndarray shape exactly (900, 1600, 3) for tablet.1."""
    if not isinstance(frame, np.ndarray):
        raise DriverScreenshotError(f"screenshot must be np.ndarray, got {type(frame)!r}")
    if frame.dtype != np.uint8:
        raise DriverScreenshotError(f"screenshot dtype must be uint8, got {frame.dtype}")
    if frame.shape != SCREEN_SHAPE:
        raise DriverScreenshotError(
            f"screenshot shape must be {SCREEN_SHAPE}, got {frame.shape}"
        )
    return frame


@runtime_checkable
class Driver(Protocol):
    # The adb serial being driven. Declared because the runner relaunches the game on it
    # when a join is lost, which is a driver fact rather than a caller's bookkeeping.
    serial: str

    def screenshot(self) -> np.ndarray: ...

    def tap(self, x: int, y: int) -> None: ...

    def swipe(
        self, x1: int, y1: int, x2: int, y2: int, duration_ms: int
    ) -> None: ...

    def key_back(self) -> None: ...

    def ocr(self, frame: np.ndarray, region: Any) -> list[Any]: ...

    def dump_hierarchy(self) -> str | None: ...

    def current_package(self) -> str | None: ...

    def app_info(self, package: str) -> dict | None: ...

    def screen_size(self) -> tuple[int, int]: ...
