"""Template matching helpers (spec §11.1 — template-only detect budget)."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

from screen_trader.templates_registry import TemplateSpec, list_templates, resolve_template_root

DEFAULT_TEMPLATE_THRESHOLD = 0.85

# Resolution the template corpus was captured at (manifest environment.resolution).
REFERENCE_WIDTH = 1600
REFERENCE_HEIGHT = 900

# Roblox does not scale its UI proportionally to the render resolution: an
# 800x450 render draws the Reconnect button at 0.40x its 1600x900 size where
# proportional predicts 0.50x, and the proportional guess scored 0.319 against
# 0.839 for 0.40x. So the factor is searched, in a band relative to that guess;
# the upper bound covers the largest deviation measured, 1.34x proportional.
UI_SCALE_SEARCH_BAND = (0.70, 1.40)
UI_SCALE_SEARCH_STEP = 0.02

# A resampled template peaks lower than the ~0.99 of a native-resolution one, so
# only learn the factor from a hit clearly good enough to be the real element,
# and stop searching once one is that good.
SCALE_LEARN_MIN_SCORE = 0.75
SCALE_CONFIDENT_SCORE = 0.95


# Below this a resized template is too small to carry a usable signature.
MIN_TEMPLATE_EDGE = 8

# How far from its recorded origin a template is searched. Wide enough to absorb
# a scaled position being a few px out, narrow enough that the search is a small
# fraction of the frame.
ORIGIN_SEARCH_MARGIN = 44

# Factors already measured live, keyed (frame_w, frame_h, reference_w, reference_h).
# Without a seed the band is only escaped once something matches, so a frame where
# nothing does — the launch prompt, an unrecognised screen — pays the full sweep
# every tick forever.
KNOWN_UI_SCALE: dict[tuple[int, int, int, int], float] = {
    (800, 450, 1600, 900): 0.49,
}

# Measured per template — see _scale_key for why one number per resolution is
# not enough. Seeded empty; KNOWN_UI_SCALE is tried first as a guess instead.
_learned_ui_scale: dict[tuple[str, int, int, int, int], float] = {}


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


# Decoded templates, keyed by path and mtime. match_named is called 14 times per
# lobby tick and would otherwise re-read and re-decode each PNG every time. The
# mtime is in the key so an edited asset is picked up without a restart.
_decoded: dict[tuple[str, int], np.ndarray] = {}


def _load_bgr(path: Path) -> np.ndarray:
    try:
        import cv2
    except ImportError as exc:
        raise ImportError("opencv (cv2) required for template matching") from exc

    try:
        key = (str(path), path.stat().st_mtime_ns)
    except OSError as exc:
        raise FileNotFoundError(f"failed to read template image: {path}") from exc
    hit = _decoded.get(key)
    if hit is not None:
        return hit

    img = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if img is None:
        raise FileNotFoundError(f"failed to read template image: {path}")
    # Never handed out for writing: callers resize into a new array.
    img.flags.writeable = False
    _decoded[key] = img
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


def _resized(template: np.ndarray, factor: float) -> np.ndarray | None:
    width = round(template.shape[1] * factor)
    height = round(template.shape[0] * factor)
    if width < MIN_TEMPLATE_EDGE or height < MIN_TEMPLATE_EDGE:
        return None
    interp = cv2.INTER_AREA if factor < 1 else cv2.INTER_CUBIC
    return cv2.resize(template, (width, height), interpolation=interp)


def _scale_key(
    template_id: str, frame: np.ndarray, reference: tuple[int, int]
) -> tuple[str, int, int, int, int]:
    """What a learned factor belongs to: this template at this frame size.

    Keyed per template, not per resolution: Roblox scales a button's box with the
    layout and its text with the device density, so two elements of one screen
    need different factors (the join prompt's heading needs 1.34 where its Play
    button needs 1.00). One shared number let whichever matched first lock the
    rest to its factor.
    """
    frame_h, frame_w = frame.shape[:2]
    return (template_id, frame_w, frame_h, *reference)


def _search_factors(
    template_id: str,
    frame: np.ndarray,
    reference: tuple[int, int],
    *,
    full_frame: bool = False,
) -> list[float]:
    """Absolute resize factors to try, best guess first.

    The learned factor leads so the common path is a single matchTemplate; the
    band behind it is what finds the factor in the first place, and what covers
    a resolution whose UI scale has not been measured yet.
    """
    frame_h, frame_w = frame.shape[:2]
    ref_w, ref_h = reference

    # Matching the capture resolution does NOT imply matching its UI scale: the
    # join prompt heading is 170px in the corpus and 228px on an emulator
    # rendering the same 800x450, because the two devices differ in density.
    proportional = frame_w / ref_w

    # A whole-screen capture scales with the SCREEN; a crop of a UI element scales
    # with the UI, and Roblox scales those differently (0.50 vs 0.39 at 800x450) —
    # a full frame sized by the UI factor scores 0.213 against itself. This only
    # gets a full-frame template the right SIZE; its interior UI is still drawn at
    # another scale, which is why they are being replaced by crops.
    if full_frame:
        return [proportional]

    # Once this template's factor is measured there is nothing left to search. Not
    # just a saving: a detector that does NOT match sweeps every candidate before
    # giving up, and the lobby frame runs three of those per tick — 1.3s, against
    # a 15-20ms capture.
    learned = _learned_ui_scale.get(_scale_key(template_id, frame, reference))
    if learned is not None:
        return [learned]

    factors: list[float] = []
    # A resolution measured before is the best first guess but only a guess: the
    # band still follows it, so a template it does not suit is found, not missed.
    seed = KNOWN_UI_SCALE.get((frame_w, frame_h, ref_w, ref_h))
    if seed is not None:
        factors.append(seed)
    low, high = UI_SCALE_SEARCH_BAND
    steps = round((high - low) / UI_SCALE_SEARCH_STEP)
    for i in range(steps + 1):
        factor = proportional * (low + i * UI_SCALE_SEARCH_STEP)
        if all(abs(factor - seen) > 1e-6 for seen in factors):
            factors.append(factor)
    return factors


def _search_window(frame, spec, factor, tmpl_shape):
    """The slice of the frame to look in, and where it starts.

    Falls back to the whole frame when the template records no origin, so an
    unmeasured template still works, just slower.
    """
    if spec.origin is None:
        return frame, (0, 0)

    frame_h, frame_w = frame.shape[:2]
    ref_w, ref_h = spec.reference
    scale_x, scale_y = frame_w / ref_w, frame_h / ref_h
    x = round(spec.origin[0] * scale_x)
    y = round(spec.origin[1] * scale_y)

    left = max(0, x - ORIGIN_SEARCH_MARGIN)
    top = max(0, y - ORIGIN_SEARCH_MARGIN)
    right = min(frame_w, x + tmpl_shape[1] + ORIGIN_SEARCH_MARGIN)
    bottom = min(frame_h, y + tmpl_shape[0] + ORIGIN_SEARCH_MARGIN)
    if right - left < tmpl_shape[1] or bottom - top < tmpl_shape[0]:
        return frame, (0, 0)
    return frame[top:bottom, left:right], (left, top)


def match_named(
    frame: np.ndarray,
    spec: TemplateSpec,
    *,
    threshold: float = DEFAULT_TEMPLATE_THRESHOLD,
    color: bool = False,
) -> TemplateMatch | None:
    frame_h, frame_w = frame.shape[:2]
    full_frame = spec.kind == "full_frame"
    if full_frame and (frame_w, frame_h) != spec.reference:
        # A whole-screen capture can only match the resolution it was taken at:
        # its interior UI is drawn at a different scale on any other render, so no
        # resize brings it into agreement (~0.2 for every one at 800x450). Not an
        # optimisation of a working path — these cost 50-77ms EACH, ~250ms per
        # lobby tick, to reach an answer already known.
        return None

    raw = _load_bgr(spec.path)
    key = _scale_key(spec.id, frame, spec.reference)

    def sweep(factors: list[float]) -> tuple[TemplateMatch | None, float]:
        best: TemplateMatch | None = None
        best_factor = 1.0
        for factor in factors:
            tmpl = _resized(raw, factor)
            if tmpl is None:
                continue

            window, offset = _search_window(frame, spec, factor, tmpl.shape[:2])
            # Ask for every score, not just passing ones: the band is a search,
            # and the winner is only known after comparing candidates.
            hit = match_template(window, tmpl, threshold=-1.0, color=color)
            if hit is None:
                continue
            if offset != (0, 0):
                hit = TemplateMatch(
                    template_id=hit.template_id,
                    score=hit.score,
                    loc_xy=(hit.loc_xy[0] + offset[0], hit.loc_xy[1] + offset[1]),
                    size_wh=hit.size_wh,
                )
            if best is None or hit.score > best.score:
                best, best_factor = hit, factor
            if best.score >= SCALE_CONFIDENT_SCORE:
                break
        return best, best_factor

    learned = _learned_ui_scale.get(key)
    best, best_factor = sweep(
        _search_factors(spec.id, frame, spec.reference, full_frame=full_frame)
    )

    # A remembered factor is an optimisation, never a verdict: it can be learned
    # from a weak peak on a frame the element was not even on, and then trying only
    # that factor makes the element permanently unmatchable. Measured, a trade
    # request stuck at 0.760 against a 0.80 bar for 30s where sweeping the band
    # scored 0.810.
    if learned is not None and (best is None or best.score < threshold):
        _learned_ui_scale.pop(key, None)
        best, best_factor = sweep(
            _search_factors(spec.id, frame, spec.reference, full_frame=full_frame)
        )

    if best is None or best.score < threshold:
        return None

    # Only a crop teaches the UI factor; a full frame is scaled by the screen
    # ratio and would teach the wrong number.
    if not full_frame and best.score >= SCALE_LEARN_MIN_SCORE:
        _learned_ui_scale[key] = best_factor

    return TemplateMatch(
        template_id=spec.id,
        score=best.score,
        loc_xy=best.loc_xy,
        size_wh=best.size_wh,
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


def detect_accept_ready(frame: np.ndarray, *, root: Path | None = None) -> bool:
    """True only when the green ACCEPT button is genuinely on screen.

    This is the guard that must hold before the bot ever taps Accept, so it
    measures the button itself rather than voting between the two full-frame
    captures: those are 1600x900 and score ~0.2 against an 800x450 render, so that
    vote could never pass on a real frame and the bot never accepted.
    """
    from screen_trader.trade_window import ACCEPT_READY_GREEN_FRACTION, green_fraction

    specs = list_templates(resolve_template_root(root) if root is None else root)
    spec = specs.get("tw_accept_ready")
    if spec is None or not spec.path.is_file():
        return False

    # Locate the button by shape, then judge it by colour: grayscale finds it in
    # either state (grey and green differ by 0.026 there), colour is what separates
    # "offered" from "nothing to accept". This order works at any render
    # resolution; a fixed box does not, because the UI does not scale with the
    # frame.
    hit = match_named(frame, spec, threshold=0.70)
    if hit is None:
        return False
    x, y = hit.loc_xy
    w, h = hit.size_wh
    return green_fraction(frame[y : y + h, x : x + w]) >= ACCEPT_READY_GREEN_FRACTION
