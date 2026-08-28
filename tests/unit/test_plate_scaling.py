"""The rarity plate must read the same whatever size the frame is.

Rarity is a HARD gate in trade_plan.matches, so a misread does not refuse - it
picks whichever same-labelled leg item wears the rarity that was misread, and
575 of 1080 items share a display name. Nine display names carry a COMMON member
alongside a coloured one.
"""

from __future__ import annotations

import glob

import cv2
import pytest

from agent.trade_window import SLOTS_PER_SIDE, label_box, rarity_from_plate

FIXTURES = "tests/fixtures/phase0/click-results/trade_window/*.png"


def _frames():
    found = sorted(glob.glob(FIXTURES))
    if not found:
        pytest.skip("native-resolution trade window captures not vendored")
    return found


def test_the_plate_reads_the_same_at_native_size_and_at_the_reference_size() -> None:
    """Measured before the fix: 13 of these 48 reads disagreed, every one of them
    a coloured plate collapsing to COMMON at native size.

    The cause was a trim written in reference pixels inside a box that had
    already been scaled to the frame - it removed 35% of the label crop's rows
    at 800x450 and 17% at 1600x900, so above the reference size the dead rows
    under the plate survived and dragged the median to grey.
    """
    disagreements = []
    for path in _frames():
        native = cv2.imread(path)
        assert native is not None
        reference = cv2.resize(native, (800, 450), interpolation=cv2.INTER_AREA)
        for side in ("bot", "partner"):
            for index in range(SLOTS_PER_SIDE):
                box = label_box(side, index)
                if rarity_from_plate(
                    native, box.scaled((native.shape[1], native.shape[0]))
                ) != rarity_from_plate(reference, box.scaled((800, 450))):
                    disagreements.append(f"{path} {side}[{index}]")

    assert not disagreements, f"plate read differs by frame size: {disagreements}"


def test_a_coloured_plate_survives_every_size_between(  # noqa: D103
) -> None:
    """Not just the two endpoints: the misread was not monotone in scale. The
    orange UNIQUE plate read UNIQUE at 800, GODLY-adjacent at 880, and
    LEGENDARY at 1040 - a different COLOURED rarity, not merely COMMON."""
    frames = _frames()
    native = cv2.imread(frames[0])
    assert native is not None

    truth = {}
    for side in ("bot", "partner"):
        for index in range(SLOTS_PER_SIDE):
            reference = cv2.resize(native, (800, 450), interpolation=cv2.INTER_AREA)
            truth[(side, index)] = rarity_from_plate(
                reference, label_box(side, index).scaled((800, 450))
            )

    for width in (640, 880, 960, 1040, 1120, 1280, 1600):
        height = round(width * 450 / 800)
        scaled = cv2.resize(native, (width, height), interpolation=cv2.INTER_AREA)
        for (side, index), expected in truth.items():
            got = rarity_from_plate(
                scaled, label_box(side, index).scaled((width, height))
            )
            assert got == expected, (
                f"{side}[{index}] reads {got} at {width}x{height}, {expected} at 800x450"
            )
