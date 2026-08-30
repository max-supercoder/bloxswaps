"""Reading a trade-window frame into a snapshot."""

from __future__ import annotations

import numpy as np
import pytest

from screen_trader.trade_window import (
    BUTTON_BOX,
    PARTNER_HEADER_BOX,
    Box,
    WindowState,
    badge_box,
    label_box,
)
from screen_trader.window_reader import parse_partner_name, read_window

# Exactly what the live commit frame held on host 204.
LIVE = {
    ("bot", 0): ("Dungeon", "x2"),
    ("bot", 1): ("Frostflame", ""),
    ("bot", 2): ("Nova", "x2"),
    ("bot", 3): ("Zombified", ""),
    ("partner", 0): ("Bat", "x5"),
    ("partner", 1): ("Icebreaker", "x2"),
    ("partner", 2): ("Icepiercer", "x2"),
    ("partner", 3): ("Cookiecane", ""),
}


class OriginReader:
    """Resolves a crop back to its box by matching a marker written into it."""

    def __init__(self, screen=(800, 450)) -> None:
        self.screen = screen
        self.frame = np.zeros((screen[1], screen[0], 3), dtype=np.uint8)
        self._marks: dict[int, str] = {}
        self._next = 1

    def plant(self, box: Box, text: str) -> None:
        b = box.scaled(self.screen)
        mark = self._next
        self._next += 1
        self.frame[b.y : b.y + b.h, b.x : b.x + b.w] = mark
        self._marks[mark] = text

    def read(self, image: np.ndarray) -> str:
        if image.size == 0:
            return ""
        return self._marks.get(int(image.flat[0]), "")


def _live_reader(state_text: str = "ARE YOU SURE?", header: str = "THEIR OFFER (opbloxbm)"):
    r = OriginReader()
    for (side, index), (label, badge) in LIVE.items():
        r.plant(label_box(side, index), label)
        r.plant(badge_box(side, index), badge)
    r.plant(Box(*PARTNER_HEADER_BOX), header)
    r.plant(Box(*BUTTON_BOX), state_text)
    return r


def test_reads_the_live_commit_frame() -> None:
    r = _live_reader()
    snap = read_window(r.frame, r)

    assert snap.state is WindowState.COMMIT
    assert snap.partner_name == "opbloxbm"
    assert [(s.label, s.quantity) for s in snap.bot_slots] == [
        ("Dungeon", 2),
        ("Frostflame", 1),
        ("Nova", 2),
        ("Zombified", 1),
    ]
    assert [(s.label, s.quantity) for s in snap.partner_slots] == [
        ("Bat", 5),
        ("Icebreaker", 2),
        ("Icepiercer", 2),
        ("Cookiecane", 1),
    ]


def test_blank_badge_on_an_occupied_slot_means_one() -> None:
    r = _live_reader()
    snap = read_window(r.frame, r)
    frostflame = snap.bot_slots[1]
    assert frostflame.label == "Frostflame"
    assert frostflame.quantity == 1


def test_empty_slot_holds_nothing_not_one() -> None:
    """An unread label is an empty slot; it must not become a quantity of 1."""
    r = OriginReader()
    r.plant(Box(*BUTTON_BOX), "ACCEPT")
    snap = read_window(r.frame, r)
    assert all(not s.occupied for s in snap.bot_slots)
    assert all(s.quantity == 0 for s in snap.bot_slots)
    assert snap.filled("bot") == ()


def test_state_tracks_the_button() -> None:
    for text, expected in (
        ("ACCEPT", WindowState.READY),
        ("CANCEL", WindowState.BOT_ACCEPTED),
        ("DECLINE", WindowState.COOLDOWN),
    ):
        r = _live_reader(state_text=text)
        assert read_window(r.frame, r).state is expected


@pytest.mark.parametrize(
    ("header", "expected"),
    [
        ("THEIR OFFER (opbloxbm)", "opbloxbm"),
        ("THEIR OFFER(opbloxbm)", "opbloxbm"),  # OCR drops the space
        ("THEIR OFFER ( spaced )", "spaced"),
        ("THEIR OFFER", ""),
        ("", ""),
        ("THEIR OFFER ()", ""),
        # Measured over 1396 saved window frames: 226 of them lost BOTH
        # brackets and read like this, with the name itself perfect. Requiring
        # brackets threw the name away on one frame in six.
        ("THEIR OEEER   opbloxbm", "opbloxbm"),
        ("THE1R OFEER opbloxbm", "opbloxbm"),
        # One bracket survived and came back full-width.
        ("THEIR OFFER   (opbloxbm （-", "opbloxbm"),
        # The bot's own header. A crop that lands here is unknown, not "YOUR".
        ("YOUR OFFER", ""),
    ],
)
def test_parse_partner_name(header: str, expected: str) -> None:
    assert parse_partner_name(header) == expected


def test_unreadable_header_yields_no_partner() -> None:
    """An unknown partner must be empty, never a plausible-looking guess."""
    r = _live_reader(header="THEIR OFFER")
    assert read_window(r.frame, r).partner_name == ""


def test_filled_skips_empty_slots() -> None:
    r = OriginReader()
    r.plant(label_box("partner", 0), "Bat")
    r.plant(badge_box("partner", 0), "x5")
    r.plant(Box(*BUTTON_BOX), "ACCEPT")
    snap = read_window(r.frame, r)
    assert len(snap.filled("partner")) == 1
    assert snap.filled("partner")[0].quantity == 5


def test_unknown_side_raises() -> None:
    r = _live_reader()
    with pytest.raises(KeyError, match="bot|partner"):
        read_window(r.frame, r).side("theirs")
