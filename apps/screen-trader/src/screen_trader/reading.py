"""What a name can be READ as, rather than how similar two strings look.

`trade_plan.matches` scores with a symmetric similarity, which cannot tell which
way the damage went: a read that LOST information scores best against the
shorter name that never had it. Measured on a live card, 'Eternal III' read as
'Eternal m' scored 0.933 against plain `Eternal` and 0.778 against itself. The
directional question - could this name have produced this read? - answers
correctly, because only `Eternal III` can grow an `m`.

The merges are MEASURED, never invented: adjacent vertical strokes merge into a
single glyph at this size, and only merges seen more than once are carried, so
the table is a model of the reader rather than a list of excuses for individual
items. Everything here works on `item_match.normalize` output, so the
single-glyph confusions that module already folds (I/l/1, O/0, S/5) are not
repeated.
"""

from __future__ import annotations

from screen_trader.item_match import normalize

# Stroke sequences the reader has been seen to merge, in normalized space.
# Regenerate with scripts/mine_glyph_merges.py against a labelled corpus; an
# entry earns its place by being observed at least twice.
MERGES: tuple[tuple[str, str], ...] = (
    # A run of vertical strokes read as one glyph. `normalize` folds l/I/1 to i
    # first, so the `l` of "Eternal" joins the run: "Eternal II" and
    # "Eternal III" both read back as "eternaim", and are therefore not
    # separable by name. These rules make that explicit rather than hiding it -
    # the artwork has to decide that pair, and it does.
    ("ii", "m"),
    ("iii", "m"),
)

# How many merges one read may contain. More than two and the generated set
# starts explaining anything, which is worse than the score it replaces.
MAX_MERGES = 2

# A run can also come back one stroke SHORT, a different failure from merging.
# Exactly ONE: two would let "Eternal II" (eternaiii) shrink to "eternai" and
# explain a plain Eternal card, which is the wrong-item path this model closes.
MAX_DROPS = 1


def _dropped(text: str) -> set[str]:
    """``text`` with one stroke missing from a run of identical strokes."""
    out: set[str] = set()
    for index in range(1, len(text)):
        if text[index] == text[index - 1]:
            out.add(text[:index] + text[index + 1 :])
    return out


def variants(name: str) -> set[str]:
    """Every normalized string ``name`` could plausibly be read as.

    Includes the name itself, so a clean read is always explained.
    """
    seen = {normalize(name)}
    frontier = set(seen)
    for _ in range(MAX_MERGES):
        grown: set[str] = set()
        for text in frontier:
            for source, target in MERGES:
                start = text.find(source)
                while start != -1:
                    grown.add(text[:start] + target + text[start + len(source) :])
                    start = text.find(source, start + 1)
        grown -= seen
        if not grown:
            break
        seen |= grown
        frontier = grown

    # A separate failure from merging, so it applies to everything above rather
    # than folding into the merge loop.
    frontier = set(seen)
    for _ in range(MAX_DROPS):
        grown = set()
        for text in frontier:
            grown |= _dropped(text)
        grown -= seen
        if not grown:
            break
        seen |= grown
        frontier = grown
    return seen


def explains(name: str, read: str) -> bool:
    """Whether ``name`` could have produced ``read``.

    Directional on purpose: `explains("Eternal III", "Eternal m")` is True and
    `explains("Eternal", "Eternal m")` is False, a pair a symmetric score gets
    backwards.
    """
    got = normalize(read)
    return bool(got) and got in variants(name)
