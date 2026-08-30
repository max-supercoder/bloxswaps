"""Drop the resolver in where the reader is called, without removing the reader.

`inventory_grid.read_row_label` returns a string and the callers gate on it. The
resolver answers a different, better question - which ITEM - so the adapter
keeps both: it returns the string for the existing callers and carries the
resolved item alongside for the ones that want it.

Nothing here decides policy. If the templates are not confident the reader is
asked, and if neither settles it the answer is a refusal, which is the whole
point: a silent low-confidence guess moves someone's property.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

import numpy as np

from screen_trader.resolver import resolve as resolver
from screen_trader.resolver.index import ResolverIndex
from screen_trader.resolver.vocabulary import CatalogueItem, Vocabulary

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class LabelReading:
    """What the plate says, and which item that makes it, when it can be told."""

    text: str
    item: CatalogueItem | None
    source: str
    score: float
    margin: float
    reason: str | None = None

    def __bool__(self) -> bool:
        return bool(self.text)

    def __str__(self) -> str:
        return self.text


class ResolvingReader:
    """Reader-shaped, so it can be passed anywhere the RapidOCR reader is."""

    def __init__(
        self,
        index: ResolverIndex,
        vocab: Vocabulary,
        *,
        fallback=None,
        icon_hashes: dict[str, np.ndarray] | None = None,
    ) -> None:
        self.index = index
        self.vocab = vocab
        self.fallback = fallback
        self.icon_hashes = icon_hashes or {}

    def read(self, crop: np.ndarray) -> str:
        """Whatever the plain reader says, unchanged.

        This is the interface EVERY caller uses, and only a fraction of them are
        reading an item: the rest are leaderboard rows, the partner's name, the
        claim banner, quantity badges. Answering those out of a 710-ITEM
        vocabulary is not a degraded answer, it is a wrong one - wired that way,
        the agent read the leaderboard as `Red Icecrusher` and `Zombie Camo`,
        could not find the player it wanted, and cancelled every trade with
        `'opbloxbm' not in the lobby`.

        So the templates do not get to answer unless the caller has said it is
        holding an item. That is `resolve_label`, and nothing else reaches it.
        """
        return self.fallback.read(crop) if self.fallback is not None else ""

    def resolve_label(
        self,
        crop: np.ndarray,
        *,
        icon_crop: np.ndarray | None = None,
        card_rarity: str | None = None,
        card_is_chroma: bool | None = None,
    ) -> str:
        """The item name on this plate, template-first, reader behind it."""
        return self.resolve(
            crop,
            icon_crop=icon_crop,
            card_rarity=card_rarity,
            card_is_chroma=card_is_chroma,
        ).text

    def resolve(
        self,
        label_crop: np.ndarray,
        *,
        icon_crop: np.ndarray | None = None,
        card_rarity: str | None = None,
        card_is_chroma: bool | None = None,
    ) -> LabelReading:
        out = resolver.resolve(
            label_crop,
            index=self.index,
            vocab=self.vocab,
            icon_crop=icon_crop,
            icon_hashes=self.icon_hashes,
            reader=self.fallback,
            card_rarity=card_rarity,
            card_is_chroma=card_is_chroma,
        )
        # Logged on every card, because the only way to know whether the
        # templates are earning their place in real trades is to count how often
        # they answer and how often the reader has to.
        logger.info(
            "label_resolved text=%r item=%s src=%s score=%.3f margin=%.3f%s",
            out.text,
            getattr(out.item, "in_game_name", None),
            out.source or "none",
            out.text_score,
            out.text_margin,
            "" if out.reason is None else " reason=%s" % out.reason,
        )
        return LabelReading(
            text=out.text or "",
            item=out.item,
            source=out.source,
            score=out.text_score,
            margin=out.text_margin,
            reason=out.reason,
        )

    def resolve_row(self, frame, row_y: int, column: int, **kwargs) -> LabelReading:
        """Identify one inventory card, label and icon together.

        The grid callers only ever have a frame and a cell, and the icon sits in
        a box they already know how to compute - so the tiebreak costs them
        nothing to reach.
        """
        from screen_trader.inventory_grid import row_card_box, row_label_box

        label = row_label_box(frame, row_y, column)
        card = row_card_box(frame, row_y, column)
        return self.resolve(
            frame[label.y : label.y + label.h, label.x : label.x + label.w],
            icon_crop=frame[card.y : card.y + card.h, card.x : card.x + card.w],
            **kwargs,
        )
