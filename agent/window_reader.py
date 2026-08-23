"""Read one trade-window frame into a structured snapshot.

Every box here was measured on a live 800x450 window and verified by OCR:
labels read 8/8 at 0.96-1.00, quantity badges 8/8, the partner header at 1.00.

Nothing in here decides anything. It reports what is on screen; validating that
against the leg is ``trade_validation``, and acting on it is the caller's job.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

import numpy as np

from agent.trade_window import (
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


def parse_partner_name(header_text: str) -> str:
    """Pull the username out of "THEIR OFFER (opbloxbm)".

    Returns "" when the header carries no parenthesised name, which is how an
    unreadable or absent header must be reported: the caller has to treat an
    unknown partner as a reason to stop, never as a match.
    """
    start = header_text.rfind("(")
    end = header_text.rfind(")")
    if start == -1 or end == -1 or end <= start + 1:
        return ""
    return header_text[start + 1 : end].strip()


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
                    # A blank badge means one, but only for an occupied slot;
                    # an empty slot holds nothing at all.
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
