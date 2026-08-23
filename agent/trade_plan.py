"""What the bot must put into a trade, in the order the grid presents it.

The inventory grid is sorted by rarity and then alphabetically by display name,
so a plan walked in that same order only ever scrolls forward. Walked in any
other order it scrolls back and forth over the same rows, which is both slower
and how a scan ends up passing an item twice.

Chroma is not a rarity and it is not part of the name. A chroma card's label
reads "Sweet", exactly like the base item; the chroma-ness is a separate green
chip drawn above the name plate. So it cannot be read out of the OCR text, and
must be observed on the card. A chroma item is a DIFFERENT item from its base,
so matching treats the flag as a hard gate rather than a scoring term.
"""

from __future__ import annotations

from dataclasses import dataclass

from agent.item_match import normalize, score

# ItemRarity, in the order the game lays the grid out (schema.prisma).
RARITY_ORDER = (
    "COMMON",
    "UNCOMMON",
    "RARE",
    "LEGENDARY",
    "ANCIENT",
    "VINTAGE",
    "GODLY",
    "UNIQUE",
    "HALLOWEEN",
    "CHRISTMAS",
)
_RARITY_INDEX = {name: i for i, name in enumerate(RARITY_ORDER)}

# Only appears where a name is written out in full (a plan, the database).
# Card labels never carry it.
_CHROMA_MARKER = "chroma"


class PlanError(Exception):
    """The plan cannot be expressed against this inventory."""


@dataclass(frozen=True)
class PlanItem:
    """One line of a trade offer."""

    display_name: str
    quantity: int = 1
    rarity: str | None = None
    chroma: bool = False

    def __post_init__(self) -> None:
        if self.quantity < 1:
            raise PlanError(f"{self.display_name!r} quantity must be >= 1")
        if self.rarity is not None and self.rarity not in _RARITY_INDEX:
            raise PlanError(f"unknown rarity {self.rarity!r} for {self.display_name!r}")


def rarity_index(rarity: str | None) -> int:
    """Grid position of a rarity band. Unknown sorts last, so it is scanned last."""
    if rarity is None:
        return len(RARITY_ORDER)
    return _RARITY_INDEX[rarity]


def is_chroma_name(name: str) -> bool:
    return _CHROMA_MARKER in normalize(name)


def plan_order(items: list[PlanItem]) -> list[PlanItem]:
    """Sort a plan into the grid's own order: rarity band, then display name."""
    return sorted(
        items, key=lambda i: (rarity_index(i.rarity), i.display_name.casefold())
    )


def wants_chroma(item: PlanItem) -> bool:
    """Whether this plan line asks for the chroma variant."""
    return item.chroma or is_chroma_name(item.display_name)


def base_name(name: str) -> str:
    """The name as it appears on a card, i.e. without any Chroma qualifier."""
    parts = [p for p in name.split() if _CHROMA_MARKER not in p.casefold()]
    return " ".join(parts) or name


def matches(
    label: str,
    item: PlanItem,
    *,
    card_is_chroma: bool,
    card_rarity: str | None = None,
    minimum: float = 0.72,
) -> bool:
    """Whether a card is this plan item.

    Both observed properties are hard gates, not scoring terms, because the
    display name does not identify an item: 575 of 1080 items share a name with
    another. "Bat" is two items, GODLY and LEGENDARY; "Stickers" is twenty.

    ``card_is_chroma`` cannot come from ``label`` — a chroma card's label reads
    exactly like the base item's.

    ``card_rarity`` of None means the plate could not be read. When the plan
    line states a rarity that is refused rather than ignored: proceeding would
    be picking between same-named items by guess, inside a real trade.
    """
    if card_is_chroma != wants_chroma(item):
        return False
    if item.rarity is not None and card_rarity != item.rarity:
        return False

    wanted = base_name(item.display_name)
    # A shorter name is a high-scoring match for a longer one that contains it:
    # "Rainbow Gun" scores 0.82 against "Rainbow", over any sane threshold. Seen
    # live — a tap meant for Rainbow landed on Rainbow Gun once the grid
    # reflowed. Extra letters on the card mean it is a DIFFERENT item, and MM2
    # has many such pairs (Flowerwood/FlowerwoodGun, Rainbow/Rainbow Gun).
    seen, want = normalize(label), normalize(wanted)
    if seen and want and seen != want:
        longer, shorter = (seen, want) if len(seen) > len(want) else (want, seen)
        if longer.startswith(shorter) and len(longer) - len(shorter) >= 3:
            return False

    return score(label, wanted) >= minimum


def best_match(
    label: str,
    items: list[PlanItem],
    *,
    card_is_chroma: bool,
    card_rarity: str | None = None,
    minimum: float = 0.72,
):
    """The plan item this card is, or None. Ties resolve to nothing."""
    scored = [
        (score(label, base_name(i.display_name)), i)
        for i in items
        if matches(
            label,
            i,
            card_is_chroma=card_is_chroma,
            card_rarity=card_rarity,
            minimum=minimum,
        )
    ]
    if not scored:
        return None
    scored.sort(key=lambda pair: pair[0], reverse=True)
    if len(scored) > 1 and scored[0][0] - scored[1][0] < 0.08:
        return None
    return scored[0][1]
