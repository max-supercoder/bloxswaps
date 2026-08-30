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

from screen_trader.reading import explains
from screen_trader.item_match import normalize, score

# ItemRarity as the ENUM declares it (schema.prisma) — NOT the order the grid
# lays items out. Measured on a live grid: GODLY items came before a COMMON one,
# so the grid runs the other way. screen_trader/grid_position.py carries a second,
# contradictory ladder. Neither is confirmed beyond that one adjacency, so
# nothing may SKIP or STOP on this order — only sort by it.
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
    # on a card. Carried so the GRID walk can tell them apart the same way the
    # offer reader does - it had the gates but not the picture, so a search that
    # returned three "Stickers" refused and fell back to a 60s walk.
    image: str | None = None
    lookalikes: tuple = ()
    # Which inventory tab holds it. Pets are on a different tab from weapons,
    # and a leg for one was measured never filling its offer at all: the grid
    # was left on weapons, the walk met every card without meeting the pet, and
    # the trade died on the backend timeout with the offer still empty.
    category: str = ""
    # What makes this line unique. Display name does NOT: a leg can ask for
    # Stickers_G_2024, Stickers_G_2025 and Summer_Stickers_K_2023 at once, and
    # all three print "Stickers". Keying work by the name collapsed them into
    # one entry, so the bot added a single item and called the plan filled.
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

    A whole word, or the end of one - `Chroma`, `Boneblade Chroma` - and not a
    substring anywhere in it. MEASURED over the catalogue: as a plain substring
    this matched `Chromatic` and nothing else, so it had two false positives and
    ZERO true ones. Both `Chromatic_G_2023` and `Chromatic_K_2023` were made
    unidentifiable by it: the chroma chip is a hard gate, the card has no chip,
    the plan line insisted on one, and every card of them was refused.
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
    #
    seen, want = normalize(label), normalize(wanted)
    if seen and want and seen != want and len(seen) == len(want):
        # Same length means nothing was LOST - merges and drops both shorten -
        # and every glyph this reader actually confuses is already folded away
        # by `normalize` (l/1/|/! to i, 0 to o, 5 to s, 8 to b, 2 to z). So a
        # difference that survives at equal length is a real difference, not a
        # misread, unless the generative model can account for it.
        #
        # This is what was wrongly pairing the numbered families. `Glitch1` and
        # `Glitch2` normalize to `giitchi` and `giitchz`, neither explains the
        # other, and they were being matched on the symmetric score alone -
        # 0.857, over the 0.72 floor - which put them in the rival table, which
        # made both items UNSERVABLE and refused every trade holding one.
        # Measured over the catalogue: 0 honest reads refused, 248 cross-item
        # acceptances removed, including all of Sparkle 1-10 against each other.
        if not (explains(wanted, label) or explains(label, wanted)):
            return False

    if seen and want and seen != want:
        longer, shorter = (seen, want) if len(seen) > len(want) else (want, seen)
        if longer.startswith(shorter):
            # The card shows MORE than the item is called. Reading damages a
            # name by merging and dropping strokes, both of which only ever
            # SHORTEN it, so no reading of this item could have produced what
            # is on screen: it is a different item. Counting the extra
            # characters instead let the worst pair in the game through -
            # `normalize` folds l to i, so "eternai" and "eternaiii" differ by
            # two and slipped under a three-character rule - and the artwork
            # cannot clean that up afterwards: measured on the live crop, an
            # Eternal II card scores 0.962 against Eternal II's render and
            # 0.905 against plain Eternal's, a margin of 0.057 against a 0.120
            # requirement.
            #
            # Running the reading model on the READING to let it shrink once
            # more is not the answer either. The reader already spends its one
            # drop getting to what it handed over, and a second one composes
            # into the two-drop path reading.py exists to forbid: an
            # `Eternal II` plate read `eternaii` would explain plain `Eternal`.
            if seen == longer:
                return False
            # The card shows LESS. That IS what reading does, so this side
            # stays as it was: an item with lookalikes cannot be settled by its
            # picture, so its name has to explain the loss, and everything else
            # is held to the length rule.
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

    # Which of these could have PRODUCED this reading. `score` is symmetric, so
    # it cannot tell which way the damage went and ranks a read that lost
    # information best against the shorter name that never had it: measured on
    # a live card, 'Eternal III' read as 'Eternal m' and scored 0.933 against
    # plain `Eternal` and 0.778 against itself - its own name came fourth.
    #
    # Generation is directional and gets it right, because only `Eternal III`
    # can produce `Eternal m`. It decides only when exactly ONE candidate
    # explains the reading; two would be a genuine ambiguity and fall through
    # to the score, and none means the reading is damaged in a way this model
    # does not know about, which is not licence to guess.
    explained = [i for i in allowed if explains(base_name(i.display_name), label)]
    if len(explained) == 1:
        # Unless the one name that explains the reading is a SHORTENING of
        # another name on the table. Generation is directional but the model is
        # not complete: it does not know about a clipped tail, so a `Snowflakes`
        # card read `Snowflake` has no explanation for its own name while
        # `Snowflake` explains it exactly, and the wrong item wins uniquely.
        # Measured over the catalogue, that shape is the whole of the damage -
        # it turned 30 answers wrong, 6 of them from a refusal the score path
        # had already reached, on `Sparkle10`/`Sparkle1`, `Candles`/`Candle`,
        # `Ornament1`/`Ornament` and `Eternal II`/`Eternal`. Refusing these
        # leaves them to the artwork, which is what the rival table is for.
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
