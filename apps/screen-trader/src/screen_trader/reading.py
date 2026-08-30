"""What a name can be READ as, rather than how similar two strings look.

`trade_plan.matches` scores a read against a candidate with a symmetric
similarity. Symmetry is the bug: it cannot tell which way the damage went, so a
read that LOST information scores best against the shorter name that never had
it. Measured on a live card:

    'Eternal III' read as 'Eternal m'
        Eternal      0.933
        Eternal IV   0.824
        Eternal III  0.778   <- the true item, ranked fourth

The right question is directional - could this name have produced this read?
Only `Eternal III` can produce `Eternal m`; plain `Eternal` cannot grow an `m`.
Generation answers correctly where similarity answers wrongly.

The merges are MEASURED, never invented. Over 244 hand-transcribed plates the
reader disagreed with the truth seven times, and the disagreements are one
phenomenon: at this size adjacent vertical strokes merge into a single glyph.

    'Default Knife' -> 'Defadt Krife'    ul -> d
    'Eternal III'   -> 'Eternal m'       III -> m   (twice, on live cards)

Only merges seen more than once are carried, because a table built from single
observations is a list of excuses for individual items rather than a model of
the reader. Everything here works on `item_match.normalize` output, so the
single-glyph confusions that module already folds (I/l/1, O/0, S/5) are not
repeated.
"""

from __future__ import annotations

from screen_trader.item_match import normalize

# Stroke sequences the reader has been seen to merge, in normalized space.
# Regenerate with scripts/mine_glyph_merges.py against a labelled corpus; an
# entry earns its place by being observed at least twice.
MERGES: tuple[tuple[str, str], ...] = (
    # A run of vertical strokes read as one glyph. Measured on live cards, all
    # four of them, where the trailing numeral is never dropped but is merged:
    #
    #   'Eternal II'  -> 'Eternal M'    (Classic tab)
    #   'Eternal III' -> 'Eternal m'    (Season 1 tab, twice)
    #   'Eternal IV'  -> 'Eternal Iv'   (survives, V breaks the run)
    #
    # `normalize` folds l/I/1 to i first, so the `l` of "Eternal" joins the run:
    # "Eternal II" and "Eternal III" become "eternaiii" and "eternaiiii", and
    # BOTH read back as "eternaim". They are therefore not separable by name,
    # which these rules make explicit rather than hiding - the artwork has to
    # decide that pair, and it does.
    ("ii", "m"),
    ("iii", "m"),
)

# How many merges one read may contain. Two lets a long name lose two separate
# runs; more than that and the generated set starts explaining anything, which
# is worse than the symmetric score this replaces.
MAX_MERGES = 2

# A run of identical strokes can also come back one stroke SHORT, which is a
# different failure from merging and was not modelled. Measured on live cards
# once the plate stopped being resampled twice:
#
#   'Eternal II'  -> 'Eternal Il'   eternaiii   exact, no loss
#   'Eternal III' -> 'Eternal Ii'   eternaiii   one stroke short of eternaiiii
#
# Exactly ONE. Two would let "Eternal II" (eternaiii) shrink to "eternai" and
# explain a plain Eternal card, which is the wrong-item path this model exists
# to close - an Eternal was being accepted for an Eternal II leg. One drop
# covers what the reader does and stops one short of that.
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

    # Losing a stroke is a separate failure from merging one, so it is applied
    # to everything above rather than folded into the merge loop.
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

    Directional on purpose. `explains("Eternal III", "Eternal m")` is True and
    `explains("Eternal", "Eternal m")` is False, which is the whole point: a
    symmetric score gets that pair backwards.
    """
    got = normalize(read)
    return bool(got) and got in variants(name)
