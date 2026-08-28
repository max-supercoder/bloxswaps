"""Tell two items apart when nothing written on the card can.

391 items share a display name AND a rarity AND a chroma chip and differ only in
artwork - `Stickers_G_2025` is a Gun, `Summer_Stickers_K_2023` is a Knife, and
both print "Stickers" on a grey plate. Type is not on screen, so the picture is
the only thing left.

The game does not draw a catalogue render at slot size, and does not draw it the
same way in two places. Recovered by fitting live crops whose identity was known
from their quantity badges: an inventory grid card is 78x74 and peaks near scale
1.08, 6px high, while a trade offer slot is 78x78 and peaks near 1.04, 2px low.
The grid card also has the owned-quantity badge painted over its top-right.

Comparing a plain resize against the whole frame therefore measured mostly
misalignment and badge, not artwork: `Stickers_G_2024` LOST to `Stickers_G_2025`
by 0.007 on a card that is plainly the 2024 one. Fitting the geometry and
masking the badge takes that pair to +0.23. The two geometries are far enough
apart to matter on their own - an offer slot scored at the grid card's geometry
reads 0.34 where its own fit reads 0.93 - so the fit is searched per crop rather
than fixed, and no caller has to say which screen a crop came from.

Two things are painted OVER a slot and say nothing about which item is in it:
the owned-quantity badge, and the game's green "HAS ACCEPTED" banner, which
covers about a third of the slot the instant that side accepts. The banner is
the harder of the two to notice, because an offer is only ever judged once the
other side HAS accepted - that is what freezes it - so on the deposit path the
banner is always there. Read through it a live `Summer_Stickers_G_2023` scored
0.45 and was refused for poor fit; masked, it is named correctly at +0.45 over
the full field. Both regions come from the caller, which knows its own screen.

MEASURED, every live crop available (five, both geometries, ground truth from
quantity badges and from the artwork itself): all five correct against the full
20-item "Stickers" field, worst margin +0.14.

MEASURED, the 391 colliding items that have a render, over both geometries, with
perturbed crops (782 cards): 736 correct, ZERO wrong, 46 refused (16 the same
picture, 22 too close, 8 poor fit). Deleting the true item from the field first -
so every answer must be wrong - 88.8% are refused and 7.1% still decided. Those
survivors are all near-twins the twin gate does not quite catch, `Coal`/
`Coal_K_2018` at 0.951 and `VampireAxe_Bronze`/`VampireAxe_Gold` at 0.937.

That set is synthesised from the same renders it scores, so it shows the ranking
separates the catalogue; it cannot speak for in-game lighting, chroma backdrops
or motion, which only live trades test.

Four sibling pairs cannot be told apart at all, because the catalogue serves them
the SAME render: `<3`/`HeartBalloon`, `PumpkinPet`/`PumpkinPet18` and
`StickersX25`/`StickersT2025` are byte-identical, `Santa`/`Santa2017` all but.
They are refused by TWIN_NCC rather than by luck: a pair that alike has nothing
left to decide on, and a refused trade is recoverable. (`Clown`/`SlouseClown`
also share a render but differ in rarity, so they never meet in one field.)
"""

from __future__ import annotations

import logging
import time
import urllib.request

import cv2
import numpy as np

logger = logging.getLogger(__name__)

# The game draws a render differently depending on WHERE it is drawn, so the fit
# is discovered per crop rather than fixed. Measured on live pixels: an
# inventory grid card (78x74) peaks at scale 1.08 and 6px high, while a trade
# offer slot (78x78) peaks at scale 1.04 and 2px LOW. Scoring an offer slot at
# the grid card's geometry read 0.34 where its own fit reads 0.93, and that gap
# is wider than the gap between two different items.
#
# PROBE is coarse but spans both, and the surface is unimodal in each, so the
# best probe lands on the right hill and REFINE walks to its top.
PROBE = tuple(
    (scale, 0, dy) for scale in (1.00, 1.06, 1.12) for dy in (-7, -4, -1, 2)
)
REFINE_SCALE = (-0.04, -0.02, 0.0, 0.02, 0.04)
# Every integer offset within reach, NOT every other one. PROBE steps dy by 3
# and this used to step by 2, so from any probe point only offsets of the same
# parity could be reached and the true best fit was usually not one of them.
# Measured on the live crops, that cost 0.05 to 0.10 of fit apiece - and worse,
# MIN_FIT had been read off an offline search that did not have the gap, so the
# floor was effectively 0.08 higher than it looked.
REFINE_SHIFT = (-2, -1, 0, 1, 2)
# Both references are drawn the same way when asking only whether they are the
# same picture, so any one fit answers it; this is the middle of PROBE.
CANONICAL = (1.06, 0, -1)
# Every candidate is refined, not just the leaders. Refining only the top few
# and leaving the rest on their probe score makes the margin a lie in the unsafe
# direction: the probe is a LOWER bound, and refining was measured adding up to
# 0.575 to it, so an unrefined runner-up can be credited with a gap it does not
# have. Bounding that with a fixed allowance was worse still - large enough to
# be safe, it refused live cards that were right.

# Below this the two best candidates are too close to call and the caller must
# refuse. Calibrated on impostor draws - the truth deleted from the field, so
# every decision is wrong by construction - at both geometries, because a floor
# fitted to the CORRECT margins measures the cost of refusing and says nothing
# about what a wrong answer looks like.
MIN_MARGIN = 0.12

