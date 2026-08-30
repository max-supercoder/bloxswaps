"""Trade-window geometry, measured off a live 800x450 frame at dpi 120.

A density change resizes the UI about the screen centre without changing the
render resolution, so nothing here scales — if density moves, re-measure.

Boxes are (x, y, w, h) and scale by ratio, as ``hit_targets`` does.

The status line has no fixed position: it follows whoever accepted and overlays
that side's artwork. So state is read from the BUTTON, and items at commit time
from name, rarity and quantity rather than icons.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

import cv2
import numpy as np

REFERENCE_WIDTH = 800
REFERENCE_HEIGHT = 450

SLOTS_PER_SIDE = 4
SLOT_W = 78
SLOT_H = 78
COLUMN_X = (415, 497, 579, 661)
ROW_Y = {"bot": 82, "partner": 215}

# xN badge, top-right of the slot. Absent means one. Padded well past the ~9x9
# glyphs: a crop tight to them read 3/8 badges, this reads 8/8.
BADGE_W = 38
BADGE_H = 25

# The moment a side accepts, MM2 paints "OTHER PLAYER HAS ACCEPTED." in green on
# a dark band straight across THAT SIDE's offer row - over the items themselves.
# As fractions of a slot's height, because the band moves with the slot at any
# resolution. Measured on a live 800x450 frame: the band covered rows 34 to 53
# of a 78px slot, and these are padded either side of that.
#
# It lands at the worst possible moment: the offer is only judged once the other
# side has accepted, because that is what freezes it - so every deposit was
# reading its artwork through this banner and refusing on a poor fit.
ACCEPTED_BANNER = (0.40, 0.72)
# Name strip under the slot, also the rarity colour. Padded past the 13px text
# for the same reason — a tight box makes OCR fragment the word.
LABEL_GAP = 5
LABEL_H = 23

# The rainbow Chroma chip above the name plate is the only place a card says it
# is chroma — the label reads the base name and carries the base rarity. It is
# identified by hue SPREAD, not colour: chroma spans 8-9 of 12 bands, every
# other card at most 3. Offsets are from the plate, which both grids place
# directly under the artwork.
CHROMA_CHIP_DX = 8
CHROMA_CHIP_DY = -20
CHROMA_CHIP_W = 32
CHROMA_CHIP_H = 16
CHROMA_HUE_BUCKETS = 12
CHROMA_MIN_SATURATION = 90
CHROMA_MIN_VALUE = 70
CHROMA_BAND_MIN_SHARE = 0.04
CHROMA_MIN_HUE_BANDS = 6

# ACCEPT's three states share a word and a box, and grey scored 0.974 against
# green in grayscale — enough to accept an empty window. Green fraction
# separates them: empty 0.000, cooldown 0.137, ready 0.923.
ACCEPT_BOX = (492, 337, 169, 31)
ACCEPT_GREEN_HSV_LO = (40, 110, 110)
ACCEPT_GREEN_HSV_HI = (80, 255, 255)
ACCEPT_READY_GREEN_FRACTION = 0.60

# Fixed regions.
BUTTON_BOX = (488, 332, 176, 43)      # ACCEPT / CANCEL / ARE YOU SURE?
PARTNER_HEADER_BOX = (406, 191, 359, 18)   # "THEIR OFFER (name)"
SEARCH_BOX = (226, 156, 101, 23)      # in-grid search field


class WindowState(str, Enum):
    """Derived from the button label, the only element that never moves."""

    COOLDOWN = "cooldown"          # only DECLINE; "wait (N) before accepting"
    READY = "ready"                # ACCEPT offered
    BOT_ACCEPTED = "bot_accepted"  # CANCEL offered; waiting on the partner
    COMMIT = "commit"              # ARE YOU SURE?; partner accepted, tap commits
    UNKNOWN = "unknown"


# Button label -> state. Matched after casefolding and stripping non-letters,
# because OCR drops spaces and punctuation inconsistently.
_BUTTON_STATES = (
    ("areyousure", WindowState.COMMIT),
    ("cancel", WindowState.BOT_ACCEPTED),
    ("accept", WindowState.READY),
    ("decline", WindowState.COOLDOWN),
)


@dataclass(frozen=True)
class Box:
    x: int
    y: int
    w: int
    h: int

    def scaled(self, screen: tuple[int, int]) -> Box:
        width, height = screen
        if width <= 0 or height <= 0:
            raise ValueError(f"screen must be positive, got {screen}")
        fx = width / REFERENCE_WIDTH
        fy = height / REFERENCE_HEIGHT
        return Box(
            round(self.x * fx), round(self.y * fy), round(self.w * fx), round(self.h * fy)
        )

    def crop(self, image):
        return image[self.y : self.y + self.h, self.x : self.x + self.w]


def slot_box(side: str, index: int) -> Box:
    """Icon box for one slot. ``side`` is 'bot' or 'partner'."""
    if side not in ROW_Y:
        raise KeyError(f"side must be bot|partner, got {side!r}")
    if not 0 <= index < SLOTS_PER_SIDE:
        raise IndexError(f"slot index {index} outside 0..{SLOTS_PER_SIDE - 1}")
    return Box(COLUMN_X[index], ROW_Y[side], SLOT_W, SLOT_H)


def badge_box(side: str, index: int) -> Box:
    slot = slot_box(side, index)
    return Box(slot.x + SLOT_W - BADGE_W, slot.y + 2, BADGE_W, BADGE_H)


def label_box(side: str, index: int) -> Box:
    slot = slot_box(side, index)
    return Box(slot.x, slot.y + SLOT_H + LABEL_GAP, SLOT_W, LABEL_H)


def chroma_chip_box(plate: Box, scale: float = 1.0) -> Box:
    """Where the Chroma chip sits, given the name plate under the artwork.

    ``scale`` is what the plate is drawn at: the offsets are reference-sized, so
    a plate measured off a larger frame needs them grown to match.
    """
    return Box(
        plate.x + round(CHROMA_CHIP_DX * scale),
        plate.y + round(CHROMA_CHIP_DY * scale),
        max(1, round(CHROMA_CHIP_W * scale)),
        max(1, round(CHROMA_CHIP_H * scale)),
    )


def hue_band_count(frame: np.ndarray, box: Box) -> int:
    """How many hue bands a region spans. A rainbow spans many, artwork few.

    ``box`` is in the frame's own pixels, like every other reader here.
    """
    region = box.crop(frame)
    if region.size == 0:
        return 0
    hsv = cv2.cvtColor(region, cv2.COLOR_BGR2HSV)
    lit = (hsv[:, :, 1] > CHROMA_MIN_SATURATION) & (hsv[:, :, 2] > CHROMA_MIN_VALUE)
    hues = hsv[:, :, 0][lit]
    if hues.size == 0:
        return 0
    counts, _edges = np.histogram(hues, bins=CHROMA_HUE_BUCKETS, range=(0, 180))
    return int((counts / hues.size >= CHROMA_BAND_MIN_SHARE).sum())


def slot_is_chroma(frame: np.ndarray, side: str, index: int) -> bool:
    """Whether the item in this trade slot carries the rainbow Chroma chip."""
    screen = (frame.shape[1], frame.shape[0])
    bands = hue_band_count(
        frame,
        chroma_chip_box(
            label_box(side, index).scaled(screen), screen[0] / REFERENCE_WIDTH
        ),
    )
    return bands >= CHROMA_MIN_HUE_BANDS


def state_from_button(text: str) -> WindowState:
    """Map the OCR'd button label to a window state.

    Checked most-specific first: "ARE YOU SURE?" and "CANCEL" both appear
    alongside DECLINE, so DECLINE alone must be tested last.
    """
    flat = "".join(c for c in text.lower() if c.isalpha())
    for needle, state in _BUTTON_STATES:
        if needle in flat:
            return state
    return WindowState.UNKNOWN


def quantity_from_badge(text: str) -> int:
    """Parse an xN badge. Empty or unreadable means a single item."""
    digits = "".join(c for c in text if c.isdigit())
    if not digits:
        return 1
    return int(digits)


# "OTHER PLAYER HAS ACCEPTED." is drawn in green across the accepting side's
# own slot row, over whatever artwork is there. Offset down from the row's top;
# measured at y 254..264 for the partner row, whose top is 215.
STATUS_LINE_DY = 34
STATUS_LINE_H = 22
# The notice spans most of the row. An item icon can put green in the same
# band, so width is what separates a notice from a green weapon: measured
# x 469..684, i.e. 215px, against a 78px slot.
STATUS_LINE_MIN_WIDTH = 140
STATUS_LINE_MIN_PIXELS = 300


def status_line_box(side: str) -> Box:
    """Where the accepted notice appears for one side."""
    if side not in ROW_Y:
        raise KeyError(f"side must be bot|partner, got {side!r}")
    left, right = COLUMN_X[0], COLUMN_X[-1] + SLOT_W
    return Box(left, ROW_Y[side] + STATUS_LINE_DY, right - left, STATUS_LINE_H)


def side_has_accepted(frame: np.ndarray, side: str) -> bool:
    """Whether ``side`` has accepted, read off its own on-screen notice.

    This is the ONLY signal for it. The buttons say nothing: a partner who has
    accepted leaves this bot's window reading exactly ``filled_ready``, which is
    why an accept gate cannot be built on the window state.

    Judged on the green text's WIDTH as well as its area, because the notice
    overlays that side's items and a green icon would otherwise read as one.
    Measured across one accept: 0 green pixels before, 1220 spanning 215px after.
    """
    # Scaled to the frame like every other read: a box written against the
    # reference 800x450 only lands on the right pixels at that exact size.
    screen = (frame.shape[1], frame.shape[0])
    region = status_line_box(side).scaled(screen).crop(frame)
    if region is None or region.size == 0:
        return False
    hsv = cv2.cvtColor(region, cv2.COLOR_BGR2HSV)
    green = cv2.inRange(
        hsv, np.array(ACCEPT_GREEN_HSV_LO), np.array(ACCEPT_GREEN_HSV_HI)
    )
    if int(green.sum() // 255) < STATUS_LINE_MIN_PIXELS:
        return False
    columns = np.flatnonzero(green.any(axis=0))
    if columns.size == 0:
        return False
    return int(columns[-1] - columns[0] + 1) >= STATUS_LINE_MIN_WIDTH


def partner_on_screen(frame: np.ndarray, reader) -> str:
    """The username in "THEIR OFFER (name)", or "" when it cannot be read.

    One small strip, read on its own rather than as part of a whole-window pass:
    the crop is 359x18, so this is a recognition-only call and costs about a
    tenth of what reading the offers costs.

    Empty means UNKNOWN, never "nobody". A caller deciding whether the window in
    front of it belongs to the player it thinks must treat that as no evidence.
    """
    screen = (frame.shape[1], frame.shape[0])
    region = Box(*PARTNER_HEADER_BOX).scaled(screen).crop(frame)
    if region is None or region.size == 0:
        return ""
    from screen_trader.window_reader import parse_partner_name

    return parse_partner_name(reader.read(region) or "")


def same_player(seen: str, expected: str) -> bool:
    """Whether an on-screen name is the player we mean.

    Deliberately tolerant. Roblox names run to twenty characters and carry
    digits and underscores, the header can clip a long one, and OCR turns l into
    1 and O into 0 often enough that an exact comparison would call a correct
    window a stranger's. What it must NOT do is match two different people, so
    a short reading only counts when it is a genuine prefix of the real name.
    """
    if not seen or not expected:
        return False
    a, b = seen.strip().lower(), expected.strip().lower()
    if a == b:
        return True
    # A clipped header: what was read has to run from the start of the name and
    # be long enough that it could not belong to somebody else.
    if len(a) >= 4 and b.startswith(a):
        return True

    # A misread swaps or mangles characters, so it keeps the length. A name
    # that is SHORTER by more than a character is a different shape entirely,
    # and letting the fuzzy ratio decide those matched "bloxbm" to "opbloxbm"
    # on a shared suffix - two different players can end the same way, and this
    # is the check standing between the bot and declining a stranger's trade.
    if abs(len(a) - len(b)) > 1:
        return False

    from screen_trader.item_match import score

    return score(a, b) >= 0.85


def green_fraction(region: np.ndarray) -> float:
    """How much of ``region`` is Roblox's action green.

    This is the discriminator between "nothing to accept" and "accept now",
    because a template cannot tell them apart: the grey and green buttons carry
    the same word in the same box, and the green crop scored 0.974 against the
    grey button in grayscale. Measured over the three live states — grey 0.000,
    cooldown 0.137 (the progress bar), green 0.923.
    """
    if region is None or region.size == 0:
        return 0.0
    hsv = cv2.cvtColor(region, cv2.COLOR_BGR2HSV)
    green = cv2.inRange(
        hsv, np.array(ACCEPT_GREEN_HSV_LO), np.array(ACCEPT_GREEN_HSV_HI)
    )
    return float(green.mean() / 255)


def accept_button_green_fraction(frame: np.ndarray) -> float:
    """Green fraction of the ACCEPT button at its fixed 800x450 position.

    Only valid on an 800x450 render: ``Box.scaled`` scales by the frame ratio,
    and Roblox does not scale its UI that way, so at another resolution this box
    drifts off the button. Callers that must work anywhere should locate the
    button by template first and measure the matched region instead.
    """
    screen = (frame.shape[1], frame.shape[0])
    return green_fraction(Box(*ACCEPT_BOX).scaled(screen).crop(frame))


def accept_is_offered(frame: np.ndarray) -> bool:
    """Whether the green ACCEPT button is being offered, on an 800x450 frame."""
    return accept_button_green_fraction(frame) >= ACCEPT_READY_GREEN_FRACTION


# Read off the NAME PLATE (empty measured 42-43), not the artwork, which a
# mouse cursor fires, and not plate colour, which a grey COMMON plate defeats.
SLOT_OCCUPIED_MIN_BRIGHTNESS = 100


def slot_occupied(frame: np.ndarray, side: str, index: int) -> bool:
    """Whether an offer slot holds an item."""
    screen = (frame.shape[1], frame.shape[0])
    region = label_box(side, index).scaled(screen).crop(frame)
    if region.size == 0:
        return False
    grey = cv2.cvtColor(region, cv2.COLOR_BGR2GRAY)
    return int(grey.max()) >= SLOT_OCCUPIED_MIN_BRIGHTNESS


def offer_count(frame: np.ndarray, side: str) -> int:
    """How many of a side's four slots are occupied."""
    return sum(slot_occupied(frame, side, i) for i in range(SLOTS_PER_SIDE))


