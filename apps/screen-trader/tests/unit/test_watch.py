"""Watching regions separately, so only what moved gets read properly."""

from __future__ import annotations

import numpy as np

from screen_trader.trade_window import Box
from screen_trader.watch import TradeWatcher, fingerprint, trade_regions


def _frame(fill: int = 40) -> np.ndarray:
    return np.full((450, 800, 3), fill, dtype=np.uint8)


def _paint(frame: np.ndarray, box: Box, value: int) -> np.ndarray:
    out = frame.copy()
    out[box.y : box.y + box.h, box.x : box.x + box.w] = value
    return out


def test_every_slot_and_the_button_are_watched_apart() -> None:
    regions = trade_regions()
    for side in ("bot", "partner"):
        for index in range(4):
            assert f"{side}_{index}" in regions
    assert "button" in regions
    assert "partner_header" in regions


def test_first_poll_reports_everything_because_nothing_is_known_yet() -> None:
    watcher = TradeWatcher()
    assert watcher.poll(_frame()) == set(trade_regions())


def test_an_unchanged_screen_reports_nothing() -> None:
    watcher = TradeWatcher()
    frame = _frame()
    watcher.poll(frame)
    assert watcher.poll(frame) == set()


def test_only_the_region_that_moved_is_reported() -> None:
    watcher = TradeWatcher()
    frame = _frame()
    watcher.poll(frame)

    regions = trade_regions()
    changed = watcher.poll(_paint(frame, regions["bot_2"], 220))

    assert changed == {"bot_2"}


def test_a_changed_slot_maps_back_to_its_index() -> None:
    watcher = TradeWatcher()
    frame = _frame()
    watcher.poll(frame)
    regions = trade_regions()
    moved = _paint(_paint(frame, regions["bot_0"], 200), regions["partner_3"], 210)

    changed = watcher.poll(moved)

    assert watcher.slots_changed(changed, "bot") == [0]
    assert watcher.slots_changed(changed, "partner") == [3]


def test_the_partner_header_is_not_mistaken_for_a_slot() -> None:
    """It shares the "partner_" prefix but has no index."""
    watcher = TradeWatcher()
    assert watcher.slots_changed({"partner_header", "partner_1"}, "partner") == [1]


def test_force_makes_the_next_poll_report_a_region_again() -> None:
    """The accept path must re-read the offers rather than trust the cache."""
    watcher = TradeWatcher()
    frame = _frame()
    watcher.poll(frame)
    assert watcher.poll(frame) == set()

    watcher.force("bot_0", "bot_1")

    assert watcher.poll(frame) == {"bot_0", "bot_1"}


def test_force_with_no_names_invalidates_everything() -> None:
    watcher = TradeWatcher()
    frame = _frame()
    watcher.poll(frame)
    watcher.force()
    assert watcher.poll(frame) == set(trade_regions())


def test_small_noise_does_not_register_as_change() -> None:
    """Quantisation, so dither on a visually identical screen stays quiet."""
    frame = _frame(100)
    noisy = np.clip(frame.astype(int) + 1, 0, 255).astype(np.uint8)
    box = trade_regions()["button"]
    assert fingerprint(frame, box) == fingerprint(noisy, box)


def test_a_real_change_still_registers() -> None:
    frame = _frame(100)
    box = trade_regions()["button"]
    assert fingerprint(frame, box) != fingerprint(_paint(frame, box, 200), box)


def test_a_region_off_the_frame_is_empty_not_an_error() -> None:
    watcher = TradeWatcher(regions={"offscreen": Box(2000, 2000, 10, 10)})
    assert watcher.poll(_frame()) == {"offscreen"}
    assert watcher.poll(_frame()) == set()
