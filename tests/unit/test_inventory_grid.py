"""Inventory grid geometry and scroll-position reading."""

from __future__ import annotations

import numpy as np
import pytest

from agent.inventory_grid import (
    COLUMNS_X,
    SCROLLBAR_BOX,
    VISIBLE_ROWS,
    GridReadError,
    card_badge_box,
    card_box,
    card_label_box,
    read_scroll_position,
    scroll_gesture,
)


def _track_frame(thumb_top: int, thumb_len: int) -> np.ndarray:
    """800x450 frame with a bright scrollbar thumb drawn on a dim track."""
    frame = np.zeros((450, 800, 3), dtype=np.uint8)
    b = SCROLLBAR_BOX
    frame[b.y : b.y + b.h, b.x : b.x + b.w] = 40
    frame[b.y + thumb_top : b.y + thumb_top + thumb_len, b.x : b.x + b.w] = 200
    return frame


def test_four_columns_on_the_measured_pitch() -> None:
    assert [card_box(0, c).x for c in range(4)] == list(COLUMNS_X)


def test_rows_do_not_overlap() -> None:
    rows = [card_box(r, 0) for r in range(VISIBLE_ROWS)]
    for upper, lower in zip(rows, rows[1:]):
        assert upper.y + upper.h <= lower.y


# The coloured name plate under a card, measured live: 14px tall, starting at
# the card's bottom edge.
PLATE_H = 14


def test_label_box_covers_the_whole_name_plate() -> None:
    """With padding, deliberately: a crop tight to the glyphs breaks OCR.

    At 14px — the plate's exact height — RapidOCR read "Frostflame" as "FrosS"
    and "Luger" as "LgBer". The box therefore overlaps the card slightly above
    and the gap below rather than stopping at the plate.
    """
    card, label = card_box(1, 2), card_label_box(1, 2)
    plate_top = card.y + card.h
    assert label.y <= plate_top
    assert label.y + label.h >= plate_top + PLATE_H
    assert label.x == card.x and label.w == card.w


def test_badge_sits_in_the_cards_top_right() -> None:
    card, badge = card_box(1, 2), card_badge_box(1, 2)
    assert badge.x + badge.w == card.x + card.w
    assert badge.y + badge.h <= card.y + card.h


@pytest.mark.parametrize(("row", "col"), [(-1, 0), (VISIBLE_ROWS, 0), (0, -1), (0, 4)])
def test_out_of_range_indices_raise(row: int, col: int) -> None:
    with pytest.raises(IndexError):
        card_box(row, col)


def test_thumb_at_top_reads_as_top_not_bottom() -> None:
    pos = read_scroll_position(_track_frame(thumb_top=0, thumb_len=60))
    assert pos.at_top and not pos.at_bottom
    assert pos.fraction == pytest.approx(0.0)


def test_thumb_at_bottom_reads_as_bottom() -> None:
    track = SCROLLBAR_BOX.h
    pos = read_scroll_position(_track_frame(thumb_top=track - 60, thumb_len=60))
    assert pos.at_bottom and not pos.at_top
    assert pos.fraction == pytest.approx(1.0, abs=0.02)


def test_thumb_in_the_middle_is_neither_end() -> None:
    track = SCROLLBAR_BOX.h
    pos = read_scroll_position(_track_frame(thumb_top=(track - 60) // 2, thumb_len=60))
    assert not pos.at_top and not pos.at_bottom
    assert 0.3 < pos.fraction < 0.7


def test_full_length_thumb_means_the_list_fits() -> None:
    pos = read_scroll_position(_track_frame(thumb_top=0, thumb_len=SCROLLBAR_BOX.h))
    assert pos.fully_visible


def test_uniform_track_means_no_scrolling_needed() -> None:
    frame = np.zeros((450, 800, 3), dtype=np.uint8)
    b = SCROLLBAR_BOX
    frame[b.y : b.y + b.h, b.x : b.x + b.w] = 40
    assert read_scroll_position(frame).fully_visible


def test_frame_without_the_track_raises() -> None:
    with pytest.raises(GridReadError, match="outside the frame"):
        read_scroll_position(np.zeros((10, 10, 3), dtype=np.uint8))


def test_scroll_gesture_is_upward_and_scales() -> None:
    x1, y1, x2, y2, ms = scroll_gesture((800, 450))
    assert y1 > y2 and x1 == x2 and ms > 0
    hx1, hy1, hx2, hy2, _ = scroll_gesture((1600, 900))
    assert (hx1, hy1, hx2, hy2) == (x1 * 2, y1 * 2, x2 * 2, y2 * 2)
