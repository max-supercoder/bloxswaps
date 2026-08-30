"""COMMON items have no plate colour, and the grid must still be readable."""

from __future__ import annotations

from pathlib import Path

import cv2

from screen_trader.inventory_grid import detect_row_ys

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "live800"


def _frame(name: str):
    img = cv2.imread(str(FIXTURES / name))
    assert img is not None, f"missing fixture {name}"
    return img


def test_a_grid_of_only_common_items_is_not_invisible() -> None:
    """A live "Sandy" search: two COMMON cards on screen, both grey.

    The saturation mask requires S >= 120 and a grey plate is S = 0, so it
    returned no rows at all and every item on the screen read as missing. The
    grey-row fill-in could not help: it extrapolates from a coloured row, and
    there was none.
    """
    rows = detect_row_ys(_frame("search_common_sandy800.png"))

    assert rows, "a grid showing only COMMON items must still yield rows"
    # The plate row itself must be there and must come first. Extra rows are
    # tolerable - a row with nothing on it simply reads no labels - but a
    # MISSING row is an item reported as one the bot does not own.
    assert rows[0] == 277


def test_coloured_grids_are_unchanged() -> None:
    # The fallback must not perturb the frames the saturation mask already reads.
    assert detect_row_ys(_frame("probe_accepted1.png"))[:2] == [277, 384]
    assert detect_row_ys(_frame("live1.png"))[:2] == [316, 423]
