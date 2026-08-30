"""Where the trade window actually is, measured from the frame.

The boxes in `trade_window` and `inventory_grid` were measured at 800x450,
density 120, and `Box.scaled()` divides by resolution alone. Roblox sizes its UI
against the LOGICAL screen (pixels / density), so two instances at the same
resolution draw the window at different sizes (measured: name plates at pitch 82
on one, pitch 65 on the other) and every fixed box walks off its target.

So the scale is measured per frame, anchored on the DECLINE button: present for
the whole life of a trade window, the only large saturated red rectangle on
screen, and its width tracks the UI scale.
"""

from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np

from screen_trader.trade_window import Box

# The DECLINE button on the reference screen; its width defines the reference
# scale and every other box is an offset from its top-left in reference pixels.
REFERENCE_DECLINE = Box(472, 391, 210, 44)

# A red rectangle smaller than this is a rarity plate or the trade timer, both
# of which also go red, not the button.
MIN_DECLINE_W = 40
MIN_DECLINE_H = 12
# The button is a filled rectangle; a lower fill ratio is red text or artwork.
MIN_FILL = 0.75

# Hue is circular and red straddles the wrap, so it is two ranges, not one.
RED_LOW, RED_HIGH = 8, 172
RED_SAT, RED_VAL = 140, 110


class WindowNotFound(Exception):
    """No trade window in this frame."""


@dataclass(frozen=True)
class Layout:
    """The mapping from reference pixels to this frame's pixels."""

    scale: float
    dx: float
    dy: float

    def place(self, box: Box) -> Box:
        """A reference box, put where this frame actually draws it."""
        return Box(
            round(box.x * self.scale + self.dx),
            round(box.y * self.scale + self.dy),
            max(1, round(box.w * self.scale)),
            max(1, round(box.h * self.scale)),
        )


def find_decline(frame: np.ndarray) -> Box:
    """The DECLINE button, by colour and rectangularity."""
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    hue, sat, val = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    red = (
        ((hue < RED_LOW) | (hue > RED_HIGH)) & (sat > RED_SAT) & (val > RED_VAL)
    ).astype(np.uint8)
    count, _labels, stats, _centroids = cv2.connectedComponentsWithStats(red, 8)
    best, best_area = None, 0
    for index in range(1, count):
        x, y, w, h, area = stats[index]
        if w < MIN_DECLINE_W or h < MIN_DECLINE_H:
            continue
        if area / (w * h) < MIN_FILL:
            continue
        if area > best_area:
            best, best_area = Box(int(x), int(y), int(w), int(h)), int(area)
    if best is None:
        raise WindowNotFound("no DECLINE button in this frame")
    return best


# One frame's layout, cached by what the frame CONTAINS: a single scan of eight
# grid cells asked for this 32 times on the same array at 17.29ms each.
# Keyed on content, not on `id()`: numpy recycles the id of a freed array, so an
# id key returned a stale layout for a DIFFERENT frame at the same address.
_LAST: tuple[object, Layout] | None = None
_ROW_STRIDE = 37
_COL_STRIDE = 53


def _fingerprint(frame: np.ndarray):
    sample = frame[:: _ROW_STRIDE, :: _COL_STRIDE]
    return (frame.shape, hash(sample.tobytes()))


def detect(frame: np.ndarray) -> Layout:
    """How this frame draws the trade window, relative to the reference screen.

    Raises rather than falling back to the reference scale: a wrong layout reads
    the wrong pixels and names the wrong item, which is worse than refusing.
    """
    global _LAST

    if frame is None or frame.size == 0:
        raise WindowNotFound("empty frame")
    key = _fingerprint(frame)
    if _LAST is not None and _LAST[0] == key:
        return _LAST[1]
    button = find_decline(frame)
    scale = button.w / REFERENCE_DECLINE.w
    layout = Layout(
        scale=scale,
        dx=button.x - REFERENCE_DECLINE.x * scale,
        dy=button.y - REFERENCE_DECLINE.y * scale,
    )
    _LAST = (key, layout)
    return layout
