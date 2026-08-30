"""Grid ordering, checked against the live grid on host 204."""

from __future__ import annotations

import pytest

from screen_trader.grid_position import (
    GridItem,
    UnknownRarityError,
    locate,
    order_grid,
    rarity_rank,
)

# Exactly what bot:11547314364:inventory held, with rarities from item_details.
REDIS_INVENTORY = [
    GridItem("id-harvester", "Harvester", "ANCIENT"),
    GridItem("id-icepiercer", "Icepiercer", "ANCIENT"),
    GridItem("id-zombiebat", "Bat", "GODLY"),
    GridItem("id-luger", "Luger", "GODLY"),
    GridItem("id-defaultgun", "Default Gun", "COMMON"),
    GridItem("id-defaultknife", "Default Knife", "COMMON"),
]

# The order those six appeared on screen, left to right.
LIVE_SCREEN_ORDER = [
    "Default Knife",
    "Default Gun",
    "Harvester",
    "Icepiercer",
    "Bat",
    "Luger",
]


def test_ordering_reproduces_the_live_grid() -> None:
    assert [i.display_name for i in order_grid(REDIS_INVENTORY)] == LIVE_SCREEN_ORDER


def test_defaults_come_before_every_rarity_tier() -> None:
    ordered = order_grid(REDIS_INVENTORY)
    assert ordered[0].display_name == "Default Knife"
    assert ordered[1].display_name == "Default Gun"
    assert ordered[2].rarity == "ANCIENT"


def test_rarity_outranks_alphabetical() -> None:
    """Zebra is ANCIENT so it precedes an alphabetically earlier GODLY item."""
    items = [
        GridItem("a", "Zebra", "ANCIENT"),
        GridItem("b", "Apple", "GODLY"),
    ]
    assert [i.display_name for i in order_grid(items)] == ["Zebra", "Apple"]


def test_alphabetical_inside_a_tier() -> None:
    items = [
        GridItem("a", "Luger", "GODLY"),
        GridItem("b", "Bat", "GODLY"),
    ]
    assert [i.display_name for i in order_grid(items)] == ["Bat", "Luger"]


def test_rarity_rank_orders_top_tiers_first() -> None:
    assert rarity_rank("UNIQUE") < rarity_rank("ANCIENT") < rarity_rank("GODLY")
    assert rarity_rank("GODLY") < rarity_rank("COMMON")


def test_rarity_rank_is_case_insensitive() -> None:
    assert rarity_rank("godly") == rarity_rank("GODLY")


def test_unknown_rarity_raises_rather_than_sorting_last() -> None:
    with pytest.raises(UnknownRarityError, match="CHRISTMAS"):
        rarity_rank("CHRISTMAS")


@pytest.mark.parametrize(
    ("item_id", "index", "row", "column"),
    [
        ("id-defaultknife", 0, 0, 0),
        ("id-defaultgun", 1, 0, 1),
        ("id-harvester", 2, 0, 2),
        ("id-icepiercer", 3, 0, 3),
        ("id-zombiebat", 4, 1, 0),
        ("id-luger", 5, 1, 1),
    ],
)
def test_locate_matches_the_live_screen_positions(
    item_id: str, index: int, row: int, column: int
) -> None:
    slot = locate(REDIS_INVENTORY, item_id)
    assert (slot.index, slot.row, slot.column) == (index, row, column)


def test_confirmed_tier_flag_marks_unverified_orderings() -> None:
    assert locate(REDIS_INVENTORY, "id-harvester").confirmed_tier is True
    unverified = [*REDIS_INVENTORY, GridItem("id-x", "Aaa", "LEGENDARY")]
    assert locate(unverified, "id-x").confirmed_tier is False


def test_a_missing_earlier_item_shifts_every_later_index() -> None:
    """Why the computed slot is a hint: Redis drift moves everything after it."""
    before = locate(REDIS_INVENTORY, "id-luger").index
    with_extra = [*REDIS_INVENTORY, GridItem("id-new", "Aardvark", "ANCIENT")]
    assert locate(with_extra, "id-luger").index == before + 1


def test_locate_unknown_item_raises() -> None:
    with pytest.raises(KeyError):
        locate(REDIS_INVENTORY, "id-nope")
