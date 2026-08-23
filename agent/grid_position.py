"""Predict where an item sits in the inventory grid.

The grid is ordered: the two default weapons first, then by rarity tier, then
alphabetically by display name inside a tier. Confirmed against a live grid and
the bot's Redis inventory:

    Redis (sorted)                 Screen
    Harvester    ANCIENT           Default Knife
    Icepiercer   ANCIENT           Default Gun
    ZombieBat    GODLY             Harvester
    Luger        GODLY             Icepiercer
    DefaultGun   COMMON            Bat
    DefaultKnife COMMON            Luger

The position this computes is a HINT, never an instruction. The Redis inventory
is seeded on connect and maintained by settlement deltas with no periodic
resync, so it drifts: the live grid above held four items Redis did not know
about. They happened to sort last, so the known indices survived. One unknown
item in an earlier tier shifts every index after it. So the caller must read the
card it landed on and confirm it before tapping.
"""

from __future__ import annotations

from dataclasses import dataclass

from agent.inventory_grid import COLUMNS_X, VISIBLE_ROWS

# Grid tier order, most valuable first. Positions 1-4 were read off a live grid;
# the rest follow the game's own rarity ladder and are NOT yet confirmed on
# screen, so an item in those tiers must be found by scanning until it is.
RARITY_ORDER = (
    "UNIQUE",
    "ANCIENT",
    "GODLY",
    "LEGENDARY",
    "RARE",
    "UNCOMMON",
    "COMMON",
)
CONFIRMED_TIERS = frozenset({"ANCIENT", "GODLY", "COMMON"})

# Always the first two cards, ahead of every rarity tier.
DEFAULT_FIRST = ("Default Knife", "Default Gun")

COLUMNS = len(COLUMNS_X)


class UnknownRarityError(Exception):
    """Item rarity is not in the grid's ordering."""


@dataclass(frozen=True)
class GridItem:
    item_details_id: str
    display_name: str
    rarity: str


@dataclass(frozen=True)
class GridSlot:
    index: int
    row: int
    column: int
    confirmed_tier: bool

    @property
    def visible_row_when_scrolled_to(self) -> int:
        """Row offset inside the viewport once its row block is scrolled in."""
        return self.row % VISIBLE_ROWS


def rarity_rank(rarity: str) -> int:
    try:
        return RARITY_ORDER.index(rarity.upper())
    except ValueError as exc:
        raise UnknownRarityError(
            f"{rarity!r} is not in the grid ordering {RARITY_ORDER}"
        ) from exc


def order_grid(items: list[GridItem]) -> list[GridItem]:
    """Sort an inventory the way the grid displays it."""
    defaults = [i for i in items if i.display_name in DEFAULT_FIRST]
    defaults.sort(key=lambda i: DEFAULT_FIRST.index(i.display_name))
    rest = [i for i in items if i.display_name not in DEFAULT_FIRST]
    rest.sort(key=lambda i: (rarity_rank(i.rarity), i.display_name.lower()))
    return defaults + rest


def locate(items: list[GridItem], item_details_id: str) -> GridSlot:
    """Where ``item_details_id`` is predicted to sit in the grid."""
    ordered = order_grid(items)
    for index, item in enumerate(ordered):
        if item.item_details_id == item_details_id:
            row, column = divmod(index, COLUMNS)
            return GridSlot(
                index=index,
                row=row,
                column=column,
                confirmed_tier=item.rarity.upper() in CONFIRMED_TIERS,
            )
    raise KeyError(f"{item_details_id!r} is not in this inventory")
