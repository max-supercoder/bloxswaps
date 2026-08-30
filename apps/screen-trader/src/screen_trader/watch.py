"""Per-region change detection, so expensive reads only run when they must.

A trade tick does not need to re-read the screen; it needs to know what CHANGED.
The two are very different prices. Reading all eight offer slots costs eight OCR
passes (~160ms), while fingerprinting those same eight regions costs well under
a millisecond. The state that actually drives the trade — which button is on
offer — is a colour read of one fixed box and needs no OCR at all.

So each region carries a cheap fingerprint, a tick compares fingerprints, and
only the regions that moved are read properly.

The one rule that is not an optimisation: anything about to commit real items
must re-read rather than trust a cached value. ``TradeWatcher.force`` drops the
cache so the next poll reports a region as changed, and the accept path calls it
on the offers before committing.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import cv2
import numpy as np

from screen_trader.trade_window import (
    ACCEPT_BOX,
    PARTNER_HEADER_BOX,
    SLOTS_PER_SIDE,
    Box,
    label_box,
    slot_box,
)
from screen_trader.window_reader import SIDES

# Fingerprint resolution. 8x8 is enough to notice an item appearing or a button
# changing colour, and small enough that hashing a region is free next to the
# 3-20ms the screenshot itself costs.
FINGERPRINT_EDGE = 8
# Quantisation step. Without it, dither and compression noise register as change
# on a screen that is visually identical.
FINGERPRINT_LEVELS = 16


def fingerprint(frame: np.ndarray, box: Box) -> bytes:
    """A cheap, noise-tolerant summary of one region."""
    region = box.scaled((frame.shape[1], frame.shape[0])).crop(frame)
    if region.size == 0:
        return b""
    grey = cv2.cvtColor(region, cv2.COLOR_BGR2GRAY)
    small = cv2.resize(grey, (FINGERPRINT_EDGE, FINGERPRINT_EDGE), interpolation=cv2.INTER_AREA)
    return (small // FINGERPRINT_LEVELS).astype(np.uint8).tobytes()


def trade_regions() -> dict[str, Box]:
    """Every region of the trade window worth watching separately."""
    regions: dict[str, Box] = {
        "button": Box(*ACCEPT_BOX),
        "partner_header": Box(*PARTNER_HEADER_BOX),
    }
    for side in SIDES:
        for index in range(SLOTS_PER_SIDE):
            slot = slot_box(side, index)
            label = label_box(side, index)
            # One region covering the icon and its plate: an item changing is a
            # change to either, and watching them apart doubles the work to say
            # the same thing.
            regions[f"{side}_{index}"] = Box(
                slot.x, slot.y, slot.w, label.y + label.h - slot.y
            )
    return regions


@dataclass
class TradeWatcher:
    """Tracks which regions of the trade window have moved since last tick."""

    regions: dict[str, Box] = field(default_factory=trade_regions)
    _seen: dict[str, bytes] = field(default_factory=dict, init=False)

    def poll(self, frame: np.ndarray) -> set[str]:
        """Region names whose contents changed since the previous poll.

        The first poll reports every region as changed, because nothing has been
        read yet and treating that as "no change" would skip the initial read.
        """
        changed: set[str] = set()
        for name, box in self.regions.items():
            current = fingerprint(frame, box)
            if self._seen.get(name) != current:
                changed.add(name)
                self._seen[name] = current
        return changed

    def force(self, *names: str) -> None:
        """Drop cached fingerprints so the next poll reports them as changed.

        Call before acting on a region whose staleness would be costly — the
        offers, immediately before accepting.
        """
        targets = names or tuple(self.regions)
        for name in targets:
            self._seen.pop(name, None)

    def slots_changed(self, changed: set[str], side: str) -> list[int]:
        """Indices of one side's slots that moved, for a targeted re-read.

        Only numbered regions count: "partner_header" shares the "partner_"
        prefix but is not a slot.
        """
        prefix = f"{side}_"
        indices = []
        for name in changed:
            if not name.startswith(prefix):
                continue
            suffix = name[len(prefix) :]
            if suffix.isdigit():
                indices.append(int(suffix))
        return sorted(indices)
