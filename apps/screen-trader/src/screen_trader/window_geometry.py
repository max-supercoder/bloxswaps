"""Where the trade window actually is, measured from the frame.

Every box in `trade_window` and `inventory_grid` was measured at one screen:
800x450 at device density 120. `Box.scaled()` then divides by resolution alone,
which is only half the story - Roblox sizes its UI against the LOGICAL screen,
pixels divided by density, so a density change resizes the whole window without
changing the resolution at all. Two emulators can report the same `wm size` and
the same `wm density` over adb and still draw the trade window at different
sizes, because the density that matters is the one MuMu boots the instance with
(`resolution_dpi.custom`, not the read-only `resolution_dpi`).

Measured on real captures, both at 800x450: offer name plates at pitch 82 width
78 on one instance, pitch 65 width 61 on another. A 1.26x resize, matching the
1.258x already recorded for a 95 -> 120 density change. At the smaller scale
`label_box` walks off the plates and slot 1 reads the tail of one name plus the
head of the next - "Frostflame" and "Nova" come back as "stflame" and "No".

So the scale is measured per frame instead of assumed. The anchor is the DECLINE
button: it is present for the whole life of a trade window, it is the only large
saturated red rectangle on the screen, and its width tracks the UI scale. Across
every saved capture at both scales, predicting the name plates from it lands
within 2px on pitch and on width.
"""

from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np

from screen_trader.trade_window import Box

# The DECLINE button as measured on the reference screen, and the reference
# scale is defined as its width. Everything else is an offset from its top-left,
# in reference pixels, so a frame only has to answer "where is DECLINE, and how
# wide".
REFERENCE_DECLINE = Box(472, 391, 210, 44)

# A red rectangle smaller than this is not the button - the rarity plates and
# the trade timer both go red. Below this width the button is off-screen or the
# window is not a trade window.
MIN_DECLINE_W = 40
MIN_DECLINE_H = 12
# The button is a filled rectangle. Anything with a lower fill ratio is text,
# an icon or an artwork highlight that happens to be red.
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


# One frame's layout, keyed by what the frame CONTAINS. A single scan of eight
# grid cells asked for this THIRTY-TWO times on the same array, at 17.29ms each:
# 553ms of the ~1080ms that passes between choosing a card and tapping it, which
# is the window the grid can reflow in.
#
# Keyed on content, not on `id()`. numpy recycles the id of a freed array, so an
# id-based key returned a stale layout for a DIFFERENT frame that happened to
# land on the same address - caught by the test that asserts a blank frame
# raises, which instead got the previous frame's answer. Sampling every 37th row
# and 53rd column is a few hundred bytes to hash and costs microseconds against
# the 17ms it saves.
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
