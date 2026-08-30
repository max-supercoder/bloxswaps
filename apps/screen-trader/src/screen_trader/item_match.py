"""Match OCR'd item labels against known in-game names.

Measured on live MM2 frames: RapidOCR reads "Icepiercer" as "lcepiercer" at
every resolution including 1:1 (capital I as lowercase L), and drops the space
in "Default Knife" -> "DefaultKnife". So OCR output is never compared to an
item name directly; it is resolved against the known candidate set instead.
"""

from __future__ import annotations

from difflib import SequenceMatcher

# Glyphs RapidOCR interchanges on this UI font. Folded to one representative
# before comparison, so "lcepiercer" and "Icepiercer" normalize identically.
_CONFUSABLES = str.maketrans(
    {
        "l": "i", "I": "i", "1": "i", "|": "i", "!": "i",
        "0": "o", "O": "o",
        "5": "s", "S": "s",
        "8": "b", "B": "b",
        "2": "z", "Z": "z",
    }
)

# Below this the best candidate is not trusted at all.
MIN_SCORE = 0.72
# The best candidate must beat the runner-up by this much, or it is ambiguous.
MIN_MARGIN = 0.08


class ItemMatchError(Exception):
    """OCR text could not be resolved to exactly one known item."""


def normalize(text: str) -> str:
    """Casefold, fold confusable glyphs, drop everything non-alphanumeric.

    Lowercase FIRST: the table carries lowercase `l` but not capital `L`, so
    folding first left `Lantern` as `lantern` while a read of `lantern` became
    `iantern` and the two never matched - 40 catalogue items, all with a capital
    L. Lowercasing first takes those 40 to 0 and collapses exactly one distinct
    pair in 1080 items, `Candies`/`Candles`, which genuinely do look alike.
    """
    folded = text.strip().lower().translate(_CONFUSABLES)
    return "".join(c for c in folded if c.isalnum())


def join_fragments(fragments: list[str]) -> str:
    """Concatenate the text pieces OCR returns for one slot label.

    A slot holds exactly one item name - "Bat" comes back as 'B' and 'at' - so
    every fragment in that crop belongs to the same word and is joined in the
    caller's order.
    """
    return "".join(f.strip() for f in fragments)


def score(ocr_text: str, candidate: str) -> float:
    a, b = normalize(ocr_text), normalize(candidate)
    if not a or not b:
        return 0.0
    if a == b:
        return 1.0
    return SequenceMatcher(None, a, b).ratio()


def match_item_name(ocr_text: str, candidates: list[str]) -> str:
    """Resolve one OCR label to a known item name.

    Raises rather than guessing: a wrong resolution here moves the wrong item.
    """
    if not candidates:
        raise ItemMatchError("no candidate item names supplied")

    ranked = sorted(
        ((score(ocr_text, c), c) for c in candidates), key=lambda t: (-t[0], t[1])
    )
    best_score, best = ranked[0]
    if best_score < MIN_SCORE:
        raise ItemMatchError(
            f"no candidate matches {ocr_text!r} (best {best!r} at {best_score:.2f})"
        )

    # An exact reading is not ambiguous: the margin exists to catch a close
    # GUESS, and it was throwing away perfect reads (`Carrots` at 1.00 refused
    # because `Carrot` scores 0.92 against it). Two candidates that normalize
    # identically still refuse - the reading cannot separate them.
    exact = [name for hit, name in ranked if hit == 1.0]
    if len(exact) > 1:
        raise ItemMatchError(
            f"{ocr_text!r} normalizes identically to {', '.join(sorted(exact))}"
        )
    if exact:
        return exact[0]

    runner_up = ranked[1][0] if len(ranked) > 1 else 0.0
    if best_score - runner_up < MIN_MARGIN:
        raise ItemMatchError(
            f"{ocr_text!r} is ambiguous between {best!r} ({best_score:.2f}) "
            f"and {ranked[1][1]!r} ({runner_up:.2f})"
        )
    return best


def looks_like_item_name(text: str) -> bool:
    """Whether OCR text can be an item name at all.

    A slightly-off grid row reads the card's quantity badge instead of the name
    plate ("x2", "4", "Cx2"). Requiring letters rejects those without needing
    the row geometry to be perfect, which on a scrolling grid it never is.
    """
    stripped = text.strip()
    if not stripped:
        return False
    letters = [c for c in stripped if c.isalpha()]
    if len(letters) < 2:
        return False
    # A badge with a stray letter ("Cx2") passes a bare letter count; a real
    # name containing a digit ("Glitch2") always carries a word, so require one.
    if any(c.isdigit() for c in stripped) and len(letters) < 4:
        return False
    digits = sum(c.isdigit() for c in stripped)
    return digits <= len(letters)
