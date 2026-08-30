"""Deciding which item a card is, when many items answer to the same name.

Measured against the real catalogue: of 1080 items, 575 share a display name
with another, 489 still collide once rarity is added, and 391 still collide once
chroma is added too. The screen shows name, rarity and chroma — and nothing
else — so for those 391 the card genuinely does not say which item it is.
"""

from __future__ import annotations

import pytest

from screen_trader.trade_plan import PlanItem, best_match, matches


def _card(label, item, *, chroma=False, rarity=None):
    return matches(label, item, card_is_chroma=chroma, card_rarity=rarity)


def test_rarity_separates_items_that_share_a_name() -> None:
    """Live case: one inventory held Pumpkin at LEGENDARY, RARE and UNCOMMON."""
    rare = PlanItem("Pumpkin", 1, "RARE")
    legendary = PlanItem("Pumpkin", 1, "LEGENDARY")

    assert _card("Pumpkin", rare, rarity="RARE")
    assert not _card("Pumpkin", rare, rarity="LEGENDARY")
    assert best_match(
        "Pumpkin", [rare, legendary], card_is_chroma=False, card_rarity="RARE"
    ) is rare


def test_chroma_separates_a_variant_that_shares_name_and_rarity() -> None:
    """A chroma item carries the base item's name AND rarity."""
    plain = PlanItem("Sweet", 1, "GODLY")
    chroma = PlanItem("Sweet", 1, "GODLY", chroma=True)

    assert _card("Sweet", plain, chroma=False, rarity="GODLY")
    assert not _card("Sweet", plain, chroma=True, rarity="GODLY")
    assert _card("Sweet", chroma, chroma=True, rarity="GODLY")


def test_a_longer_name_is_a_different_item() -> None:
    """Rainbow Gun scores 0.82 against Rainbow, over any usable threshold.

    Seen live: a tap meant for Rainbow landed on Rainbow Gun after a reflow.
    """
    assert not _card("Rainbow Gun", PlanItem("Rainbow", 1))
    assert not _card("Rainbow", PlanItem("Rainbow Gun", 1))
    assert _card("Rainbow", PlanItem("Rainbow", 1))


def test_ocr_noise_still_resolves() -> None:
    """The guards must not throw away a legitimate, badly-read label."""
    assert _card("Haarvesester", PlanItem("Harvester", 1))
    assert _card("lcepiercer", PlanItem("Icepiercer", 1))


def test_the_written_gates_alone_never_settle_a_shared_name() -> None:
    """"Stickers/COMMON" is twenty different items, and the text gates pass for
    every one of them.

    They are a shortlist, not an answer. What separates the twenty is the
    picture, in search_candidates - so these gates SAYING YES here is correct,
    and the refusal has to come from the artwork rather than from a flag on the
    plan line. A flag was tried and was permanently True in production, which
    made it read like a guard while guarding nothing.
    """
    item = PlanItem("Stickers", 1, "COMMON")

    assert _card("Stickers", item, rarity="COMMON")
    assert (
        best_match("Stickers", [item], card_is_chroma=False, card_rarity="COMMON")
        is item
    )


def test_two_plan_lines_that_look_identical_resolve_to_nothing() -> None:
    """Refusing to choose is the only honest answer."""
    a = PlanItem("Stickers", 1, "COMMON")
    b = PlanItem("Stickers", 1, "COMMON")

    assert best_match(
        "Stickers", [a, b], card_is_chroma=False, card_rarity="COMMON"
    ) is None


@pytest.mark.parametrize("rarity", [None, "UNKNOWN_BAND"])
def test_an_unreadable_plate_refuses_a_rarity_gated_item(rarity) -> None:
    """VINTAGE, HALLOWEEN and CHRISTMAS plates are not measured yet.

    rarity_from_plate returns None for those, and None must not satisfy a leg
    that names a rarity — LEGENDARY sits beside GODLY on the hue circle, so a
    guess there picks the wrong item.
    """
    if rarity == "UNKNOWN_BAND":
        pytest.skip("only None is producible by rarity_from_plate")
    assert not _card("Bat", PlanItem("Bat", 1, "GODLY"), rarity=rarity)


def test_an_exact_reading_beats_a_close_fuzzy_one():
    """`Carrots` read perfectly lost to the margin rule because of `Carrot`."""
    from screen_trader.item_match import match_item_name

    assert match_item_name("Carrots", ["Carrots", "Carrot"]) == "Carrots"
    assert match_item_name("Pumpkin", ["Pumpkin", "Pumpking"]) == "Pumpkin"


def test_two_candidates_that_normalize_identically_still_refuse():
    """The reading cannot separate them, so naming either would be a guess."""
    from screen_trader.item_match import ItemMatchError, match_item_name

    with pytest.raises(ItemMatchError):
        match_item_name("Stickers", ["Stickers", "stickers"])
