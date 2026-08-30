"""A name is matched by what it could have been READ as, not by how it looks.

The pair that motivated this, measured on a live card: `Eternal III` read as
`Eternal m`, and the symmetric score put its own name fourth.
"""

from __future__ import annotations

import pytest

from screen_trader.reading import MAX_MERGES, explains, variants
from screen_trader.trade_plan import PlanItem, best_match


def plan(display_name: str, rarity: str = "GODLY") -> PlanItem:
    return PlanItem(display_name=display_name, rarity=rarity, chroma=False)


def test_a_merged_read_is_explained_only_by_the_name_that_lost_the_strokes():
    assert explains("Eternal III", "Eternal m")
    assert not explains("Eternal", "Eternal m")
    assert not explains("Eternal IV", "Eternal m")


def test_a_clean_read_still_explains_itself():
    for name in ("Eternal", "Eternal III", "Default Knife", "Stickers"):
        assert explains(name, name)


def test_the_direction_matters():
    """`m` is almost always an `m`; three strokes are what get lost.

    Folding the READ instead would turn Peppermint into Pepperiiint.
    """
    assert explains("Eternal III", "Eternal m")
    assert not explains("Eternal m", "Eternal III")


def test_generation_stays_small_on_real_names():
    """An over-generous generator explains everything, which is worse than a score.

    The bound that matters is on REAL names, not on a pathological input: a
    30-character run of one stroke generates 354 variants, but no item is named
    that. Every catalogue name is checked in test_no_catalogue_name_explodes.
    """
    for name in ("Eternal III", "Default Knife", "Stickers", "Box of Gold Wrapping Paper"):
        assert len(variants(name)) <= 9, f"{name} generated {len(variants(name))}"


def test_generation_does_not_grow_exponentially():
    """Bounded by MAX_MERGES, so the worst case is polynomial rather than 2^n."""
    assert MAX_MERGES == 2
    short, long = len(variants("i" * 10)), len(variants("i" * 20))
    assert long < short * 6, f"{short} -> {long} is growing too fast"


def test_it_picks_the_true_item_where_the_score_gets_it_backwards():
    items = [plan("Eternal"), plan("Eternal III"), plan("Eternal IV")]
    chosen = best_match("Eternal m", items, card_is_chroma=False, card_rarity="GODLY")
    assert chosen is not None
    assert chosen.display_name == "Eternal III"


def test_two_explanations_are_an_ambiguity_and_do_not_decide():
    """Deciding between two names that both explain a read would be a guess."""
    assert explains("Candles", "candies")
    assert explains("Candies", "candies")
    items = [plan("Candles"), plan("Candies")]
    assert best_match("candies", items, card_is_chroma=False, card_rarity="GODLY") is None


def test_an_unexplained_read_falls_through_rather_than_guessing():
    """A read damaged in a way the model does not know is not licence to pick."""
    items = [plan("Eternal"), plan("Eternal III")]
    assert not explains("Eternal", "Eternal zzz")
    assert not explains("Eternal III", "Eternal zzz")
    assert best_match("Eternal zzz", items, card_is_chroma=False, card_rarity="GODLY") is None


def test_an_empty_read_explains_nothing():
    assert not explains("Eternal", "")
    assert not explains("???", "???")


def test_no_catalogue_name_explodes_and_none_gain_a_twin(tmp_path):
    """The model must not make two different items explain one reading.

    Measured over the whole catalogue when this was built: the only collisions
    are ones `normalize` already had - Candies/Candles from folding l to i, and
    Candy Corn/CandyCorn from dropping the space. The merge rule added none.
    """
    import json
    from pathlib import Path

    source = Path(__file__).resolve().parents[1] / "fixtures" / "catalogue_names.json"
    if not source.is_file():
        pytest.skip("catalogue name fixture not present")
    names = json.loads(source.read_text(encoding="utf-8"))

    worst = max(len(variants(n)) for n in names)
    # "Lil' Alien" is the worst in the catalogue at 14. It used to be "Eternal
    # III" at 9, and the change is a CONSEQUENCE of fixing `normalize` to
    # lowercase before folding: a capital L now folds to i like every other
    # one, so "Lil' Alien" becomes `iiiaiien` and its runs of i's give the
    # merge and drop rules far more to work with.
    #
    # The count is not the safety property - the twin check below is, and it is
    # unchanged. Verified after the fix: the only strings two different names
    # both explain are the ones `normalize` already collapsed (Candies/Candles,
    # Candy Corn/CandyCorn), the ones the model is meant to (Eternal II/III,
    # 8bit/Bit) and Traveler/Traveller. No name gained a twin.
    assert worst <= 14, f"a catalogue name generated {worst} variants"

    collisions = {
        (a, b)
        for a in names
        for v in variants(a)
        for b in names
        if b != a and explains(b, v)
    }
    # Candies/Candles and Candy Corn/CandyCorn were already there from
    # `normalize` folding l to i and dropping spaces. Eternal II / Eternal III
    # is the one the merge rules add, and it is TRUE: both read back as
    # 'Eternal M' / 'Eternal m' on live cards, so no reading separates them and
    # the artwork has to - which it does, at margins 0.172 and 0.150.
    known = (
        {"Candies", "Candles"},
        {"Candy Corn", "CandyCorn"},
        {"Eternal II", "Eternal III"},
        # Added by the dropped-stroke rule, and both are real: a reader that
        # loses one stroke of a doubled run turns "Traveller" into "Traveler"
        # and "8bit" into "Bit". They are different items, so flagging them as
        # needing the artwork is the model working rather than a false pair.
        # Two new pairs across 710 catalogue names is the whole cost of it.
        {"Traveler", "Traveller"},
        {"8bit", "Bit"},
    )
    unexpected = {pair for pair in collisions if {pair[0], pair[1]} not in known}
    assert not unexpected, f"the merge rule created new twins: {sorted(unexpected)[:5]}"


