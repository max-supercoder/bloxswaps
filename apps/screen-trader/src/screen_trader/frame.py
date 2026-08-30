"""Timestamped frames, and the one place a tap is allowed to happen.

Adapted from scrcpy's control model:

- it decodes only the newest frame and drops stale ones. For a mirror that is
  smoothness; for us it is safety, because a tap decided from an old frame can
  land on a button that has since moved. So a frame carries its capture time and
  ``tap`` refuses to act on a stale one.
- its control channel is independent of video, so input is never queued behind a
  slow read. Capture and act are separate calls here for the same reason.
- it re-negotiates on rotation/resize instead of assuming a fixed geometry. Each
  frame reports its own size and taps scale to it, so changing the emulator
  resolution does not silently move every tap target.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

import numpy as np

from screen_trader.clock import Clock, SystemClock
from screen_trader.hit_targets import point

# A tap is refused if the frame it was decided from is older than this. At a
# 3-5 ms capture and ~5 ms classify, a healthy tick is far inside it; exceeding
# it means the loop stalled and the screen may have moved on.
MAX_ACTION_AGE_S = 0.5


class StaleFrameError(Exception):
    """The frame backing this action is too old to act on."""


class CaptureDriver(Protocol):
    def screenshot(self) -> np.ndarray: ...

    def tap(self, x: int, y: int) -> None: ...


@dataclass(frozen=True)
class Frame:
    """One screenshot plus when it was taken and how big it is."""

    image: np.ndarray
    captured_at: float

    @property
    def size(self) -> tuple[int, int]:
        """(width, height), read from the frame rather than assumed."""
        return (self.image.shape[1], self.image.shape[0])

    def age(self, now: float) -> float:
        return now - self.captured_at


def capture(driver: CaptureDriver, clock: Clock | None = None) -> Frame:
    clock = clock or SystemClock()
    taken_at = clock.now()
    image = driver.screenshot()
    if image is None:
        raise StaleFrameError("driver returned no frame")
    return Frame(image=image, captured_at=taken_at)


def require_fresh(
    frame: Frame,
    clock: Clock | None = None,
    max_age_s: float = MAX_ACTION_AGE_S,
) -> None:
    clock = clock or SystemClock()
    age = frame.age(clock.now())
    if age > max_age_s:
        raise StaleFrameError(
            f"frame is {age:.2f}s old, limit {max_age_s:.2f}s; re-observe before acting"
        )


def tap(
    driver: CaptureDriver,
    frame: Frame,
    action_id: str,
    clock: Clock | None = None,
    max_age_s: float = MAX_ACTION_AGE_S,
) -> tuple[int, int]:
    """Tap ``action_id``, scaled to ``frame``, only if the frame is still fresh.

    Every consequential tap goes through here so neither the staleness check nor
    the resolution scaling can be forgotten at a call site.
    """
    require_fresh(frame, clock=clock, max_age_s=max_age_s)
    x, y = point(action_id, screen=frame.size)
    driver.tap(x, y)
    return (x, y)
