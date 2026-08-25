"""Frames kept from a completed trade, for manual review.

Only two are worth keeping: the COMMIT frame, which shows both offers whole at
the last instant either side could change them, and each CLAIM frame, which is
the only record of what came back once the window has closed.
"""

from __future__ import annotations

import os
import time
from pathlib import Path

import cv2
import numpy as np

DEFAULT_ROOT = Path(os.environ.get("AGENT_EVIDENCE_ROOT", "evidence"))
# JPEG because a person reads these, not a template matcher
JPEG_QUALITY = 85
KEEP_DAYS = 30


class Evidence:
    """Frames for one trade, written under a directory named after it."""

    def __init__(self, key: str, *, root: Path | None = None) -> None:
        self.dir = (root or DEFAULT_ROOT) / key
        self.files: list[str] = []

    def keep(self, frame: np.ndarray, label: str) -> str:
        """Write one frame. The name orders them as they happened."""
        self.dir.mkdir(parents=True, exist_ok=True)
        name = f"{len(self.files):02d}_{label}.jpg"
        cv2.imwrite(
            str(self.dir / name), frame, [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY]
        )
        self.files.append(name)
        return name


def prune(root: Path | None = None, *, keep_days: int = KEEP_DAYS) -> int:
    """Delete trade directories older than the retention window."""
    base = root or DEFAULT_ROOT
    if not base.is_dir():
        return 0
    cutoff = time.time() - keep_days * 86400
    removed = 0
    for trade_dir in base.iterdir():
        if not trade_dir.is_dir() or trade_dir.stat().st_mtime >= cutoff:
            continue
        for file in trade_dir.iterdir():
            file.unlink()
        trade_dir.rmdir()
        removed += 1
    return removed
