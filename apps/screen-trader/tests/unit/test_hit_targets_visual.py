"""Fixed-XY hit targets: assert taps land on buttons; dump annotated PNGs."""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
import pytest

from screen_trader.hit_targets import HIT_TARGETS, HitTarget, point
from screen_trader.templates_registry import list_templates, resolve_template_root
from screen_trader.vision import match_named

RESULTS_ROOT = Path(__file__).resolve().parents[1] / "fixtures" / "phase0" / "click-results"
RADIUS_PX = 24
MATCH_THRESHOLD = 0.75


def _load_bgr(path: Path) -> np.ndarray:
    img = cv2.imread(str(path), cv2.IMREAD_COLOR)
    assert img is not None, f"missing image: {path}"
    return img


def _point_in_bbox(x: int, y: int, loc_xy: tuple[int, int], size_wh: tuple[int, int]) -> bool:
    lx, ly = loc_xy
    w, h = size_wh
    return lx <= x <= lx + w and ly <= y <= ly + h


def _point_near_center(x: int, y: int, cx: int, cy: int, radius: int = RADIUS_PX) -> bool:
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius**2


def _annotate(frame: np.ndarray, target: HitTarget) -> np.ndarray:
    out = frame.copy()
    cv2.circle(out, (target.x, target.y), 18, (0, 0, 255), 3)
    cv2.circle(out, (target.x, target.y), 4, (0, 255, 255), -1)
    label = target.action_id
    cv2.putText(
        out,
        label,
        (target.x + 22, target.y - 10),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        (0, 0, 255),
        2,
        cv2.LINE_AA,
    )
    return out


def _write_pair(target: HitTarget, before: np.ndarray, after_path: Path | None) -> Path:
    group_dir = RESULTS_ROOT / target.case_group
    group_dir.mkdir(parents=True, exist_ok=True)
    annotated = _annotate(before, target)
    before_out = group_dir / f"{target.action_id}__before_annotated.png"
    assert cv2.imwrite(str(before_out), annotated)
    if after_path is not None and after_path.is_file():
        after_img = _load_bgr(after_path)
        after_out = group_dir / f"{target.action_id}__after.png"
        assert cv2.imwrite(str(after_out), after_img)
    return before_out


@pytest.fixture(scope="module")
def specs():
    return list_templates(resolve_template_root())


def test_hit_targets_table_covers_required_groups() -> None:
    groups = {t.case_group for t in HIT_TARGETS}
    assert groups >= {
        "device_select",
        "lobby_setting",
        "trade_request",
        "trade_window",
        "reconnect",
    }
    assert "close_server" not in {t.action_id for t in HIT_TARGETS}


@pytest.mark.parametrize("target", HIT_TARGETS, ids=lambda t: t.action_id)
def test_hit_target_on_before_frame(target: HitTarget, specs) -> None:
    before_spec = specs[target.before_template_id]
    assert before_spec.path.is_file(), before_spec.path
    frame = _load_bgr(before_spec.path)

    crop = specs[target.button_crop_id]
    assert crop.path.is_file(), crop.path
    hit = match_named(
        frame,
        crop,
        threshold=MATCH_THRESHOLD,
        color=target.color_match,
    )
    assert hit is not None, f"{target.action_id}: crop {target.button_crop_id} not found"
    # The table stores reference coordinates; the before-frame is whatever
    # resolution that scene was captured at, so compare in the frame's space.
    height, width = frame.shape[:2]
    x, y = point(target.action_id, screen=(width, height))
    in_box = _point_in_bbox(x, y, hit.loc_xy, hit.size_wh)
    near = _point_near_center(x, y, *hit.center)
    assert in_box or near, (
        f"{target.action_id}: ({x},{y}) outside crop "
        f"bbox={hit.loc_xy}+{hit.size_wh} center={hit.center}"
    )

    after_path: Path | None = None
    if target.after_template_id:
        after_spec = specs.get(target.after_template_id)
        if after_spec is None or not after_spec.path.is_file():
            if not target.after_optional:
                pytest.fail(f"required after template missing: {target.after_template_id}")
        else:
            after_path = after_spec.path

    out = _write_pair(target, frame, after_path)
    assert out.is_file()


def test_click_results_readme_and_artifacts(specs) -> None:
    """Idempotent: re-render all targets then assert README + overlays exist."""
    RESULTS_ROOT.mkdir(parents=True, exist_ok=True)
    for target in HIT_TARGETS:
        before = _load_bgr(specs[target.before_template_id].path)
        after_path = None
        if target.after_template_id and target.after_template_id in specs:
            p = specs[target.after_template_id].path
            if p.is_file():
                after_path = p
        _write_pair(target, before, after_path)
    readme = RESULTS_ROOT / "README.md"
    readme.write_text(
        "# Click results (generated)\n\n"
        "Annotated tap overlays from `tests/unit/test_hit_targets_visual.py` "
        "using `screen_trader/hit_targets.py`. Overwritten on each test run. "
        "Do not hand-edit coordinates here — edit `hit_targets.py` and re-run.\n",
        encoding="utf-8",
    )
    assert any(RESULTS_ROOT.rglob("*__before_annotated.png"))

def test_point_defaults_to_reference_frame() -> None:
    from screen_trader.hit_targets import get_target, point

    t = get_target("tap_tablet")
    assert point("tap_tablet") == (t.x, t.y)


def test_point_scales_to_a_smaller_render() -> None:
    """Verified live on host 204 at 800x450: (410,450) -> (205,225)."""
    from screen_trader.hit_targets import point

    assert point("tap_tablet", screen=(800, 450)) == (205, 225)
    # 581 * 450/900 = 290.5, and round() is banker's rounding
    assert point("tap_reconnect", screen=(800, 450)) == (470, 290)


def test_point_rejects_a_degenerate_screen() -> None:
    from screen_trader.hit_targets import point

    with pytest.raises(ValueError, match="must be positive"):
        point("tap_tablet", screen=(0, 450))


def test_point_unknown_target_raises() -> None:
    from screen_trader.hit_targets import point

    with pytest.raises(KeyError, match="unknown hit target"):
        point("no_such_target")
