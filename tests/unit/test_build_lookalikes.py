"""The rival table has to contain the four families that keep going wrong.

Stickers, Sandy, the Sparkle knives and the Eternal knives. Each fails a
different way, and a rule that catches one misses the others:

- Stickers: many items, one identical card. The old grouping caught these.
- Eternal knives: `Eternal II` clipped to `Eternal` is a DIFFERENT display name,
  so name grouping never put them together.
- Sparkle knives: `Sparkle10` losing its last glyph IS the string `Sparkle1`.
- Luger family: `Green Luger` losing its first fragment IS `Luger`.

Run against a synthetic catalogue rather than the real one, so it says what the
rule does rather than what today's data happens to contain.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

from build_lookalikes import build, readings  # noqa: E402

CATALOGUE = [
    # One card, three items - two of them not even the same weapon type.
    ("stickers-g-24", "Stickers_G_2024", "Stickers", "COMMON", False),
    ("stickers-g-25", "Stickers_G_2025", "Stickers", "COMMON", False),
    ("stickers-k-23", "Summer_Stickers_K_2023", "Stickers", "COMMON", False),
    # Distinct names; a clipped reading of the longer lands on the shorter.
    ("eternal", "Eternal", "Eternal", "GODLY", False),
    ("eternal2", "Eternal2", "Eternal II", "GODLY", False),
    ("eternal3", "Eternal3", "Eternal III", "GODLY", False),
    ("sparkle1", "Sparkle1", "Sparkle1", "COMMON", False),
    ("sparkle10", "Sparkle10", "Sparkle10", "COMMON", False),
    # A lost word, not a lost glyph.
    ("luger", "Luger", "Luger", "GODLY", False),
    ("green-luger", "GreenLuger", "Green Luger", "GODLY", False),
    # Same name, different plate: the plate is a hard gate, so never rivals.
    ("bat-godly", "Bat_G", "Bat", "GODLY", False),
    ("bat-legendary", "Bat_L", "Bat", "LEGENDARY", False),
    # Same name, chroma chip: the chip is a hard gate too.
    ("luger-chroma", "LugerChroma", "Luger", "GODLY", True),
    # Nothing reads like this one.
    ("gifts", "Gifts", "Gifts", "COMMON", False),
    # Two items printing a name too short to survive a truncation model.
    ("toy-gun", "Toy_G_2023", "Toy", "COMMON", False),
    ("toy-knife", "Toy_K_2023", "Toy", "COMMON", False),
]

ITEMS = [
    {
        "id": item_id,
        "inGameName": in_game,
        "displayName": display,
        "rarity": rarity,
        "chroma": chroma,
    }
    for item_id, in_game, display, rarity, chroma in CATALOGUE
]
TABLE = build(ITEMS)


def rivals(item_id: str) -> set[str]:
    return set(TABLE.get(item_id, ()))


def test_one_card_three_items_are_all_rivals_of_each_other() -> None:
    assert rivals("stickers-g-24") >= {"stickers-g-25", "stickers-k-23"}
    assert rivals("stickers-k-23") >= {"stickers-g-24", "stickers-g-25"}


def test_a_suffix_is_no_longer_assumed_to_be_clipped_away() -> None:
    """A rival is an item that can produce the SAME READING, not a shorter name.

    These three used to be rivals because the model assumed any name could be
    read as a truncation of itself. That assumption was compensating for a
    CROP bug: the label box was measured at one UI density and used at another,
    so it walked off the plate and Frostflame read as "stflame". With the plate
    found by its own pixels the reader is handed the whole name, and all four
    real Eternal cards came back with their suffixes PRESENT - mangled, as
    'Eternal m' and 'Eternal Iv', but never clipped away.

    Keeping the assumption cost real trades: it put `CandyCorn_G_2022` in
    `Sandy_G_2024`'s field, via the truncation "Candy" scoring 0.80 against
    "Sandy", and a live leg for two Sandys was refused - while the artwork
    separates that exact pair at margins 0.782 and 0.956.

    If a clipped label is ever observed again on a found plate, this is the
    test that has to change back, and the same-render rule below is what keeps
    the unrecoverable cases safe in the meantime.
    """
    assert "eternal2" not in rivals("eternal")
    assert "sparkle10" not in rivals("sparkle1")
    assert "green-luger" not in rivals("luger")


def test_one_picture_is_always_a_rivalry_whatever_the_names_do() -> None:
    """The name may be the only separator, so it must never be the only check.

    Two items drawn from one render cannot be told apart by the artwork at all.
    Reading-overlap alone would have freed `Glitch1`/`Glitch2` and
    `Doge`/`Dogey` on the strength of their names, and a single misread
    character there moves the wrong item with nothing able to catch it.
    """
    same = [
        dict(item, image="https://example/one.webp")
        if item["id"] in ("eternal", "eternal2")
        else item
        for item in ITEMS
    ]
    table = build(same)
    assert "eternal2" in set(table.get("eternal", ()))


def test_the_rarity_plate_is_a_hard_gate() -> None:
    """Two items called `Bat`, one GODLY and one LEGENDARY. The plate separates
    them on screen, so no reading of either can be the other."""
    assert "bat-legendary" not in rivals("bat-godly")
    assert "bat-godly" not in rivals("bat-legendary")


def test_the_chroma_chip_is_a_hard_gate() -> None:
    assert "luger-chroma" not in rivals("luger")
    assert "luger" not in rivals("luger-chroma")


def test_an_item_nothing_reads_like_has_no_rivals() -> None:
    assert rivals("gifts") == set()


def test_a_reading_is_never_short_enough_to_mean_nothing() -> None:
    """Three letters match half the catalogue. Measured: at a floor of 3 the
    suffix "ger" of `Darkbringer` scored 0.75 against `Luger` and put an
    unrelated GODLY knife in its field."""
    assert all(len(r) >= 4 for r in readings("Darkbringer"))
    assert "ger" not in readings("Darkbringer")


def test_a_name_too_short_to_truncate_still_guards_its_identical_twin() -> None:
    """The reading model has a floor, because a three-letter fragment matches
    half the catalogue. Applying that floor to a card's OWN name dropped 27 short
    names - `Bat`, `Toy`, `Elf`, `Pig` - out of the table entirely, and with them
    the identical-card rivals they had been guarded against for months."""
    assert "toy-knife" in rivals("toy-gun")
    assert "toy-gun" in rivals("toy-knife")


def test_the_table_never_loses_a_pair_that_prints_the_same_card() -> None:
    """Whatever the reading model does, two items that print one card are
    confusable by construction. This is the floor the table can never go under."""
    from collections import defaultdict

    groups = defaultdict(list)
    for item in ITEMS:
        key = (
            item["displayName"].lower().replace(" ", ""),
            item["rarity"],
            item["chroma"],
        )
        groups[key].append(item["id"])

    for members in groups.values():
        for one in members:
            assert set(members) - {one} <= rivals(one), one


def test_chromatic_is_not_a_chroma_name() -> None:
    """The chroma chip is a HARD gate, so a plan line that wrongly insists on one
    refuses every card of its own item. MEASURED over the catalogue: as a plain
    substring the marker matched `Chromatic` and nothing else - two false
    positives, zero true ones, and both Chromatic items unidentifiable."""
    from agent.trade_plan import is_chroma_name

    assert not is_chroma_name("Chromatic")
    assert is_chroma_name("Chroma")
    assert is_chroma_name("Boneblade Chroma")
