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

# Roblox does not scale its UI proportionally to the render resolution. Measured
# live: an 800x450 render draws the Reconnect button at 0.40x its 1600x900 size,
# where proportional scaling predicts 0.50x. A template resized by the
# proportional guess scored 0.319 and landed 330px from the button; at 0.40x it
# scored 0.839 on the button itself. So the factor is searched, not assumed —
# the band is relative to the proportional guess.
# The upper bound covers the largest deviation measured: 1.34x proportional,
# for the join prompt on an 800x450 emulator against an 800x450 corpus.
UI_SCALE_SEARCH_BAND = (0.70, 1.40)
UI_SCALE_SEARCH_STEP = 0.02

# Resampling a template across resolutions costs fidelity, so a scaled match
# peaks lower than the ~0.99 of a native-resolution one. Learn the factor from a
# hit that is clearly the real element, and stop searching once one is that good.
SCALE_LEARN_MIN_SCORE = 0.75
SCALE_CONFIDENT_SCORE = 0.95


# Below this a resized template is too small to carry a usable signature.
MIN_TEMPLATE_EDGE = 8

# How far from its recorded origin a template is searched. Wide enough to absorb
# a scaled position being a few px out, narrow enough that the search is a small
# fraction of the frame.
ORIGIN_SEARCH_MARGIN = 44

# Factors already measured live, keyed (frame_w, frame_h, reference_w, reference_h).
# Without a seed the band is only escaped once something matches, and on a frame
# where nothing does — the launch prompt, an unrecognised screen — every tick pays
# the full sweep forever. 800x450 from 1600x900 is 0.39: the Reconnect button
# measures 262x54 in the corpus and ~103x21 live, and 0.39 placed its centre
# within 1px of where it actually was.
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


# Decoded templates, keyed by path and mtime. A template is read on every single
# match_named call and there are 14 of those per lobby tick, so this is 14 file
# reads and 14 PNG decodes a tick for bytes that only change when someone edits
# the corpus. Keyed on mtime rather than path alone so an edited asset is still
# picked up without a restart.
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

    Keyed per template, not per resolution. Roblox scales a button's box with
    the layout and the text inside it with the device density, so two elements
    of one screen need different factors — measured on the join prompt, whose
    heading needs 1.34 where its Play button needs 1.00. Sharing one number
    let whichever element matched first lock every other one to its factor.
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

    # Matching the capture resolution does NOT imply matching its UI scale.
    # Measured: the join prompt heading is 170px in the corpus and 228px on an
    # emulator rendering the same 800x450, because the two devices differ in
    # density. Assuming 1.0 there made the template unmatchable at any threshold.
    proportional = frame_w / ref_w

    # A whole-screen capture scales with the SCREEN; a crop of a UI element
    # scales with the UI, and Roblox scales those differently (0.50 vs 0.39 at
    # 800x450). Feeding a full frame the UI factor shrinks it below the render
    # it should cover: an 800x450 downscale of a full-frame template resized by
    # 0.39 scores 0.213 against itself. Note this only makes a full-frame
    # template the right SIZE — its interior UI is still drawn at a different
    # scale, which is why full-frame templates are being replaced by crops.
    if full_frame:
        return [proportional]

    # Once this template's factor is measured there is nothing left to search.
    # This is not just a saving: a detector that does NOT match sweeps every
    # candidate before giving up, and the lobby frame runs three such detectors
    # per tick — 1.3s, against a 15-20ms capture.
    learned = _learned_ui_scale.get(_scale_key(template_id, frame, reference))
    if learned is not None:
        return [learned]

    factors: list[float] = []
    # A resolution that has been measured before is the best first guess, but
    # only a guess: the band still follows it, so a template this factor does
    # not suit is found rather than missed.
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
        # A whole-screen capture can only match the resolution it was taken at.
        # Its interior UI is drawn at a different scale on any other render, so
        # resizing the frame's worth of pixels cannot bring it into agreement —
        # measured ~0.2 for every one of them at 800x450. Skipping is not an
        # optimisation of a working path, it is declining to do arithmetic whose
        # answer is already known: these were 50-77ms EACH, ~250ms per lobby
        # tick, and the lobby is where the bot spends most of its life.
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

    # A remembered factor is an optimisation, never a verdict. It can be learned
    # from a weak peak on a frame the element was not even on, and once it is,
    # trying only that factor makes the element permanently unmatchable.
    # MEASURED: a trade request scored 0.760 against a 0.80 bar on every frame
    # for 30s, where sweeping the band scored 0.810 and accepted it.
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
    """True if Accept is genuinely offered, False if not, None if undecidable.

    This is the guard that must hold before the bot ever taps Accept, so it
    measures the button itself: the green ACCEPT is on screen, or it is not.

    It used to vote between the two full-frame captures. Those are 1600x900 and
    score ~0.2 against an 800x450 render, so the vote returned None on every
    real frame — and the caller requires ``is True`` before tapping, which meant
    the bot could reach filled_ready and still never accept. A vote no frame can
    win is not a safety check.
    """
    from screen_trader.trade_window import ACCEPT_READY_GREEN_FRACTION, green_fraction

    specs = list_templates(resolve_template_root(root) if root is None else root)
    spec = specs.get("tw_accept_ready")
    if spec is None or not spec.path.is_file():
        return False

    # Locate the button by shape, then judge it by colour. Grayscale finds the
    # button whichever state it is in (the grey and green ones differ by 0.026
    # there); colour is what separates "offered" from "nothing to accept". Doing
    # it in this order keeps the check working at any render resolution, which a
    # fixed box does not — the UI does not scale with the frame.
    hit = match_named(frame, spec, threshold=0.70)
    if hit is None:
        return False
    x, y = hit.loc_xy
    w, h = hit.size_wh
    return green_fraction(frame[y : y + h, x : x + w]) >= ACCEPT_READY_GREEN_FRACTION
