"""Hash threshold calibration helpers (§11.5.6 / Q13)."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import imagehash
from PIL import Image


DEFAULT_THRESHOLDS = {
    "phash": 10,
    "dhash": 10,
    "colorhash": 6,
}


@dataclass
class PairDistance:
    a: str
    b: str
    phash: int
    dhash: int
    colorhash: int


def _load(path: Path) -> Image.Image:
    return Image.open(path).convert("RGB")


def hash_distances(path_a: Path, path_b: Path) -> PairDistance:
    ia = _load(path_a)
    ib = _load(path_b)
    return PairDistance(
        a=path_a.stem,
        b=path_b.stem,
        phash=int(imagehash.phash(ia) - imagehash.phash(ib)),
        dhash=int(imagehash.dhash(ia) - imagehash.dhash(ib)),
        colorhash=int(imagehash.colorhash(ia) - imagehash.colorhash(ib)),
    )


def calibrate_thresholds(
    icon_paths: list[Path],
    chroma_pairs: list[tuple[str, str]] | None = None,
) -> dict[str, Any]:
    """Pairwise distances + chroma pair report for threshold decisions."""
    stems = {p.stem: p for p in icon_paths}
    pairs: list[PairDistance] = []
    names = list(stems.keys())
    for i, a in enumerate(names):
        for b in names[i + 1 :]:
            pairs.append(hash_distances(stems[a], stems[b]))

    chroma_report: list[dict[str, Any]] = []
    for chroma, base in chroma_pairs or []:
        if chroma not in stems or base not in stems:
            chroma_report.append(
                {
                    "chroma": chroma,
                    "base": base,
                    "error": "missing_icon",
                }
            )
            continue
        d = hash_distances(stems[chroma], stems[base])
        chroma_report.append(
            {
                "chroma": chroma,
                "base": base,
                "phash": d.phash,
                "dhash": d.dhash,
                "colorhash": d.colorhash,
                "phash_within_default": d.phash <= DEFAULT_THRESHOLDS["phash"],
                "dhash_within_default": d.dhash <= DEFAULT_THRESHOLDS["dhash"],
                "colorhash_within_default": d.colorhash
                <= DEFAULT_THRESHOLDS["colorhash"],
                "exclude_luminance_for_chroma": (
                    d.phash <= DEFAULT_THRESHOLDS["phash"]
                    or d.dhash <= DEFAULT_THRESHOLDS["dhash"]
                ),
            }
        )

    return {
        "default_thresholds": dict(DEFAULT_THRESHOLDS),
        "pair_count": len(pairs),
        "pairs": [d.__dict__ for d in pairs],
        "chroma_pairs": chroma_report,
    }
