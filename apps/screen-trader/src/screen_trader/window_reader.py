"""Read one trade-window frame into a structured snapshot.

Decides nothing: it reports what is on screen. Validating that against the leg
is ``trade_validation``, acting on it is the caller's job.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Protocol

import numpy as np

from screen_trader.trade_window import (
    BUTTON_BOX,
    PARTNER_HEADER_BOX,
    SLOTS_PER_SIDE,
    Box,
    WindowState,
    badge_box,
    label_box,
    quantity_from_badge,
    state_from_button,
)

SIDES = ("bot", "partner")


class TextReader(Protocol):
    """Reads the text in a cropped region. Returns "" when nothing is legible."""

    def read(self, image: np.ndarray) -> str: ...


@dataclass(frozen=True)
class SlotReading:
    """One trade-window slot as read off the screen."""

    side: str
    index: int
    label: str
    quantity: int

    @property
    def occupied(self) -> bool:
        return bool(self.label)


@dataclass(frozen=True)
class WindowSnapshot:
    state: WindowState
    partner_name: str
    bot_slots: tuple[SlotReading, ...]
    partner_slots: tuple[SlotReading, ...]

    def side(self, side: str) -> tuple[SlotReading, ...]:
        if side == "bot":
            return self.bot_slots
        if side == "partner":
            return self.partner_slots
        raise KeyError(f"side must be bot|partner, got {side!r}")

    def filled(self, side: str) -> tuple[SlotReading, ...]:
        return tuple(s for s in self.side(side) if s.occupied)


# Header furniture, not usernames. "your" is here because the bot's OWN header
# reads "YOUR OFFER": a crop that lands on the wrong one must come back unknown.
HEADER_WORDS = ("their", "offer", "your")
HEADER_WORD_MATCH = 0.60
# Roblox names are three characters at the shortest.
MIN_NAME_LEN = 3


def parse_partner_name(header_text: str) -> str:
    """Pull the username out of "THEIR OFFER (opbloxbm)".

    Returns "" when the header carries no name, which the caller must treat as a
    reason to stop, never as a match.

    Brackets are tried first but cannot be required: 226 of 1396 saved frames
    read the name cleanly with both brackets gone, and the mid-trade same-player
    check skips itself on an empty read.
    """
    start = header_text.rfind("(")
    end = header_text.rfind(")")
    if start != -1 and end > start + 1:
        return header_text[start + 1 : end].strip()

    # No usable brackets: take the last non-furniture word. A bad guess fails
    # same_player and is refused, which is the safe direction.
    from screen_trader.item_match import score

    for token in reversed(re.findall(r"[A-Za-z0-9_]+", header_text)):
        if len(token) < MIN_NAME_LEN:
            continue
        if any(score(token, word) >= HEADER_WORD_MATCH for word in HEADER_WORDS):
            continue
        return token
    return ""


def read_window(frame: np.ndarray, reader: TextReader) -> WindowSnapshot:
    """Read state, partner and all eight slots from one frame."""
    screen = (frame.shape[1], frame.shape[0])

    def text(box: Box) -> str:
        return reader.read(box.scaled(screen).crop(frame)).strip()

    slots: dict[str, tuple[SlotReading, ...]] = {}
    for side in SIDES:
        readings = []
        for index in range(SLOTS_PER_SIDE):
            label = text(label_box(side, index))
            badge = text(badge_box(side, index))
            readings.append(
                SlotReading(
                    side=side,
                    index=index,
                    label=label,
                    # A blank badge means one, but only on an occupied slot.
                    quantity=quantity_from_badge(badge) if label else 0,
                )
            )
        slots[side] = tuple(readings)

    return WindowSnapshot(
        state=state_from_button(text(Box(*BUTTON_BOX))),
        partner_name=parse_partner_name(text(Box(*PARTNER_HEADER_BOX))),
        bot_slots=slots["bot"],
        partner_slots=slots["partner"],
    )