def offer_units(frame: np.ndarray, reader, side: str) -> int:
    """How many ITEMS a side is offering, counting stacks.

    Slots are not units. A second copy of an item already in the offer lands
    inside the slot it is in and leaves the slot count alone, so a caller
    watching slots cannot see it arrive - which is why adding the second of
    anything used to be reported as landed without anything having looked.

    Only the badges are read, not the labels: this answers "how much is in
    there", and the label costs an OCR pass per slot to answer a question
    nobody asked here.
    """
    screen = (frame.shape[1], frame.shape[0])
    total = 0
    for index in range(SLOTS_PER_SIDE):
        if not slot_occupied(frame, side, index):
            continue
        badge = reader.read(badge_box(side, index).scaled(screen).crop(frame)).strip()
        total += quantity_from_badge(badge)
    return total


def badges_readable(frame: np.ndarray, reader, side: str) -> bool:
    """Whether every occupied slot's quantity badge actually read as a number.

    `quantity_from_badge` answers ONE for an unreadable badge, which is the
    right answer for a slot holding a single item and an invisible lie for a
    stack. A caller watching for the offer to GROW needs to know the difference
    between "it did not change" and "I could not tell".
    """
    screen = (frame.shape[1], frame.shape[0])
    for index in range(SLOTS_PER_SIDE):
        if not slot_occupied(frame, side, index):
            continue
        crop = badge_box(side, index).scaled(screen).crop(frame)
        if crop is None:
            return False
        text = reader.read(crop).strip()
        # A single item draws no badge at all, so empty is readable. Anything
        # that is there but holds no digit is not.
        if text and not any(c.isdigit() for c in text):
            return False
    return True


