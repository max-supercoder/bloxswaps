"""Soft unknown-scene capture for human review (no abort)."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np

logger = logging.getLogger(__name__)

# Stable repo-relative default; live scripts may override.
_PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_UNKNOWN_DIR = _PROJECT_ROOT / "tests" / "fixtures" / "phase0" / "unknown-scenes"


@dataclass(frozen=True)
class UnknownCaptureResult:
    """Paths written for one unknown-frame capture."""

    png_path: Path
    sidecar_path: Path | None
    reason: str


def capture_unknown(
    frame: np.ndarray,
    *,
    reason: str,
    out_dir: Path | str | None = None,
    scene_label: str | None = None,
    serial: str | None = None,
    write_sidecar: bool = True,
    stamp: datetime | None = None,
) -> UnknownCaptureResult:
    """Save a screenshot (+ optional sidecar) when the classifier misses.

    Soft event: callers must log and continue the poll loop — never abort
    solely because the scene is unknown (test-mode policy; see §36).
    """
    dest = Path(out_dir) if out_dir is not None else DEFAULT_UNKNOWN_DIR
    dest.mkdir(parents=True, exist_ok=True)

    when = stamp or datetime.now(timezone.utc)
    # Filesystem-safe UTC stamp: 20260821T170405Z
    token = when.strftime("%Y%m%dT%H%M%SZ")
    stem = f"unknown_{token}"
    png_path = dest / f"{stem}.png"

    # Avoid clobber if called twice in the same second.
    if png_path.exists():
        n = 1
        while True:
            candidate = dest / f"{stem}_{n:02d}.png"
            if not candidate.exists():
                png_path = candidate
                break
            n += 1

    ok = cv2.imwrite(str(png_path), frame)
    if not ok:
        raise RuntimeError(f"failed to write unknown-scene PNG: {png_path}")

    sidecar_path: Path | None = None
    if write_sidecar:
        sidecar_path = png_path.with_suffix(".txt")
        lines = [
            f"reason={reason}",
            f"timestamp={when.isoformat()}",
            f"scene_label={scene_label or ''}",
            f"serial={serial or ''}",
            f"shape={getattr(frame, 'shape', '')}",
        ]
        sidecar_path.write_text("\n".join(lines) + "\n", encoding="utf-8")

    logger.info(
        "unknown_captured path=%s reason=%s scene_label=%s serial=%s",
        png_path,
        reason,
        scene_label,
        serial,
    )
    return UnknownCaptureResult(
        png_path=png_path, sidecar_path=sidecar_path, reason=reason
    )
