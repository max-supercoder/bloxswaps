"""Tell two items apart when nothing written on the card can.

391 items share a display name AND a rarity AND a chroma chip and differ only in
artwork, and type is never on screen, so the picture is the only thing left.

The game draws a render differently depending on where it is drawn - an inventory
grid card is 78x74 and peaks near scale 1.08, a trade offer slot is 78x78 and
peaks near 1.04 - so the fit is searched per crop and no caller has to say which
screen a crop came from. Two things painted OVER a slot say nothing about which
item is in it and are masked by the caller, which knows its own screen: the
owned-quantity badge and the green "HAS ACCEPTED" banner.

Four sibling pairs cannot be told apart at all, because the catalogue serves them
the SAME render: `<3`/`HeartBalloon`, `PumpkinPet`/`PumpkinPet18`,
`StickersX25`/`StickersT2025` and `Santa`/`Santa2017`. They are refused by
TWIN_NCC rather than by luck, and a refused trade is recoverable.
"""

from __future__ import annotations

import logging
import time
import urllib.request

import cv2
import numpy as np

logger = logging.getLogger(__name__)

# The fit is discovered per crop, not fixed: a grid card (78x74) peaks at scale
# 1.08 and 6px high, an offer slot (78x78) at 1.04 and 2px LOW, and an offer slot
# scored at the card's geometry reads 0.34 where its own fit reads 0.93.
# PROBE is coarse but spans both, and the surface is unimodal in each, so the
# best probe lands on the right hill and REFINE walks to its top.
PROBE = tuple(
    (scale, 0, dy) for scale in (1.00, 1.06, 1.12) for dy in (-7, -4, -1, 2)
)
REFINE_SCALE = (-0.04, -0.02, 0.0, 0.02, 0.04)
# Every integer offset within reach, NOT every other one: PROBE steps dy by 3, so
# a step of 2 here can only reach offsets of one parity. Worth 0.05 to 0.10 of fit
# apiece on the live crops.
REFINE_SHIFT = (-2, -1, 0, 1, 2)
# Both references are drawn the same way when asking only whether they are the
# same picture, so any one fit answers it; this is the middle of PROBE.
CANONICAL = (1.06, 0, -1)
# Every candidate is refined, not just the leaders: the probe is a LOWER bound and
# refining was measured adding up to 0.575 to it, so an unrefined runner-up can be
# credited with a gap it does not have.

# Below this the two best candidates are too close to call and the caller must
# refuse. Calibrated on impostor draws (the truth deleted from the field) at both
# geometries: a floor fitted to CORRECT margins says nothing about wrong answers.
MIN_MARGIN = 0.12

# How well the winner has to match at all, before any comparison to the field.
# Margin cannot carry this: with the truth absent from the field the runner-up is
# beaten easily and the margin goes UP (impostors reach 0.817). Absolute fit does
# separate them - honest winners sit at 0.92 median, impostors at 0.44 - and the
# two gates together refuse ~93% of impostor draws for ~5% of honest cards.
MIN_FIT = 0.70

# Two references this alike are the same picture, and nothing can separate the
# items behind them. Undecidable pairs score 0.996 and up; the most alike pair
# that IS decidable (`Coal_K_2018`/`Coal`) scores 0.951.
TWIN_NCC = 0.98

FETCH_TIMEOUT_S = 8.0
# Corners of a card are backdrop, never artwork.
CORNER = 6
# The owned-quantity badge is painted over the top-right and says how many, not
# which. The two screens draw it at different sizes (30x18 in the grid, 38x25 in
# an offer slot) so callers pass their own; this fallback is the union of both,
# which over-masks a grid card by enough to drop a correct answer from +0.142 to
# +0.120 and refuse it. Neither size is right for both, hence the parameter.
BADGE = (38, 27)
# Card edges carry the plate border and the neighbouring slot's bleed.
BORDER = 2

# Resizing a 250x250 render dominates the cost, so fitted copies are kept: a
# 20-candidate card drops from 320ms to 39ms. Bounded because entries are ~90KB
# and the agent runs for days; one trade's working set never reaches the cap.
MAX_SCALED = 256

# Decisions are kept per (crop, field): the tick loop re-reads the same slot four
# times a second and the answer cannot change while the pixels do not. Without
# this the 20-item "Stickers" field cost ~0.8s PER SLOT PER TICK.
MAX_DECISIONS = 512

# How long a reference that failed to fetch is left alone. Not forever (a
# permanent miss strands the item for the life of the process) but not zero
# either: a dead URL retried on every decision blocks the tick thread for
# FETCH_TIMEOUT_S each time.
REFETCH_AFTER_S = 300.0

