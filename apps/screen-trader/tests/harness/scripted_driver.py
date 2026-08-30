"""Closed-loop replay: frame advance gated on tap (spec §28.4)."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

import numpy as np

from screen_trader.driver import (
    SCREEN_HEIGHT,
    SCREEN_WIDTH,
    ReplayExhausted,
    assert_screenshot_contract,
)


class ScriptedDriver:
    """screenshot() repeats current frame until tap()/swipe()/key_back advances."""

    # Declared by the Driver protocol: the runner relaunches the game on it.
    serial = "127.0.0.1:16384"

    def __init__(self, frames: Sequence[np.ndarray]) -> None:
        if not frames:
            raise ValueError("ScriptedDriver requires at least one frame")
        self._frames = [assert_screenshot_contract(np.asarray(f)) for f in frames]
        self._index = 0
        self.taps: list[tuple[int, int]] = []
        self.swipes: list[tuple[int, int, int, int, int]] = []
        self.key_backs = 0

    def _current(self) -> np.ndarray:
        if self._index >= len(self._frames):
            raise ReplayExhausted("ScriptedDriver: no frames remaining")
        return self._frames[self._index]

    def _advance(self) -> None:
        self._index += 1

    def screenshot(self) -> np.ndarray:
        return self._current().copy()

    def tap(self, x: int, y: int) -> None:
        if self._index >= len(self._frames):
            raise ReplayExhausted("ScriptedDriver: no frames remaining")
        self.taps.append((x, y))
        self._advance()

    def swipe(
        self, x1: int, y1: int, x2: int, y2: int, duration_ms: int
    ) -> None:
        if self._index >= len(self._frames):
            raise ReplayExhausted("ScriptedDriver: no frames remaining")
        self.swipes.append((x1, y1, x2, y2, duration_ms))
        self._advance()

    def key_back(self) -> None:
        if self._index >= len(self._frames):
            raise ReplayExhausted("ScriptedDriver: no frames remaining")
        self.key_backs += 1
        self._advance()

    def ocr(self, frame: np.ndarray, region: Any) -> list[Any]:
        return []

    def dump_hierarchy(self) -> str | None:
        return None

    def current_package(self) -> str | None:
        return "com.roblox.client"

    def app_info(self, package: str) -> dict | None:
        if package == "com.roblox.client":
            return {"package": package, "version": "fake"}
        return None

    def screen_size(self) -> tuple[int, int]:
        return (SCREEN_WIDTH, SCREEN_HEIGHT)
