"""Which of the items sharing a name this card is, decided by the picture.

Only ever asked when the string has already been settled and more than one
catalogue row carries it - 205 strings, 575 rows. The text stage cannot help
here by construction: these items print the SAME string.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from screen_trader.resolver.index import phash_bits
from screen_trader.resolver.vocabulary import CatalogueItem

# How close two candidates may sit before the answer is "cannot tell". A wrong
# item is unrecoverable and a refusal is a retry, so this is deliberately not
# generous. Calibrated against the real corpus; see BUILD-LOG.
MIN_ICON_MARGIN = 6.0
ICON_SIDE = 64


@dataclass(frozen=True)
class IconChoice:
    item: CatalogueItem | None
    distance: float
    runner_up: CatalogueItem | None
    runner_up_distance: float
    reason: str | None = None

    @property
    def margin(self) -> float:
        return self.runner_up_distance - self.distance


def _prepare(image: np.ndarray) -> np.ndarray:
    import cv2

    if image.ndim == 3 and image.shape[2] == 4:
        image = cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    return cv2.resize(gray, (ICON_SIDE, ICON_SIDE), interpolation=cv2.INTER_AREA)


def hash_render(image: np.ndarray) -> np.ndarray:
    return phash_bits(_prepare(image))


def choose(
    crop: np.ndarray, candidates: list[CatalogueItem], hashes: dict[str, np.ndarray]
) -> IconChoice:
    """The candidate whose catalogue render this card's icon looks most like."""
    known = [c for c in candidates if c.item_id in hashes]
    if not known:
        return IconChoice(None, 0.0, None, 0.0, "no renders for any candidate")
    if len(known) == 1:
        return IconChoice(known[0], 0.0, None, float("inf"))

    bits = hash_render(crop)
    # Keyed on the distance alone. Sorting the pairs let a TIE fall through to
    # comparing the CatalogueItems themselves, which are not orderable, and the
    # TypeError was swallowed by add_plan's `except Exception` and reported as
    # BOT_MISSING_ITEMS - the whole leg lost. Ties are the NORMAL case here:
    # two items sharing a name often share a render too.
    ranked = sorted(
        ((float(np.count_nonzero(hashes[c.item_id] != bits)), c) for c in known),
        key=lambda pair: pair[0],
    )
    (best_d, best_c), (second_d, second_c) = ranked[0], ranked[1]
    if second_d - best_d < MIN_ICON_MARGIN:
        return IconChoice(None, best_d, second_c, second_d, "too_close")
    return IconChoice(best_c, best_d, second_c, second_d)


def build_hashes(items: tuple[CatalogueItem, ...]) -> dict[str, np.ndarray]:
    """phash of every catalogue render, keyed by item id.

    Items whose render cannot be fetched are simply absent, and `choose` treats
    an absent candidate as unrankable rather than as a loss - deleting a real
    candidate from a forced choice produces a confident wrong answer, not a tie.
    """
    from screen_trader import artwork

    out: dict[str, np.ndarray] = {}
    for item in items:
        render = artwork.reference(item.image) if item.image else None
        if render is None:
            continue
        out[item.item_id] = hash_render(render)
    return out
