"""The closed set of strings the screen can print, and what each one can mean.

Built from the catalogue rather than from anything the reader produced, because
the point of a closed vocabulary is that a reading which is not in it is wrong
by construction.
"""

from __future__ import annotations

import json
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class CatalogueItem:
    item_id: str
    in_game_name: str
    display_name: str
    rarity: str
    chroma: bool
    type: str
    image: str


@dataclass(frozen=True)
class Vocabulary:
    """Every distinct plate string, and the items each one could be."""

    items: tuple[CatalogueItem, ...]
    by_display: dict[str, tuple[CatalogueItem, ...]]

    @property
    def strings(self) -> tuple[str, ...]:
        return tuple(sorted(self.by_display))

    def candidates(self, display_name: str) -> tuple[CatalogueItem, ...]:
        return self.by_display.get(display_name, ())

    def is_ambiguous(self, display_name: str) -> bool:
        """Whether the string alone leaves more than one item standing."""
        return len(self.by_display.get(display_name, ())) > 1


def load(path: str | Path) -> Vocabulary:
    rows = json.loads(Path(path).read_text(encoding="utf-8"))
    items = tuple(
        CatalogueItem(
            item_id=row["id"],
            in_game_name=row["inGameName"],
            display_name=row["displayName"],
            rarity=row["rarity"],
            chroma=bool(row["chroma"]),
            type=row["type"],
            image=row["image"],
        )
        for row in rows
    )
    grouped: dict[str, list[CatalogueItem]] = defaultdict(list)
    for item in items:
        grouped[item.display_name].append(item)
    return Vocabulary(
        items=items,
        by_display={name: tuple(group) for name, group in grouped.items()},
    )
