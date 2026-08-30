"""The only signal that the other side has accepted."""

from __future__ import annotations

from pathlib import Path

import cv2

from screen_trader.trade_window import side_has_accepted

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "live800"


def _frame(name: str):
    img = cv2.imread(str(FIXTURES / name))
    assert img is not None, f"missing fixture {name}"
    return img


def test_the_notice_is_read_on_the_side_that_accepted() -> None:
    # The notice overlays the accepting side's own row, so reading the wrong
    # row would let this bot treat its own accept as the partner's and commit
    # against an offer the partner can still change.
    frame = _frame("probe_accepted1.png")
    assert side_has_accepted(frame, "bot")
    assert not side_has_accepted(frame, "partner")


def test_a_ready_window_with_nobody_accepted_reads_false_both_sides() -> None:
    frame = _frame("live1.png")
    assert not side_has_accepted(frame, "bot")
    assert not side_has_accepted(frame, "partner")
