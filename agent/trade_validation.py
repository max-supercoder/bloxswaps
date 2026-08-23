"""Resolve what is on screen to a real item, and check it against the leg.

Measured against the live DB (1080 items):
- ``display_name`` is what the trade window prints, and it is NOT unique.
  "Bats" is six different items; "Bat" is two.
- ``(display_name, type, rarity)`` is unique for 88.5% of groups, leaving 255
  items in 107 collision groups that differ only by artwork.

So a slot is resolved in stages, cheapest first, and anything still ambiguous is
refused rather than guessed: a refused trade is recoverable, a wrong transfer is
not.
"""

from __future__ import annotations

from dataclasses import dataclass

from agent.item_match import ItemMatchError, match_item_name
from agent.trade_session import CancelReason


class ValidationError(Exception):
    """Observed offer does not provably match the leg."""

    def __init__(self, message: str, reason: CancelReason) -> None:
        super().__init__(message)
        self.reason = reason


@dataclass(frozen=True)
class ItemIdentity:
    """One ItemDetails row, reduced to what the screen can distinguish."""

    item_details_id: str
    display_name: str
    type: str
    rarity: str


@dataclass(frozen=True)
class ExpectedItem:
    """One TradeItem row of the leg."""

    identity: ItemIdentity
    quantity: int


@dataclass(frozen=True)
class ObservedSlot:
    """One filled trade-window slot, as read off the screen.

    ``quantity`` is None when the UI does not show a count for this slot.
    ``rarity`` is None when the label background colour was not classified.
    """

    label_text: str
    rarity: str | None = None
    quantity: int | None = None


def resolve_slot(
    slot: ObservedSlot,
    candidates: list[ItemIdentity],
) -> ItemIdentity:
    """Resolve one observed slot to exactly one known item.

    Stage 1 narrows by OCR'd display name, stage 2 by rarity. Anything still
    ambiguous raises — artwork comparison is the caller's job and is only ever
    a tiebreak within the set returned here.
    """
    if not candidates:
        raise ValidationError(
            "no candidate items for this leg", CancelReason.BOT_ITEMS_MISMATCHED
        )

    names = sorted({c.display_name for c in candidates})
    try:
        name = match_item_name(slot.label_text, names)
    except ItemMatchError as exc:
        raise ValidationError(str(exc), CancelReason.BOT_ITEMS_MISMATCHED) from exc

    matched = [c for c in candidates if c.display_name == name]
    if slot.rarity is not None:
        by_rarity = [c for c in matched if c.rarity == slot.rarity]
        if not by_rarity:
            raise ValidationError(
                f"{name!r} on screen shows rarity {slot.rarity!r}, "
                f"leg expects {sorted({c.rarity for c in matched})}",
                CancelReason.BOT_ITEMS_MISMATCHED,
            )
        matched = by_rarity

    if len(matched) > 1:
        raise ValidationError(
            f"{name!r} is ambiguous across {len(matched)} items "
            f"({sorted(c.item_details_id for c in matched)}); artwork tiebreak required",
            CancelReason.BOT_ITEMS_MISMATCHED,
        )
    return matched[0]


def validate_offer(
    slots: list[ObservedSlot],
    expected: list[ExpectedItem],
    *,
    missing_reason: CancelReason,
) -> None:
    """Check an observed side of the window against what the leg requires.

    ``missing_reason`` differs by side: a short user offer is
    USER_MISSING_ITEMS, a short bot offer is BOT_MISSING_ITEMS.
    """
    candidates = [e.identity for e in expected]
    want = {e.identity.item_details_id: e.quantity for e in expected}
    got: dict[str, int] = {}

    for slot in slots:
        identity = resolve_slot(slot, candidates)
        if identity.item_details_id not in want:
            raise ValidationError(
                f"{identity.display_name!r} is not part of this leg",
                CancelReason.BOT_ITEMS_MISMATCHED,
            )
        if slot.quantity is None:
            # One unreadable count is fine for a single-unit item; it is not
            # fine when the leg needs several, because nothing on screen then
            # proves how many are actually there.
            if want[identity.item_details_id] != 1:
                raise ValidationError(
                    f"{identity.display_name!r} needs "
                    f"{want[identity.item_details_id]} but the slot shows no count",
                    CancelReason.BOT_ITEMS_MISMATCHED,
                )
            got[identity.item_details_id] = got.get(identity.item_details_id, 0) + 1
            continue
        got[identity.item_details_id] = (
            got.get(identity.item_details_id, 0) + slot.quantity
        )

    for item_details_id, quantity in want.items():
        seen = got.get(item_details_id, 0)
        if seen < quantity:
            raise ValidationError(
                f"{item_details_id} short: want {quantity}, on screen {seen}",
                missing_reason,
            )
        if seen > quantity:
            raise ValidationError(
                f"{item_details_id} over: want {quantity}, on screen {seen}",
                CancelReason.BOT_ITEMS_MISMATCHED,
            )


def offer_mismatch(
    observed: list[tuple[str, int]], expected: list[tuple[str, int]]
) -> str | None:
    """Why an observed offer is not the expected one, or None if it is.

    Compares OCR'd labels to expected names after the same normalisation used
    everywhere else, so a label the reader mangled still resolves. An occupied
    slot whose label could not be read at all arrives here as an empty name and
    is reported as unidentified rather than skipped: something is in the trade,
    and not knowing what it is disqualifies the trade.
    """
    from agent.item_match import normalize

    want: dict[str, int] = {}
    for name, quantity in expected:
        want[normalize(name)] = want.get(normalize(name), 0) + quantity

    got: dict[str, int] = {}
    for label, quantity in observed:
        key = normalize(label)
        if not key:
            return "a slot holds something whose name could not be read"
        got[key] = got.get(key, 0) + quantity

    for key, quantity in want.items():
        seen = got.get(key, 0)
        if seen != quantity:
            return f"{key!r}: leg wants {quantity}, screen shows {seen}"
    for key in got:
        if key not in want:
            return f"{key!r} is on screen but not part of the leg"
    return None