_cache: dict[str, np.ndarray] = {}
_failed_at: dict[str, float] = {}
# The reference is held IN the value on purpose. The key uses id(), which numpy
# reuses once an array is freed, and a stale hit there would score a card
# against the wrong item's pixels.
_scaled: dict[tuple[int, int, int, float], tuple[np.ndarray, np.ndarray]] = {}
# key -> (index of the winning candidate or None, margin, reason)
_decisions: dict[tuple, tuple[int | None, float, str | None]] = {}


def reference(url: str) -> np.ndarray | None:
    """The catalogue render for one item, decoded once and kept.

    A failed fetch is held off for REFETCH_AFTER_S: remembering it forever strands
    the item, remembering it not at all pays another blocking timeout per decision.
    """
    hit = _cache.get(url)
    if hit is not None:
        return hit
    failed_at = _failed_at.get(url)
    if failed_at is not None and time.monotonic() - failed_at < REFETCH_AFTER_S:
        return None
    try:
        raw = urllib.request.urlopen(url, timeout=FETCH_TIMEOUT_S).read()
        img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_UNCHANGED)
    except Exception as exc:
        logger.info("reference_fetch_failed url=%s reason=%s", url[:60], exc)
        _failed_at[url] = time.monotonic()
        return None
    if img is None:
        _failed_at[url] = time.monotonic()
        return None
    _failed_at.pop(url, None)
    _cache[url] = img
    return img


def _with_alpha(img: np.ndarray) -> np.ndarray:
    """Any decoded image as BGRA. A render without alpha is fully opaque."""
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    if img.shape[2] == 3:
        return np.dstack([img, np.full(img.shape[:2], 255, img.dtype)])
    return img


def _backdrop(crop: np.ndarray) -> np.ndarray:
    return np.median(
        np.concatenate(
            [
                crop[:CORNER, :CORNER].reshape(-1, 3),
                crop[:CORNER, -CORNER:].reshape(-1, 3),
                crop[-CORNER:, :CORNER].reshape(-1, 3),
            ]
        ),
        axis=0,
    )


def _keep_mask(
    height: int,
    width: int,
    badge: tuple[int, int] = BADGE,
    banner: tuple[float, float] | None = None,
) -> np.ndarray:
    """Which pixels of a slot are artwork: not the badge, not a banner, not edges.

    ``banner`` is the top/bottom fraction of the slot's height covered by the
    game's "has accepted" strip, which says nothing about the item under it.
    """
    badge_w, badge_h = badge
    mask = np.ones((height, width), np.float32)
    mask[1 : 1 + badge_h, width - badge_w :] = 0.0
    if banner is not None:
        top, bottom = banner
        mask[round(height * top) : round(height * bottom), :] = 0.0
    mask[:BORDER, :] = 0.0
    mask[-BORDER:, :] = 0.0
    mask[:, :BORDER] = 0.0
    mask[:, -BORDER:] = 0.0
    return mask


def _fit(ref: np.ndarray, scale: float, height: int, width: int) -> np.ndarray:
    """``ref`` at the size the card draws it, kept because resizing dominates."""
    key = (id(ref), height, width, scale)
    hit = _scaled.get(key)
    if hit is not None:
        return hit[1]
    fitted = cv2.resize(
        _with_alpha(ref),
        (max(4, round(width * scale)), max(4, round(height * scale))),
        interpolation=cv2.INTER_AREA,
    ).astype(np.float32)
    if len(_scaled) >= MAX_SCALED:
        _scaled.clear()
    _scaled[key] = (ref, fitted)
    return fitted


def _draw(
    ref: np.ndarray,
    backdrop: np.ndarray,
    scale: float,
    dx: int,
    dy: int,
    height: int,
    width: int,
) -> np.ndarray | None:
    """A reference as the slot would draw it: placed, then over the backdrop.

    Composited onto the slot's OWN backdrop, not a guessed grey: the silhouette
    edge is most of the signal and a wrong backdrop moves it.
    """
    fitted = _fit(ref, scale, height, width)
    fit_h, fit_w = fitted.shape[:2]
    canvas = np.zeros((height, width, 4), np.float32)
    left, top = (width - fit_w) // 2 + dx, (height - fit_h) // 2 + dy
    src_x, src_y = max(0, -left), max(0, -top)
    dst_x, dst_y = max(0, left), max(0, top)
    span_w = min(fit_w - src_x, width - dst_x)
    span_h = min(fit_h - src_y, height - dst_y)
    if span_w <= 0 or span_h <= 0:
        return None
    canvas[dst_y : dst_y + span_h, dst_x : dst_x + span_w] = fitted[
        src_y : src_y + span_h, src_x : src_x + span_w
    ]
    alpha = canvas[:, :, 3:4] / 255.0
    return canvas[:, :, :3] * alpha + backdrop.astype(np.float32) * (1 - alpha)


