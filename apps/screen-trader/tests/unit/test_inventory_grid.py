"""Inventory grid card geometry."""

from __future__ import annotations

import pytest

from screen_trader.inventory_grid import (
    COLUMNS_X,
    VISIBLE_ROWS,
    card_badge_box,
    card_box,
    card_label_box,
    scroll_gesture,
)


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


def test_scroll_gesture_is_upward_and_scales() -> None:
    x1, y1, x2, y2, ms = scroll_gesture((800, 450))
    assert y1 > y2 and x1 == x2 and ms > 0
    hx1, hy1, hx2, hy2, _ = scroll_gesture((1600, 900))
    assert (hx1, hy1, hx2, hy2) == (x1 * 2, y1 * 2, x2 * 2, y2 * 2)
