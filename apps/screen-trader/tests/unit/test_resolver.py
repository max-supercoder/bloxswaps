"""The properties the resolver has to hold, independent of which font it uses."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pytest

from screen_trader.resolver import canvas, index as index_mod, match, resolve as resolver, vocabulary
from screen_trader.resolver.render import RenderSpec, render

CATALOGUE = Path(__file__).resolve().parents[2] / "catalogue.json"
FONT = Path(r"C:\Windows\Fonts\arial.ttf")

pytestmark = pytest.mark.skipif(
    not CATALOGUE.exists() or not FONT.exists(),
    reason="needs the exported catalogue and a font to render with",
)


@pytest.fixture(scope="module")
def spec() -> RenderSpec:
    return RenderSpec(font_path=str(FONT), px=18, fg=(255, 255, 255), bg=(40, 40, 48))


@pytest.fixture(scope="module")
def vocab():
    return vocabulary.load(CATALOGUE)


def test_a_display_name_is_not_a_key(vocab) -> None:
    """The premise of the whole icon stage: the string does not identify the item."""
    shared = [n for n in vocab.strings if vocab.is_ambiguous(n)]
    assert len(shared) > 100
    assert len(vocab.candidates("Stickers")) > 1


def test_every_eternal_and_sparkle_is_unique_by_name(vocab) -> None:
    """So their difficulty is reading, not collision - they never reach the icon."""
    for name in ("Eternal", "Eternal II", "Eternal III", "Eternal IV", "Sparkle1", "Sparkle10"):
        assert len(vocab.candidates(name)) == 1, name


def test_a_shorter_name_cannot_hide_inside_a_longer_one(spec) -> None:
    """The bug this design exists to avoid.

    `matchTemplate` sliding an `Eternal` template across an `Eternal III` plate
    finds its own glyphs inside the longer string. Whole-canvas comparison has
    to score the truth above that.
    """
    long_canvas = canvas.normalise(render("Eternal III", spec))
    assert canvas.score(long_canvas, canvas.normalise(render("Eternal III", spec))) > canvas.score(
        long_canvas, canvas.normalise(render("Eternal", spec))
    )


def test_a_blank_crop_resolves_to_nothing() -> None:
    """An empty plate is a refusal, not a canvas of zeros that scores against something."""
    assert canvas.normalise(np.zeros((30, 120, 3), dtype=np.uint8)) is None


def test_a_new_catalogue_item_is_matchable_without_a_rebuild(vocab, spec) -> None:
    small = vocabulary.Vocabulary(items=vocab.items[:40], by_display={
        i.display_name: (i,) for i in vocab.items[:40]
    })
    live = index_mod.build(small, spec)
    assert "Eternal XI" not in live.strings

    added = index_mod.ensure(live, ["Eternal XI"])

    assert added == ["Eternal XI"]
    picked = match.best(render("Eternal XI", spec), live)
    assert picked is not None and picked.text == "Eternal XI"


def test_a_shared_name_without_an_icon_is_refused_not_guessed(vocab, spec) -> None:
    shared = next(n for n in vocab.strings if vocab.is_ambiguous(n))
    live = index_mod.build(
        vocabulary.Vocabulary(items=vocab.candidates(shared), by_display={shared: vocab.candidates(shared)}),
        spec,
    )
    out = resolver.resolve(render(shared, spec), index=live, vocab=vocab)

    assert not out.resolved
    assert out.reason == "shared_name_no_icon"
    assert out.text == shared


def test_the_resolver_never_answers_a_non_item_read(vocab, spec) -> None:
    """The bug that broke the live bot.

    `read` is what EVERY caller uses, and most of them are reading a player
    name, not an item. Answering those from a 710-item vocabulary made the
    agent read the leaderboard as `Red Icecrusher`, fail to find the player,
    and cancel every trade.
    """
    from screen_trader.resolver.reading_adapter import ResolvingReader

    class Plain:
        def read(self, crop):
            return "opbloxbm"

    live = index_mod.build(
        vocabulary.Vocabulary(items=vocab.items[:20], by_display={
            i.display_name: (i,) for i in vocab.items[:20]
        }),
        spec,
    )
    reader = ResolvingReader(live, vocab, fallback=Plain())

    assert reader.read(render("opbloxbm", spec)) == "opbloxbm"


def test_two_candidates_at_the_same_distance_do_not_crash() -> None:
    """A tie made `sorted` compare CatalogueItems, which are not orderable.

    The TypeError was swallowed by add_plan and surfaced as BOT_MISSING_ITEMS,
    losing the whole leg. Ties are normal: items sharing a name often share a
    render, so their hash distances are identical.
    """
    import numpy as np

    from screen_trader.resolver import icons
    from screen_trader.resolver.vocabulary import CatalogueItem

    same = np.zeros(64, dtype=bool)
    pair = [
        CatalogueItem("id1", "Bat", "Bat", "COMMON", False, "Knife", "u1"),
        CatalogueItem("id2", "Bat2", "Bat", "COMMON", False, "Pet", "u2"),
    ]
    chosen = icons.choose(
        np.zeros((64, 64, 3), dtype=np.uint8),
        pair,
        {"id1": same, "id2": same.copy()},
    )

    assert chosen.item is None and chosen.reason == "too_close"
