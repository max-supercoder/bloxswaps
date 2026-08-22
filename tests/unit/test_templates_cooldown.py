from pathlib import Path

import numpy as np
import pytest

from agent.clock import FakeClock
from agent.cooldown import AcceptCooldown
from agent.templates_registry import (
    ACCEPT_COOLDOWN_S,
    list_templates,
    resolve_template_root,
)
from agent.vision import match_named, match_template


def test_resolve_template_root_prefers_repo_or_mumu() -> None:
    root = resolve_template_root()
    assert root.is_dir()
    specs = list_templates(root)
    assert "trade_window_filled_cooldown" in specs
    assert "trade_window_filled_ready" in specs
    assert specs["lobby"].path.is_file()


def test_old_synthetic_icons_removed() -> None:
    repo = Path(__file__).resolve().parents[2] / "agent" / "templates"
    assert not (repo / "idle_lobby_mu_partial.png").exists()
    assert not (repo / "icons" / "fang.png").exists()
    assert not (repo / "icons" / "chroma_fang.png").exists()


def test_accept_cooldown_resets_on_offer_change() -> None:
    clock = FakeClock()
    cool = AcceptCooldown(clock=clock, duration_s=ACCEPT_COOLDOWN_S)
    assert cool.can_accept()
    cool.note_offer_change(side="your_offer")
    assert not cool.can_accept()
    assert cool.remaining() == pytest.approx(5.0)
    clock.sleep(3.0)
    assert cool.remaining() == pytest.approx(2.0)
    # Partner remove/add resets the full 5s
    cool.note_offer_change(side="their_offer")
    assert cool.remaining() == pytest.approx(5.0)
    clock.sleep(5.0)
    assert cool.can_accept()
    assert cool.remaining() == 0.0


def test_accept_cooldown_wait_until_ready() -> None:
    clock = FakeClock()
    cool = AcceptCooldown(clock=clock)
    cool.note_offer_change(side="either")
    slept = cool.wait_until_ready()
    assert slept == pytest.approx(5.0)
    assert cool.can_accept()
    assert clock.sleeps == [5.0]


def test_crop_template_matches_its_full_frame() -> None:
    root = resolve_template_root()
    specs = list_templates(root)
    frame_spec = specs["trade_request"]
    crop_spec = specs["trade_request_accept"]
    if not frame_spec.path.is_file() or not crop_spec.path.is_file():
        pytest.skip("templates missing")
    import cv2

    frame = cv2.imread(str(frame_spec.path), cv2.IMREAD_COLOR)
    crop = cv2.imread(str(crop_spec.path), cv2.IMREAD_COLOR)
    assert frame is not None and crop is not None
    hit = match_template(frame, crop, threshold=0.8)
    assert hit is not None
    assert hit.score >= 0.8


def test_filled_cooldown_and_ready_are_distinguishable_by_hash() -> None:
    from agent.verify import hash_distances

    specs = list_templates()
    a = specs["trade_window_filled_cooldown"].path
    b = specs["trade_window_filled_ready"].path
    if not a.is_file() or not b.is_file():
        pytest.skip("templates missing")
    d = hash_distances(a, b)
    # Same scene family but cooldown chrome differs — must not be identical.
    assert d.phash > 0 or d.dhash > 0 or d.colorhash > 0


def test_match_named_self_full_frame() -> None:
    specs = list_templates()
    lobby = specs["lobby"]
    if not lobby.path.is_file():
        pytest.skip("templates missing")
    import cv2

    frame = cv2.imread(str(lobby.path), cv2.IMREAD_COLOR)
    assert frame is not None
    hit = match_named(frame, lobby, threshold=0.99)
    assert hit is not None
    assert hit.template_id == "lobby"
    assert hit.score >= 0.99
    assert isinstance(hit.center, tuple)