def _prepare(crop: np.ndarray, mask: np.ndarray) -> tuple:
    """The half of the correlation that never changes: the crop's own statistics.

    One decision scores a crop against hundreds of drawn candidates, so hoisting
    the crop's mean, deviation and spread out of that loop is 33% off the whole
    ranking. Same arithmetic in the same order, so the scores are bit-identical.
    """
    x = crop.astype(np.float32)
    weight = mask[:, :, None]
    total = weight.sum() * 3
    x_mean = (x * weight).sum() / total
    x_dev = x - x_mean
    x_sd = np.sqrt((x_dev * x_dev * weight).sum() / total) + 1e-6
    return weight, total, x_dev, x_sd


def _correlate(prepared: tuple, b: np.ndarray) -> float:
    """Normalised cross-correlation of one drawn candidate against a prepared crop."""
    weight, total, x_dev, x_sd = prepared
    y = b.astype(np.float32)
    y_mean = (y * weight).sum() / total
    y_dev = y - y_mean
    y_sd = np.sqrt((y_dev * y_dev * weight).sum() / total) + 1e-6
    return float((x_dev * y_dev * weight).sum() / total / (x_sd * y_sd))


def _correlation(a: np.ndarray, b: np.ndarray, mask: np.ndarray) -> float:
    """Normalised cross-correlation over the artwork pixels only, in COLOUR."""
    return _correlate(_prepare(a, mask), b)


def _best_fit(
    crop: np.ndarray,
    ref: np.ndarray,
    backdrop: np.ndarray,
    mask: np.ndarray,
    transforms,
) -> tuple[float, tuple[float, int, int]]:
    """The best score this reference reaches, and the fit that reached it."""
    height, width = crop.shape[:2]
    prepared = _prepare(crop, mask)
    best, at = -1.0, PROBE[0]
    for transform in transforms:
        drawn = _draw(ref, backdrop, *transform, height, width)
        if drawn is None:
            continue
        score = _correlate(prepared, drawn)
        if score > best:
            best, at = score, transform
    return best, at


def _around(transform: tuple[float, int, int]) -> tuple:
    """The fits worth trying once the probe has found the right hill.

    Every offset is relative to the probe's own, including dx - treating dx as an
    absolute worked only because PROBE offers dx=0 and nothing else.
    """
    scale, probe_dx, probe_dy = transform
    return tuple(
        (scale + ds, probe_dx + dx, probe_dy + dy)
        for ds in REFINE_SCALE
        for dx in REFINE_SHIFT
        for dy in REFINE_SHIFT
    )


def similarity(
    crop: np.ndarray,
    ref: np.ndarray,
    badge: tuple[int, int] = BADGE,
    banner: tuple[float, float] | None = None,
) -> float:
    """How much this slot looks like that item, at whatever geometry it is drawn."""
    backdrop = _backdrop(crop)
    mask = _keep_mask(*crop.shape[:2], badge, banner)
    _, at = _best_fit(crop, ref, backdrop, mask, PROBE)
    return _best_fit(crop, ref, backdrop, mask, _around(at))[0]


def _twins(
    ref_a: np.ndarray,
    ref_b: np.ndarray,
    backdrop: np.ndarray,
    mask: np.ndarray,
    height: int,
    width: int,
) -> bool:
    """Whether two references are the same picture, so nothing can decide."""
    drawn_a = _draw(ref_a, backdrop, *CANONICAL, height, width)
    drawn_b = _draw(ref_b, backdrop, *CANONICAL, height, width)
    if drawn_a is None or drawn_b is None:
        return False
    return _correlation(drawn_a, drawn_b, mask) >= TWIN_NCC


