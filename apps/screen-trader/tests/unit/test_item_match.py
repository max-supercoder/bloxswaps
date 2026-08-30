"""OCR label -> known item name. Cases taken from live MM2 captures."""

from __future__ import annotations

import pytest

from screen_trader.item_match import ItemMatchError, match_item_name, normalize, score

# The six labels actually read off the live trade window on host 204.
LIVE = ["Default Knife", "Default Gun", "Harvester", "Icepiercer", "Bat", "Luger"]


def test_normalize_folds_confusable_glyphs() -> None:
    assert normalize("lcepiercer") == normalize("Icepiercer")


def test_normalize_drops_spacing_ocr_loses() -> None:
    assert normalize("DefaultKnife") == normalize("Default Knife")


@pytest.mark.parametrize(
    ("ocr", "expected"),
    [
        ("lcepiercer", "Icepiercer"),  # measured: capital I read as lowercase l
        ("DefaultKnife", "Default Knife"),  # measured: space dropped
        ("DefaultGun", "Default Gun"),
        ("Harvester", "Harvester"),
        ("Bat", "Bat"),
        ("Luger", "Luger"),
    ],
)
def test_matches_live_ocr_output(ocr: str, expected: str) -> None:
    assert match_item_name(ocr, LIVE) == expected


def test_matches_degraded_low_resolution_read() -> None:
    # measured at 480x270, below the OCR floor
    assert match_item_name("Drfault Rmife", LIVE) == "Default Knife"


def test_rejects_unknown_item() -> None:
    with pytest.raises(ItemMatchError, match="no candidate matches"):
        match_item_name("Chroma Darkbringer", ["Bat", "Luger"])


def test_rejects_ambiguous_pair() -> None:
    with pytest.raises(ItemMatchError, match="ambiguous"):
        match_item_name("Gingerscythe", ["Gingerscythe1", "Gingerscythe2"])


def test_empty_candidates_raises() -> None:
    with pytest.raises(ItemMatchError, match="no candidate"):
        match_item_name("Bat", [])


def test_exact_match_scores_one() -> None:
    assert score("Harvester", "Harvester") == 1.0


def test_join_fragments_rebuilds_a_split_label() -> None:
    """Measured live at 800x450: "Bat" comes back as 'B' + 'at'."""
    from screen_trader.item_match import join_fragments

    assert join_fragments(["B", "at"]) == "Bat"
    assert match_item_name(join_fragments(["B", "at"]), LIVE) == "Bat"


def test_split_fragment_alone_would_not_resolve() -> None:
    with pytest.raises(ItemMatchError):
        match_item_name("B", LIVE)


def test_join_fragments_trims_whitespace() -> None:
    from screen_trader.item_match import join_fragments

    assert join_fragments([" Ice", "piercer "]) == "Icepiercer"