# How well the winner has to match at all, before any comparison to the field.
#
# The margin cannot carry this on its own, and calibrating it as though it could
# was the mistake here: margin says "better than the runner-up", so when the
# field does not contain the truth the runner-up is beaten easily and the margin
# goes UP. Measured, impostors reach a margin of 0.817, above the median honest
# margin - there is no floor on margin alone that separates them.
#
# Absolute fit does separate them, because a card forced onto an item it is not
# simply does not correlate: honest winners sit at 0.92 median (0.80 at p05, and
# the three live crops read 0.92/0.91/0.98), while impostors sit at 0.44 median.
# Together the two gates refuse ~93% of impostor draws for ~5% of honest cards.
MIN_FIT = 0.70

# Two references this alike are the same picture, and no amount of looking will
# separate the items behind them. Measured with room to spare: undecidable pairs
# score 0.996 and up, while the most alike pair that IS decidable
# (`Coal_K_2018`/`Coal`) scores 0.951.
TWIN_NCC = 0.98

FETCH_TIMEOUT_S = 8.0
# Corners of a card are backdrop, never artwork.
CORNER = 6
# The owned-quantity badge is painted over the top-right, and says how many, not
# which. The two screens draw it at different sizes - 30x18 in the grid
# (inventory_grid), 38x25 in an offer slot (trade_window) - so callers pass
# their own, and this is only the fallback for a caller that does not know.
#
# It has to be the union of both, because leaving an offer badge unmasked puts
# 424 pixels of somebody's digits inside the correlation, and that is 7% of the
# slot. The union is not free either: on a live grid card it swallowed enough
# artwork to drop a correct answer from +0.142 to +0.120 and refuse it. Hence
# the parameter - neither size is right for both.
BADGE = (38, 27)
# Card edges carry the plate border and the neighbouring slot's bleed.
BORDER = 2

# Resizing a 250x250 render dominates the cost, so fitted copies are kept: a
# 20-candidate card drops from 320ms to 39ms. Bounded because the agent runs for
# days and each entry is ~90KB; the working set of one trade is a handful of
# items, so the cap is never reached in a trade and only ever drops cold entries.
MAX_SCALED = 256

# Decisions are kept per (crop, field) because the tick loop re-reads the same
# slot four times a second and the answer cannot change while the pixels do not.
# Without this the 20-item "Stickers" field cost ~0.8s PER SLOT PER TICK.
MAX_DECISIONS = 512

# How long a reference that failed to fetch is left alone. Not forever - a
# permanent miss strands the item for the life of the process - but not zero
# either: a dead URL retried on every decision costs a blocking FETCH_TIMEOUT_S
# on the tick thread each time, and `Bunny` currently 404s.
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

    A failed fetch is held off for REFETCH_AFTER_S rather than kept forever: a
    permanent miss strands the item, and no memory at all means every decision
    pays another blocking timeout on a URL that is simply gone.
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
    except Exception as exc:  # noqa: BLE001 - any failure means "no reference"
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

    ``banner`` is the fraction of the slot's height covered by the game's
    "has accepted" strip, which is painted over the items and carries no
    information about which item is there.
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

    Composited onto the slot's OWN backdrop rather than a guessed grey, because
    the silhouette edge is most of the signal and a wrong backdrop moves it.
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

    One decision scores a crop against hundreds of drawn candidates - measured,
    8,226 correlations for a field of 20 - and the crop's mean, deviation and
    spread were being recomputed for every single one of them. Hoisting them out
    is 33% off the whole ranking, and it is the same arithmetic in the same
    order, so the scores come back bit-identical: verified over 136 candidate
    scorings, worst difference exactly zero.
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

    Every offset is relative to the probe's own, including dx. Treating dx as an
    absolute happened to work only because PROBE offers dx=0 and nothing else.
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
    boolean so a caller can say what happened instead of letting the trade
    expire and be reported as a timeout.
    """
    # The winner is remembered by POSITION, not as an object: the caller rebuilds
    # its candidate list every tick and compares the result with `is`, so what
    # comes back has to be the object it just passed in.
    # Keyed on the RENDER each candidate points at, not just its name: two
    # fields can name the same items while pointing at different pictures, and
    # answering the second from the first's memo would decide on pixels it never
    # looked at.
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
    # Refining every candidate at the WINNER's hill instead was measured
    # inflating the margin by up to 0.21 - larger than the gate it feeds - by
    # scoring the runners-up somewhere they do not fit.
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

    # Does it look like this item at all, before asking whether it looks MORE
    # like it than the others. A field that does not contain the truth still has
    # a best member, and this is what stops that being called a decision.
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
    import time

    try:
        out = os.environ.get("MM2_ARTWORK_FAILURES", "D:/mm2-agent/artwork_fail")
        os.makedirs(out, exist_ok=True)
        stamp = "%d_%03d" % (time.time(), int(time.time() * 1000) % 1000)
        cv2.imwrite(os.path.join(out, "crop_%s.png" % stamp), crop)
        line = "%s %s" % (stamp, [(_name(c), round(sc, 4)) for sc, c in scored])
        with open(os.path.join(out, "scores.txt"), "a", encoding="utf-8") as fh:
            print(line, file=fh)
    except Exception:  # noqa: BLE001 - diagnostics must never break a trade
        pass
