"""Seeing this bot's own outgoing trade request.

Missing it is expensive and silent. Measured live: the request HAD gone out,
`send_trade_request` reported `request_did_not_go_out`, `ensure_clean_lobby`
called the lobby clear, and the bot sat re-sending against a request that was
already pending on screen.
"""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
import pytest

from screen_trader.clock import FakeClock
from screen_trader.lobby_flow import cancel_request, detect_request_pending

LIVE = Path(__file__).resolve().parents[1] / "fixtures" / "live800"


def _bgr(name: str) -> np.ndarray:
    img = cv2.imread(str(LIVE / name), cv2.IMREAD_COLOR)
    if img is None:
        pytest.skip(f"missing fixture: {name}")
    return img


class Recorder:
    def __init__(self, *frames):
        self.frames = list(frames)
        self.taps: list[tuple[int, int]] = []

    def screenshot(self):
        return self.frames[0] if len(self.frames) == 1 else self.frames.pop(0)

    def tap(self, x, y):
        self.taps.append((x, y))


@pytest.mark.parametrize(
    "name", ["shots_pending_dpi120.png", "pending_with_friends_row800.png"]
)
def test_a_pending_request_is_seen_whatever_sits_above_it(name) -> None:
    """The header sits directly under the leaderboard, so what is above it moves
    with the player count: it read 0.743 with a "Friends Playing" row present,
    under the 0.80 it needs. The Cancel button below is clear of all that."""
    assert detect_request_pending(_bgr(name)) is not None


@pytest.mark.parametrize(
    "name",
    [
        "shots_s2_16417.png",
        "live1.png",
        "probe_confirm1.png",
        "disconnect_idle800.png",
    ],
)
def test_no_request_is_not_reported_as_pending(name) -> None:
    """Worst non-pending score measured across these was 0.362."""
    assert detect_request_pending(_bgr(name)) is None


def test_a_pending_request_can_be_cancelled() -> None:
    """A stale request blocks the next one, so the lobby cannot be called clean
    until this tap has landed and the panel has gone."""
    pending = _bgr("pending_with_friends_row800.png")
    driver = Recorder(pending, _bgr("shots_s2_16417.png"))

    result = cancel_request(driver, clock=FakeClock())

    assert result.ok
    assert result.detail == "cancelled"
    assert driver.taps == [(710, 144)]