def read_offer(frame: np.ndarray, reader, side: str) -> list[tuple[str, int]]:
    """The (label, quantity) of every occupied slot on one side."""
    screen = (frame.shape[1], frame.shape[0])
    out: list[tuple[str, int]] = []
    for index in range(SLOTS_PER_SIDE):
        if not slot_occupied(frame, side, index):
            continue
        # The box is a hint, not the crop: the plate is found inside it by its
        # own pixels. Measured over 244 real plates, a box 20% too big reads
        # 93% against 99.6% for the found plate, and the found plate holds that
        # 99.6% with the box 8px wrong on every side.
        from screen_trader.plate import crop_for_ocr

        label = reader.read(
            crop_for_ocr(frame, label_box(side, index).scaled(screen))
        ).strip()
        badge = reader.read(badge_box(side, index).scaled(screen).crop(frame)).strip()
        out.append((label, quantity_from_badge(badge)))
    return out


# Plate hue (OpenCV 0-179), measured against rarities known from ItemDetails.
# 575 of 1080 items share a display name, so the label alone identifies half the
# catalogue at best. Value is unusable: the plate has a gradient and status text
# overlays it. No hue at all is the COMMON signal.
RARITY_PLATE_HUE = {
    "LEGENDARY": 179,
    "UNIQUE": 18,
    "RARE": 60,
    "UNCOMMON": 90,
    "ANCIENT": 132,
    "GODLY": 157,
}
RARITY_HUE_TOLERANCE = 12
# Below this saturation a plate has no colour, which is what COMMON looks like.
RARITY_GREY_MAX_SATURATION = 40
# Rarities with no measured plate yet. Reading one of these returns None rather
# than the nearest guess: LEGENDARY sits near GODLY in the wheel, and guessing
# between them picks the wrong item.
RARITY_UNMEASURED = ("VINTAGE", "HALLOWEEN", "CHRISTMAS")


