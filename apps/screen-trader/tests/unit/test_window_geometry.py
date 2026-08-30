"""The trade window is found by measurement, not assumed to be where it was."""

from __future__ import annotations

import numpy as np
import pytest

from screen_trader.trade_window import Box
from screen_trader.window_geometry import (
    MIN_DECLINE_W,
    REFERENCE_DECLINE,
    Layout,
    WindowNotFound,
    detect,
    find_decline,
)

RED = (36, 32, 214)


def frame_with(button: Box, size: tuple[int, int] = (450, 800)) -> np.ndarray:
    """A grey frame with one red DECLINE-shaped rectangle on it."""
    frame = np.full((size[0], size[1], 3), 60, np.uint8)
    frame[button.y : button.y + button.h, button.x : button.x + button.w] = RED
    return frame


def test_finds_the_button_where_it_was_drawn():
    found = find_decline(frame_with(REFERENCE_DECLINE))
    assert (found.x, found.y, found.w, found.h) == (
        REFERENCE_DECLINE.x,
        REFERENCE_DECLINE.y,
        REFERENCE_DECLINE.w,
        REFERENCE_DECLINE.h,
    )


def test_reference_frame_is_the_identity():
    layout = detect(frame_with(REFERENCE_DECLINE))
    assert layout.scale == pytest.approx(1.0)
    for box in (Box(415, 82, 78, 78), Box(415, 165, 78, 23)):
        placed = layout.place(box)
        assert (placed.x, placed.y, placed.w, placed.h) == (box.x, box.y, box.w, box.h)


def test_a_smaller_ui_scales_every_box_about_the_button():
    """The 1.26x resize seen live between two 800x450 instances."""
    scale = 0.781
    button = Box(
        round(REFERENCE_DECLINE.x * scale) + 90,
        round(REFERENCE_DECLINE.y * scale) + 51,
        round(REFERENCE_DECLINE.w * scale),
        round(REFERENCE_DECLINE.h * scale),
    )
    layout = detect(frame_with(button))
    assert layout.scale == pytest.approx(scale, abs=0.005)
    slot = layout.place(Box(415, 82, 78, 78))
    assert slot.w == pytest.approx(round(78 * scale), abs=1)


def test_no_window_raises_rather_than_guessing():
    """A wrong layout reads the wrong pixels; refusing is the safe failure."""
    with pytest.raises(WindowNotFound):
        detect(np.full((450, 800, 3), 60, np.uint8))


def test_a_red_speck_is_not_the_button():
    """Rarity plates and the trade timer are red too, and are small."""
    with pytest.raises(WindowNotFound):
        detect(frame_with(Box(400, 300, MIN_DECLINE_W - 5, 20)))


def test_empty_frame_raises():
    with pytest.raises(WindowNotFound):
        detect(np.zeros((0, 0, 3), np.uint8))


def test_place_never_collapses_a_box_to_nothing():
    """A chroma chip is 32x16; at a small scale it must still have area."""
    tiny = Layout(scale=0.2, dx=0.0, dy=0.0).place(Box(0, 0, 2, 2))
    assert tiny.w >= 1 and tiny.h >= 1