def test_a_shorter_name_is_not_accepted_for_an_item_the_picture_cannot_settle():
    """The worst pair in the game, and the one that got through every gate.

    `normalize` folds l to i, so "Eternal" is "eternai" and "Eternal II" is
    "eternaiii" - two characters apart, under the three the length rule wanted.
    The picture cannot break the tie either: measured at the geometry the grid
    compares at, an Eternal card scores 0.719 against Eternal II's render while
    honest matches bottom out at 0.780, so the two populations overlap and no
    floor separates them. A plain Eternal was being sent for an Eternal II leg.

    An item WITH lookalikes has, by definition, no picture that can settle it,
    so its name must carry the decision on its own.
    """
    wants = PlanItem(
        display_name="Eternal II", rarity="GODLY", chroma=False, lookalikes=("Eternal III",)
    )
    assert best_match("Eternal", [wants], card_is_chroma=False, card_rarity="GODLY") is None
    # The real card still lands: the reader drops a stroke, which the model
    # explains, rather than dropping the numeral altogether.
    got = best_match("Eternal Il", [wants], card_is_chroma=False, card_rarity="GODLY")
    assert got is not None and got.display_name == "Eternal II"


def test_an_item_with_no_lookalikes_keeps_the_loose_name_rule():
    """The other half. Where the picture CAN decide, the name stays a filter and
    a slightly damaged read must not be refused before the render is consulted.

    Damaged in the direction reading damages, though. This used to assert on a
    read of `Eternal I`, which is LONGER than the item is called, and that is
    the wrong-item path rather than a loose one: `eternaii` is a reading the
    model generates from an `Eternal II` plate, plain `Eternal` carries no
    lookalikes so nothing ranks the picture at all, and the two renders sit
    0.057 apart against a 0.120 margin anyway. Accepting it hands an Eternal II
    to an Eternal leg with nothing left to catch it.
    """
    lone = plan("Eternal")
    got = best_match("Eterna", [lone], card_is_chroma=False, card_rarity="GODLY")
    assert got is not None and got.display_name == "Eternal"


def test_a_read_longer_than_the_name_is_a_different_item():
    """Reading merges and drops strokes. Both shorten, so a card showing MORE
    than the item is called is not that item, however few the extra strokes."""
    lone = plan("Eternal")
    for read in ("Eternal I", "Eternal II", "Eternalll", "eternaii"):
        assert best_match(read, [lone], card_is_chroma=False, card_rarity="GODLY") is None


def test_the_unique_explainer_still_decides_a_merged_read():
    """What the shortcut is for. `score` is symmetric and ranks 'Eternal m'
    best against the shorter name that never had the strokes; only the
    directional model gets it right."""
    leg = [plan("Eternal"), plan("Eternal III")]
    got = best_match("Eternal m", leg, card_is_chroma=False, card_rarity="GODLY")
    assert got is not None and got.display_name == "Eternal III"


def test_a_unique_explainer_that_is_a_shortening_of_a_rival_decides_nothing():
    """The hole in it. Generation is directional but not complete: it does not
    model a clipped tail, so a `Snowflakes` card read `Snowflake` cannot
    explain its own name while `Snowflake` explains it exactly, and the wrong
    item wins uniquely. Measured over the catalogue that shape alone turned 30
    answers wrong, six of them from a refusal the score had already reached."""
    for card, read, rival in (
        ("Snowflakes", "Snowflake", "Snowflake"),
        ("Sparkle10", "Sparkle1", "Sparkle1"),
        ("Ornament1", "Ornament", "Ornament"),
        ("Candles", "Candle", "Candle"),
        ("Ribbons", "Ribbon", "Ribbon"),
    ):
        leg = [plan(card, rarity="COMMON"), plan(rival, rarity="COMMON")]
        assert (
            best_match(read, leg, card_is_chroma=False, card_rarity="COMMON") is None
        ), f"{read!r} named an item outright with {card} on the table"
