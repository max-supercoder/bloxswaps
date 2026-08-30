"""Finding a template when the UI is not drawn at the resolution's ratio.

Roblox scales its UI on its own steps, not proportionally to the render
resolution. Live at 800x450 the Reconnect button is drawn at 0.39x its 1600x900
size where proportional scaling predicts 0.50x, and a template resized by the
proportional guess scored 0.319 and matched 330px away from the button. So the
factor is searched rather than assumed, and these cover that search.
"""

from __future__ import annotations

import cv2
import numpy as np
import pytest

import screen_trader.vision as vision
from screen_trader.templates_registry import TemplateSpec
from screen_trader.vision import REFERENCE_HEIGHT, REFERENCE_WIDTH, match_named


@pytest.fixture(autouse=True)
def _forget_learned_scale():
    """Exercise discovery, not the seeded factor (see test_seed_is_applied)."""
    saved = dict(vision._learned_ui_scale)
    vision._learned_ui_scale.clear()
    yield
    vision._learned_ui_scale.clear()
    vision._learned_ui_scale.update(saved)


def _noise(width: int, height: int, seed: int = 0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    return rng.integers(0, 255, size=(height, width, 3), dtype=np.uint8)


def _badge(width: int = 260, height: int = 54) -> np.ndarray:
    """A template with enough structure to correlate, like a labelled button."""
    img = np.full((height, width, 3), 40, dtype=np.uint8)
    cv2.rectangle(img, (2, 2), (width - 3, height - 3), (230, 230, 230), 2)
    cv2.putText(img, "Reconnect", (18, height - 16), cv2.FONT_HERSHEY_SIMPLEX, 1.0,
                (245, 245, 245), 2)
    return img


def _spec(tmp_path, image: np.ndarray, name: str = "reconnect_button") -> TemplateSpec:
    path = tmp_path / f"{name}.png"
    assert cv2.imwrite(str(path), image)
    return TemplateSpec(id=name, path=path, kind="button")


def _frame_containing(
    template: np.ndarray, factor: float, at: tuple[int, int], size=(800, 450)
) -> np.ndarray:
    """A frame with ``template`` drawn into it at ``factor`` of its own size."""
    frame = _noise(*size)
    small = cv2.resize(
        template,
        (round(template.shape[1] * factor), round(template.shape[0] * factor)),
        interpolation=cv2.INTER_AREA,
    )
    x, y = at
    frame[y : y + small.shape[0], x : x + small.shape[1]] = small
    return frame


def test_finds_a_template_the_ui_did_not_scale_proportionally(tmp_path) -> None:
    """0.39x, where the frame's own ratio would say 0.50x."""
    badge = _badge()
    spec = _spec(tmp_path, badge)
    frame = _frame_containing(badge, 0.39, at=(404, 266))

    hit = match_named(frame, spec, threshold=0.75)

    assert hit is not None
    assert hit.loc_xy == (404, 266)


def test_the_proportional_guess_alone_would_have_missed_it(tmp_path) -> None:
    """The regression this exists for: one factor, wrong factor, no detection."""
    badge = _badge()
    frame = _frame_containing(badge, 0.39, at=(404, 266))
    proportional = cv2.resize(
        badge,
        (round(badge.shape[1] * 0.5), round(badge.shape[0] * 0.5)),
        interpolation=cv2.INTER_AREA,
    )
    result = cv2.matchTemplate(frame, proportional, cv2.TM_CCOEFF_NORMED)
    assert float(cv2.minMaxLoc(result)[1]) < 0.75


def test_a_native_resolution_frame_is_still_searched(tmp_path) -> None:
    """Same resolution does not mean same UI scale, so 1.0 is found, not assumed.

    Measured: the join prompt heading is 170px in the corpus and 228px on an
    emulator rendering the same 800x450, because the devices differ in density.
    Short-circuiting to 1.0 there made the template unmatchable at any threshold.
    """
    badge = _badge()
    spec = _spec(tmp_path, badge)
    frame = _noise(REFERENCE_WIDTH, REFERENCE_HEIGHT)
    frame[100 : 100 + badge.shape[0], 200 : 200 + badge.shape[1]] = badge

    hit = match_named(frame, spec, threshold=0.75)

    assert hit is not None
    assert hit.size_wh == (badge.shape[1], badge.shape[0])
    assert vision._learned_ui_scale == {
        (spec.id, REFERENCE_WIDTH, REFERENCE_HEIGHT, REFERENCE_WIDTH, REFERENCE_HEIGHT): 1.0
    }


def test_the_measured_factor_is_remembered_per_template(tmp_path) -> None:
    """One number per resolution is not enough: elements of one screen differ.

    Roblox sizes a button's box with the layout and the glyphs inside it with
    the device density, so the join prompt's heading needs 1.34 where its own
    Play button needs 1.00. Shared, whichever matched first locked the other.
    """
    badge = _badge()
    spec = _spec(tmp_path, badge)
    frame = _frame_containing(badge, 0.39, at=(404, 266))

    match_named(frame, spec, threshold=0.75)

    learned = vision._learned_ui_scale[
        (spec.id, 800, 450, REFERENCE_WIDTH, REFERENCE_HEIGHT)
    ]
    assert learned == pytest.approx(0.39, abs=0.02)


def test_a_remembered_factor_short_circuits_the_search(tmp_path, monkeypatch) -> None:
    badge = _badge()
    spec = _spec(tmp_path, badge)
    frame = _frame_containing(badge, 0.39, at=(404, 266))
    match_named(frame, spec, threshold=0.75)

    calls = 0
    real = vision.match_template

    def counted(*args, **kwargs):
        nonlocal calls
        calls += 1
        return real(*args, **kwargs)

    monkeypatch.setattr(vision, "match_template", counted)
    hit = match_named(frame, spec, threshold=0.75)

    assert hit is not None
    assert calls == 1


def test_a_weak_best_is_not_learned_from(tmp_path) -> None:
    """A factor is only worth remembering when the hit was clearly the element."""
    spec = _spec(tmp_path, _badge())
    hit = match_named(_noise(800, 450, seed=7), spec, threshold=-1.0)

    assert hit is not None and hit.score < vision.SCALE_LEARN_MIN_SCORE
    assert vision._learned_ui_scale == {}


def test_absent_template_still_returns_nothing(tmp_path) -> None:
    """Searching more scales must not turn noise into a detection."""
    spec = _spec(tmp_path, _badge())
    assert match_named(_noise(800, 450, seed=3), spec, threshold=0.75) is None


def test_a_template_scaled_below_the_floor_is_skipped(tmp_path) -> None:
    """Too few pixels to carry a signature — refuse rather than match noise."""
    spec = _spec(tmp_path, _badge(width=12, height=10))
    assert match_named(_noise(800, 450, seed=5), spec, threshold=0.75) is None


def test_a_measured_resolution_is_tried_first_but_is_only_a_guess(tmp_path) -> None:
    """The seed leads so the common case is cheap, and the band still follows.

    Returning the seed alone made it unfalsifiable: a template it did not suit
    could never be found, however far off it was.
    """
    assert vision.KNOWN_UI_SCALE[(800, 450, REFERENCE_WIDTH, REFERENCE_HEIGHT)] == 0.49
    factors = vision._search_factors(
        "some_template", _noise(800, 450), (REFERENCE_WIDTH, REFERENCE_HEIGHT)
    )
    assert factors[0] == 0.49
    assert len(factors) > 1


def test_a_learned_factor_is_the_only_one_tried(tmp_path) -> None:
    """Once THIS template's factor is known there is nothing left to search."""
    spec = _spec(tmp_path, _badge())
    key = (spec.id, 800, 450, REFERENCE_WIDTH, REFERENCE_HEIGHT)
    vision._learned_ui_scale[key] = 0.39
    factors = vision._search_factors(
        spec.id, _noise(800, 450), (REFERENCE_WIDTH, REFERENCE_HEIGHT)
    )
    assert factors == [0.39]
