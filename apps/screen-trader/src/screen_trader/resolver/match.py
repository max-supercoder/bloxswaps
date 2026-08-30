"""Crop in, ranked plate strings out.

Two passes on purpose. The hash pass is cheap and only has to keep the right
answer somewhere in the shortlist; the correlation pass is the one that decides,
and it runs over a few dozen candidates rather than all 710.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from screen_trader.resolver import canvas
from screen_trader.resolver.index import ResolverIndex, phash_bits

# How many the hash pass hands to the correlation pass. Measured against the
# real corpus; see BUILD-LOG.
SHORTLIST = 48


@dataclass(frozen=True)
class TextMatch:
    text: str
    score: float
    runner_up: str | None
    runner_up_score: float

    @property
    def margin(self) -> float:
        return self.score - self.runner_up_score


def rank(crop: np.ndarray, index: ResolverIndex, shortlist: int = SHORTLIST) -> list[tuple[float, str]]:
    """Every shortlisted string with its correlation, best first."""
    drawn = canvas.normalise(crop)
    if drawn is None:
        return []
    bits = phash_bits(drawn)
    distance = np.count_nonzero(index.hashes != bits, axis=1)
    keep = np.argsort(distance, kind="stable")[: max(1, shortlist)]
    scored = [(canvas.score(drawn, index.canvases[i]), index.strings[i]) for i in keep]
    scored.sort(reverse=True)
    return scored


def best(crop: np.ndarray, index: ResolverIndex, shortlist: int = SHORTLIST) -> TextMatch | None:
    scored = rank(crop, index, shortlist)
    if not scored:
        return None
    top_score, top_text = scored[0]
    if len(scored) > 1:
        second_score, second_text = scored[1]
    else:
        second_score, second_text = 0.0, None
    return TextMatch(top_text, top_score, second_text, second_score)