def forced_choice(
    crop: np.ndarray,
    candidates: list,
    badge: tuple[int, int] = BADGE,
    banner: tuple[float, float] | None = None,
) -> tuple[object | None, float, str | None]:
    """Which candidate the artwork says this slot is, by how much, and why not.

    ``candidates`` are objects carrying an ``image`` URL. Returns
    (None, margin, reason) when the answer is not safe to give - a refused trade
    is recoverable, a wrong transfer is not. The reason is named rather than
    boolean so a caller can say what happened instead of reporting a timeout.
    """
    # The winner is remembered by POSITION, not as an object: the caller rebuilds
    # its candidate list every tick and compares the result with `is`, so what
    # comes back has to be the object it just passed in. Keyed on the RENDER each
    # candidate points at as well as its name - two fields can name the same items
    # while pointing at different pictures.
    key = (
        hash(crop.tobytes()),
        crop.shape,
        badge,
        banner,
        tuple((_name(c), getattr(c, "image", None)) for c in candidates),
    )
    remembered = _decisions.get(key)
    if remembered is not None:
        index, margin, reason = remembered
        return (None if index is None else candidates[index]), margin, reason

    def remember(winner, margin, reason):
        if len(_decisions) >= MAX_DECISIONS:
            _decisions.clear()
        _decisions[key] = (
            None if winner is None else candidates.index(winner),
            margin,
            reason,
        )
        return winner, margin, reason

    height, width = crop.shape[:2]
    backdrop = _backdrop(crop)
    mask = _keep_mask(height, width, badge, banner)

    refs: list[tuple[object, np.ndarray]] = []
    for candidate in candidates:
        url = getattr(candidate, "image", None)
        if not url:
            continue
        ref = reference(url)
        if ref is None:
            continue
        refs.append((candidate, ref))

    if len(refs) < len(candidates):
        # A missing reference means the field is not fully ranked, and the item
        # that would have won might be the one that is missing.
        logger.info("artwork_incomplete have=%d of=%d", len(refs), len(candidates))
        return None, 0.0, "reference_missing"
    if not refs:
        return None, 0.0, "reference_missing"

    # The probe ranks the field cheaply and finds each candidate its own hill.
    # Refining every candidate at the WINNER's hill instead inflated the margin by
    # up to 0.21 - larger than the gate it feeds - by scoring the runners-up
    # somewhere they do not fit.
    probed = sorted(
        (
            (*_best_fit(crop, ref, backdrop, mask, PROBE), candidate, ref)
            for candidate, ref in refs
        ),
        key=lambda row: row[0],
        reverse=True,
    )
    scored = sorted(
        (
            (_best_fit(crop, ref, backdrop, mask, _around(at))[0], candidate, ref)
            for _, at, candidate, ref in probed
        ),
        key=lambda row: row[0],
        reverse=True,
    )
    margin = scored[0][0] - scored[1][0] if len(scored) > 1 else 1.0

    # Does it look like this item at all, before asking whether it looks MORE like
    # it than the others. A field that does not contain the truth still has a best
    # member, and this is what stops that being called a decision.
    if scored[0][0] < MIN_FIT:
        logger.info(
            "artwork_poor_fit best=%s fit=%.3f floor=%.2f",
            _name(scored[0][1]),
            scored[0][0],
            MIN_FIT,
        )
        _keep_failure(crop, [(score, candidate) for score, candidate, _ in scored])
        return remember(None, margin, "poor_fit")
    if len(scored) == 1:
        return remember(scored[0][1], 1.0, None)
    if _twins(scored[0][2], scored[1][2], backdrop, mask, height, width):
        logger.info(
            "artwork_twin_render %s and %s are drawn from the same picture",
            _name(scored[0][1]),
            _name(scored[1][1]),
        )
        return remember(None, margin, "same_picture")
    if margin < MIN_MARGIN:
        logger.info(
            "artwork_too_close margin=%.3f scores=%s",
            margin,
            [(_name(candidate), round(score, 3)) for score, candidate, _ in scored],
        )
        _keep_failure(crop, [(score, candidate) for score, candidate, _ in scored])
        return remember(None, margin, "too_close")
    return remember(scored[0][1], margin, None)


def _name(candidate: object) -> str:
    return str(getattr(candidate, "in_game_name", "?"))


def _keep_failure(crop: np.ndarray, scored: list) -> None:
    """Save a refused card so the ranking can be improved on real pixels.

    A margin printed in a log cannot be re-measured; the crop can.
    """
    import os
    import tempfile
    import time

    try:
        out = os.environ.get(
            "MM2_ARTWORK_FAILURES",
            os.path.join(tempfile.gettempdir(), "screen_trader_artwork_fail"),
        )
        os.makedirs(out, exist_ok=True)
        stamp = "%d_%03d" % (time.time(), int(time.time() * 1000) % 1000)
        cv2.imwrite(os.path.join(out, "crop_%s.png" % stamp), crop)
        line = "%s %s" % (stamp, [(_name(c), round(sc, 4)) for sc, c in scored])
        with open(os.path.join(out, "scores.txt"), "a", encoding="utf-8") as fh:
            print(line, file=fh)
    except Exception:
        pass
