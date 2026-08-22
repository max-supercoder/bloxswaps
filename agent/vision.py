"""Template matching helpers (spec §11.1 — template-only detect budget)."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np

from agent.templates_registry import TemplateSpec, list_templates, resolve_template_root

DEFAULT_TEMPLATE_THRESHOLD = 0.85


@dataclass(frozen=True)
class TemplateMatch:
    template_id: str
    score: float
    loc_xy: tuple[int, int]
    size_wh: tuple[int, int]

    @property
    def center(self) -> tuple[int, int]:
        x, y = self.loc_xy
        w, h = self.size_wh
        return (x + w // 2, y + h // 2)


def _as_bgr_u8(frame: np.ndarray) -> np.ndarray:
    arr = np.asarray(frame)
    if arr.dtype != np.uint8 or arr.ndim != 3 or arr.shape[2] != 3:
        raise ValueError(f"frame must be HxWx3 uint8, got {arr.shape} {arr.dtype}")
    return arr


def _load_bgr(path: Path) -> np.ndarray:
    try:
        import cv2
    except ImportError as exc:
        raise ImportError("opencv (cv2) required for template matching") from exc
    img = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if img is None:
        raise FileNotFoundError(f"failed to read template image: {path}")
    return img


def match_template(
    frame: np.ndarray,
    template: np.ndarray,
    *,
    threshold: float = DEFAULT_TEMPLATE_THRESHOLD,
    color: bool = False,
) -> TemplateMatch | None:
    """Return best match if score >= threshold; else None.

    Use ``color=True`` when grayscale would collide (e.g. gray vs blue Lobby).
    """
    try:
        import cv2
    except ImportError as exc:
        raise ImportError("opencv (cv2) required for template matching") from exc

    hay = _as_bgr_u8(frame)
    needle = _as_bgr_u8(template)
    if needle.shape[0] > hay.shape[0] or needle.shape[1] > hay.shape[1]:
        return None
    if color:
        result = cv2.matchTemplate(hay, needle, cv2.TM_CCOEFF_NORMED)
        h, w = needle.shape[:2]
    else:
        gray_h = cv2.cvtColor(hay, cv2.COLOR_BGR2GRAY)
        gray_n = cv2.cvtColor(needle, cv2.COLOR_BGR2GRAY)
        result = cv2.matchTemplate(gray_h, gray_n, cv2.TM_CCOEFF_NORMED)
        h, w = gray_n.shape[:2]
    _min_val, max_val, _min_loc, max_loc = cv2.minMaxLoc(result)
    score = float(max_val)
    if score < threshold:
        return None
    return TemplateMatch(
        template_id="",
        score=score,
        loc_xy=(int(max_loc[0]), int(max_loc[1])),
        size_wh=(int(w), int(h)),
    )


def match_named(
    frame: np.ndarray,
    spec: TemplateSpec,
    *,
    threshold: float = DEFAULT_TEMPLATE_THRESHOLD,
    color: bool = False,
) -> TemplateMatch | None:
    tmpl = _load_bgr(spec.path)
    hit = match_template(frame, tmpl, threshold=threshold, color=color)
    if hit is None:
        return None
    return TemplateMatch(
        template_id=spec.id,
        score=hit.score,
        loc_xy=hit.loc_xy,
        size_wh=hit.size_wh,
    )


def match_all(
    frame: np.ndarray,
    *,
    ids: list[str] | None = None,
    root: Path | None = None,
    threshold: float = DEFAULT_TEMPLATE_THRESHOLD,
) -> list[TemplateMatch]:
    specs = list_templates(resolve_template_root(root) if root is None else root)
    selected = list(specs.values()) if ids is None else [specs[i] for i in ids if i in specs]
    hits: list[TemplateMatch] = []
    for spec in selected:
        if not spec.path.is_file():
            continue
        hit = match_named(frame, spec, threshold=threshold)
        if hit is not None:
            hits.append(hit)
    hits.sort(key=lambda m: m.score, reverse=True)
    return hits


def detect_accept_ready(
    frame: np.ndarray,
    *,
    root: Path | None = None,
    threshold: float = DEFAULT_TEMPLATE_THRESHOLD,
) -> bool | None:
    """True if filled-ready wins, False if filled-cooldown wins, None if neither."""
    specs = list_templates(resolve_template_root(root) if root is None else root)
    cooldown = specs.get("trade_window_filled_cooldown")
    ready = specs.get("trade_window_filled_ready")
    if cooldown is None or ready is None:
        return None
    hits = []
    for spec in (cooldown, ready):
        if spec.path.is_file():
            hit = match_named(frame, spec, threshold=threshold)
            if hit is not None:
                hits.append((spec.accept_ready, hit.score))
    if not hits:
        return None
    hits.sort(key=lambda t: t[1], reverse=True)
    return hits[0][0]