# How much of the label crop is trimmed away before the plate is measured, as a
# FRACTION of the crop - the plate does not fill its box, and the dead rows
# beneath it are dark enough to drag the median to grey. Written as a fraction
# because the box is scaled to the frame: a fixed 4-row trim removed 35% of the
# rows at 800x450 and only 17% at 1600x900, so above the reference size the dead
# rows survived, the median went grey, and every coloured plate read COMMON.
# Measured across six real 1600x900 captures, 13 of 48 plate reads disagreed
# with the same frame at 800x450 - and since rarity is a hard gate, the card was
# then named as whichever same-labelled leg item wore the rarity it misread.
PLATE_TRIM_Y = 4 / LABEL_H
PLATE_TRIM_X = 3 / SLOT_W
# White label glyphs must not count toward the plate's colour. Judged on
# SATURATION, not brightness: text is white (saturation ~0) while the plates it
# sits on are vivid, and the old brightness test threw away the plate instead -
# UNIQUE, ANCIENT and GODLY all peak at 240-255, so their interiors were
# discarded and only the dead background survived to be measured. RARE peaks at
# 200, which is the only reason it never misread.
PLATE_GLYPH_MAX_SATURATION = 60


def plate_colour(frame: np.ndarray, box: Box) -> tuple[int, int] | None:
    """Median (hue, saturation) of a name plate, ignoring its white glyphs.

    ``box`` is in the frame's own pixels, like every other reader here.
    """
    region = box.crop(frame)
    if region.size == 0:
        return None
    trim_y = max(1, round(region.shape[0] * PLATE_TRIM_Y))
    trim_x = max(1, round(region.shape[1] * PLATE_TRIM_X))
    inner = (
        region[trim_y:-trim_y, trim_x:-trim_x]
        if region.shape[0] > 2 * trim_y and region.shape[1] > 2 * trim_x
        else region
    )
    if inner.size == 0:
        return None
    hsv = cv2.cvtColor(inner, cv2.COLOR_BGR2HSV).reshape(-1, 3)
    coloured = hsv[hsv[:, 1] > PLATE_GLYPH_MAX_SATURATION]
    if len(coloured) == 0:
        # Nothing on the plate is saturated, so it really is a grey one.
        coloured = hsv
    hue = int(np.median(coloured[:, 0]))
    saturation = int(np.median(coloured[:, 1]))
    return hue, saturation


def rarity_from_plate(frame: np.ndarray, box: Box) -> str | None:
    """Rarity of the item whose plate is at ``box``, or None if unreadable.

    None means "do not know", never "probably X" — the caller must treat it as
    a refusal to identify rather than a default.
    """
    colour = plate_colour(frame, box)
    if colour is None:
        return None
    hue, saturation = colour
    if saturation <= RARITY_GREY_MAX_SATURATION:
        return "COMMON"
    for rarity, reference in RARITY_PLATE_HUE.items():
        if _hue_distance(hue, reference) <= RARITY_HUE_TOLERANCE:
            return rarity
    return None


def _hue_distance(a: int, b: int) -> int:
    """Distance on the hue circle. LEGENDARY sits at 179, next to 0."""
    gap = abs(a - b)
    return min(gap, 180 - gap)
