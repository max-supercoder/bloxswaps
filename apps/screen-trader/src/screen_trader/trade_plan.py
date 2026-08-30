"""What the bot must put into a trade, in the order the grid presents it.

The inventory grid is sorted by rarity and then alphabetically by display name,
so a plan walked in that same order only ever scrolls forward; any other order
scrolls back and forth over the same rows and can pass an item twice.

Chroma is neither a rarity nor part of the name: a chroma card's label reads
exactly like the base item's and the chroma-ness is a separate green chip above
the name plate, so it must be observed on the card. A chroma item is a DIFFERENT
item from its base, so matching gates on the flag rather than scoring it.
"""

from __future__ import annotations

from dataclasses import dataclass

from screen_trader.reading import explains
from screen_trader.item_match import normalize, score

# ItemRarity as the ENUM declares it (schema.prisma) — NOT the order the grid
# lays items out: on a live grid GODLY came before COMMON, and
# screen_trader/grid_position.py carries a second, contradictory ladder. Neither
# is confirmed, so nothing may SKIP or STOP on this order — only sort by it.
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
    # This item's catalogue render, and those of the items that read identically
    # on a card, so the GRID walk can tell them apart the same way the offer
    # reader does - without the picture a search returning three "Stickers"
    # refused and fell back to a 60s walk.
    image: str | None = None
    lookalikes: tuple = ()
    # Which inventory tab holds it. Pets are on a different tab from weapons, and
    # a leg left on the wrong tab never fills its offer at all.
    category: str = ""
    # What makes this line unique. Display name does NOT: a leg can ask for three
    # items that all print "Stickers", and keying work by the name collapsed them
    # into one, so the bot added a single item and called the plan filled.
    item_id: str | None = None

    @property
    def key(self) -> str:
        """Identity for bookkeeping. Falls back to the name when unknown."""
        return self.item_id or self.display_name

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
    """Whether a DISPLAY NAME names the chroma variant.

    A whole word, or the end of one - `Chroma`, `Boneblade Chroma` - never a
    substring. As a plain substring it matched only `Chromatic*`: two false
    positives, zero true ones, and both those items were made unidentifiable
    because the chip is a hard gate their cards do not carry.
    """
    return any(
        word == _CHROMA_MARKER or word.endswith(_CHROMA_MARKER)
        for word in (normalize(part) for part in name.split())
    )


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
    another. ``card_is_chroma`` cannot come from ``label`` — a chroma card's
    label reads exactly like the base item's.

    ``card_rarity`` of None means the plate could not be read, and a plan line
    that states a rarity refuses rather than ignores it: proceeding would be
    picking between same-named items by guess, inside a real trade.
    """
    if card_is_chroma != wants_chroma(item):
        return False
    if item.rarity is not None and card_rarity != item.rarity:
        return False

    wanted = base_name(item.display_name)
    # A shorter name scores high against a longer one containing it: "Rainbow
    # Gun" scores 0.82 against "Rainbow", over any sane threshold. Extra letters
    # on the card mean a DIFFERENT item, and MM2 has many such pairs.
    seen, want = normalize(label), normalize(wanted)
    if seen and want and seen != want and len(seen) == len(want):
        # Same length means nothing was LOST - merges and drops both shorten -
        # and every glyph this reader confuses is already folded by `normalize`.
        # So an equal-length difference is a real difference unless the
        # generative model accounts for it. Without this the numbered families
        # paired on the score alone (`Glitch1`/`Glitch2` at 0.857, over the 0.72
        # floor), which made both UNSERVABLE. Measured over the catalogue: 0
        # honest reads refused, 248 cross-item acceptances removed.
        if not (explains(wanted, label) or explains(label, wanted)):
            return False

    if seen and want and seen != want:
        longer, shorter = (seen, want) if len(seen) > len(want) else (want, seen)
        if longer.startswith(shorter):
            # The card shows MORE than the item is called. Reading only ever
            # SHORTENS a name, so no reading of this item produced what is on
            # screen: it is a different item. Counting the extra characters
            # instead let "eternai"/"eternaiii" (two apart, under a
            # three-character rule) through, and the artwork cannot settle that
            # pair - 0.057 of margin against a 0.120 requirement. Re-running the
            # reading model on the READ to shrink it once more is not the answer
            # either: it composes into the two-drop path reading.py forbids.
            if seen == longer:
                return False
            # The card shows LESS, which IS what reading does. An item with
            # lookalikes cannot be settled by its picture, so its name has to
            # explain the loss; everything else is held to the length rule.
            if item.lookalikes and not explains(wanted, label):
                return False
            if len(longer) - len(shorter) >= 3:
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
    allowed = [
        i
        for i in items
        if matches(
            label,
            i,
            card_is_chroma=card_is_chroma,
            card_rarity=card_rarity,
            minimum=minimum,
        )
    ]
    if not allowed:
        return None

    # Which of these could have PRODUCED this reading. `score` is symmetric and
    # ranks a lossy read best against the shorter name that never had it
    # ('Eternal m': 0.933 for plain `Eternal`, 0.778 for `Eternal III`).
    # Generation is directional and decides only when exactly ONE candidate
    # explains the reading; two is a genuine ambiguity and falls through to the
    # score, and none means damage this model does not know about.
    explained = [i for i in allowed if explains(base_name(i.display_name), label)]
    if len(explained) == 1:
        # Unless that name is a SHORTENING of another on the table. The model
        # does not know about a clipped tail, so a `Snowflakes` card read
        # `Snowflake` is explained only by `Snowflake` and the wrong item wins
        # uniquely - measured, 30 answers wrong (`Sparkle10`/`Sparkle1`,
        # `Candles`/`Candle`, `Eternal II`/`Eternal`). Refusing leaves them to
        # the artwork, which is what the rival table is for.
        mine = normalize(base_name(explained[0].display_name))
        shortened = any(
            other != mine and other.startswith(mine)
            for other in (
                normalize(base_name(i.display_name))
                for i in allowed
                if i is not explained[0]
            )
        )
        if not shortened:
            return explained[0]

    scored = [(score(label, base_name(i.display_name)), i) for i in allowed]
    scored.sort(key=lambda pair: pair[0], reverse=True)
    if len(scored) > 1 and scored[0][0] - scored[1][0] < 0.08:
        return None
    return scored[0][1]
