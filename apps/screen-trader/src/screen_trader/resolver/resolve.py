"""The whole resolver: a label crop and an icon crop in, an item id or a refusal out.

Sits behind the same call site the RapidOCR reader is used from, so the reader
stays available as a fallback rather than being deleted on the strength of a
matcher that has not yet earned it.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

import numpy as np

from screen_trader.resolver import icons, match
from screen_trader.resolver.index import ResolverIndex
from screen_trader.resolver.vocabulary import CatalogueItem, Vocabulary

logger = logging.getLogger(__name__)

# Below this the text stage has not identified a string and the reader is asked
# instead.
#
# Measured on 265 grid cells from 24 real trade-window frames, and against the
# whole catalogue rendered and then deliberately degraded:
#
#   floor  real coverage   clean   blur3+noise8   blur5+noise14
#   0.82        23.0%      0 wrong    0 wrong        0 wrong
#   0.70        35.1%      0 wrong    0 wrong        3 wrong
#   0.60        51.7%      0 wrong    4 wrong       31 wrong
#
# 0.70 because every real capture is far cleaner than the blur5 condition that
# produced those three, and each card the templates answer is a card kept away
# from the reader that returns `Eternal Il` for `Eternal II`. Below 0.70 the
# error count climbs fast, which is where this stops being a good trade.
MIN_TEXT_SCORE = 0.70
# And below this gap to the runner-up, two strings are too close to separate.
MIN_TEXT_MARGIN = 0.03


@dataclass(frozen=True)
class Resolution:
    item: CatalogueItem | None
    text: str | None
    text_score: float
    text_margin: float
    source: str  # "template", "reader", or "" when nothing resolved
    reason: str | None = None

    @property
    def resolved(self) -> bool:
        return self.item is not None


def resolve(
    label_crop: np.ndarray,
    *,
    index: ResolverIndex,
    vocab: Vocabulary,
    icon_crop: np.ndarray | None = None,
    icon_hashes: dict[str, np.ndarray] | None = None,
    reader=None,
    card_rarity: str | None = None,
    card_is_chroma: bool | None = None,
) -> Resolution:
    """``card_rarity`` and ``card_is_chroma`` are read off the plate itself.

    They are free and they are hard gates, so they run before the picture does.
    The plate is the rarity colour and the chip above it says chroma, and the
    existing window code already extracts both - so a leg holding twenty
    `Stickers` is usually cut to a handful before any render is fetched. It
    also covers the eleven Chroma items whose catalogue render cannot be
    fetched at all: chroma is settled by the chip, never by a picture that does
    not exist.
    """
    picked = match.best(label_crop, index)
    text, score, margin, source = None, 0.0, 0.0, ""

    if picked is not None:
        score, margin = picked.score, picked.margin
        if score >= MIN_TEXT_SCORE and margin >= MIN_TEXT_MARGIN:
            text, source = picked.text, "template"

    if text is None and reader is not None:
        # The reader is not held to the vocabulary, so what it returns is only
        # useful when it lands exactly on a string the vocabulary knows.
        raw = (reader.read(label_crop) or "").strip()
        if raw in vocab.by_display:
            text, source = raw, "reader"

    if text is None:
        return Resolution(
            None, picked.text if picked else None, score, margin, "", "no_confident_string"
        )

    candidates = list(vocab.candidates(text))
    if card_rarity is not None:
        candidates = [c for c in candidates if c.rarity == card_rarity] or candidates
    if card_is_chroma is not None:
        narrowed = [c for c in candidates if c.chroma == card_is_chroma]
        if narrowed:
            candidates = narrowed
    if not candidates:
        return Resolution(None, text, score, margin, source, "no_candidate_after_gates")
    if len(candidates) == 1:
        return Resolution(candidates[0], text, score, margin, source)

    if icon_crop is None or not icon_hashes:
        return Resolution(None, text, score, margin, source, "shared_name_no_icon")

    chosen = icons.choose(icon_crop, candidates, icon_hashes)
    if chosen.item is None:
        return Resolution(None, text, score, margin, source, chosen.reason or "icon_undecided")
    return Resolution(chosen.item, text, score, margin, source)
