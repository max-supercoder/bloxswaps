"""Trade-window geometry and button-derived state."""

from __future__ import annotations

import pytest

from screen_trader.trade_window import (
    COLUMN_X,
    SLOTS_PER_SIDE,
    WindowState,
    badge_box,
    label_box,
    quantity_from_badge,
    slot_box,
    state_from_button,
)


def test_four_slots_per_side_on_the_measured_columns() -> None:
    xs = [slot_box("bot", i).x for i in range(SLOTS_PER_SIDE)]
    assert xs == list(COLUMN_X)


def test_partner_row_sits_below_the_bot_row() -> None:
    assert slot_box("partner", 0).y > slot_box("bot", 0).y


def test_badge_sits_inside_the_slot_top_right() -> None:
    slot, badge = slot_box("bot", 0), badge_box("bot", 0)
    assert badge.x + badge.w == slot.x + slot.w
    assert badge.y >= slot.y
    assert badge.y + badge.h <= slot.y + slot.h


def test_label_sits_below_the_slot() -> None:
    slot, label = slot_box("partner", 2), label_box("partner", 2)
    assert label.y >= slot.y + slot.h
    assert label.x == slot.x


def test_slots_do_not_overlap() -> None:
    boxes = [slot_box("bot", i) for i in range(SLOTS_PER_SIDE)]
    for left, right in zip(boxes, boxes[1:]):
        assert left.x + left.w <= right.x


@pytest.mark.parametrize("bad", [-1, SLOTS_PER_SIDE])
def test_slot_index_out_of_range(bad: int) -> None:
    with pytest.raises(IndexError):
        slot_box("bot", bad)


def test_unknown_side_raises() -> None:
    with pytest.raises(KeyError, match="bot|partner"):
        slot_box("theirs", 0)


def test_boxes_scale_to_the_reference_unchanged() -> None:
    assert slot_box("bot", 0).scaled((800, 450)) == slot_box("bot", 0)


def test_boxes_scale_with_the_render_size() -> None:
    """Boxes are declared at 800x450 and scale by the frame's own ratio.

    Note this only holds for a change of RESOLUTION. It does not survive a
    change of device density: at dpi 120 the UI resized 1.258x about the screen
    centre with the resolution unchanged, which moved every box by a different
    amount and is why these constants were re-measured rather than rescaled.
    """
    doubled = slot_box("bot", 1).scaled((1600, 900))
    assert (doubled.x, doubled.y) == (994, 164)
    assert (doubled.w, doubled.h) == (156, 156)


def test_scaling_rejects_a_degenerate_screen() -> None:
    with pytest.raises(ValueError, match="must be positive"):
        slot_box("bot", 0).scaled((800, 0))


# Labels as OCR actually returned them on the live window.
@pytest.mark.parametrize(
    ("label", "expected"),
    [
        ("ARE YOU SURE?", WindowState.COMMIT),
        ("AREYOUSURE?", WindowState.COMMIT),
        ("CANCEL | DECLINE", WindowState.BOT_ACCEPTED),
        ("ACCEPT | DECLINE", WindowState.READY),
        ("DECLINE", WindowState.COOLDOWN),
        ("", WindowState.UNKNOWN),
    ],
)
def test_state_derives_from_the_button_label(label: str, expected: WindowState) -> None:
    assert state_from_button(label) is expected


def test_commit_wins_over_decline_when_both_are_visible() -> None:
    """ARE YOU SURE? always renders above DECLINE; order must not flip it."""
    assert state_from_button("ARE YOU SURE? | DECLINE") is WindowState.COMMIT


@pytest.mark.parametrize(
    ("badge", "expected"),
    [("x5", 5), ("x2", 2), ("X4", 4), ("", 1), ("  ", 1), ("x12", 12)],
)
def test_quantity_from_badge(badge: str, expected: int) -> None:
    assert quantity_from_badge(badge) == expected
