"""Trade-window geometry and state, measured off a live 800x450 frame at dpi 120.

Every box here was re-measured when the device density moved from ~95 to 120.
That change resized the UI by 1.258x about the screen centre without changing
the render resolution, so nothing scaled from the origin and none of the
previous constants survived. If the density moves again, they all die again —
measure, do not rescale.

All boxes are (x, y, w, h) against the 800x450 render and scale by ratio, the
same way ``hit_targets`` does.

Two things were measured rather than assumed, and both shape the design:

- The status line has NO fixed position. "YOU HAVE ACCEPTED." draws over the
  bot's own offer row, "OTHER PLAYER HAS ACCEPTED." over the partner's. It
  follows whoever accepted, so state is read from the BUTTON label, which does
  sit still.
- That status text overlays the accepting side's item icons. Labels and xN
  badges stay legible, artwork does not, so identification at commit time must
  lean on name + rarity + quantity rather than icon correlation.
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

# xN quantity badge, inset in the slot's top-right. Absent badge means one.
# The glyphs are only ~9x9 px, at the OCR floor, so the box is deliberately
# padded well beyond them: a tight 24x14 crop read 3/8 badges correctly on a
# live frame (it caught the 'x' and dropped the digit), 30x20 read 8/8.
BADGE_W = 38
BADGE_H = 25
# Item name strip, directly under the slot. Also carries the rarity colour.
# 18 px, not the 13 the text occupies: a tight box clips the glyphs and OCR
# then fragments the word ('Dungeon' came back as 'D'+'Lin'+'geon', and
# 'Icepiercer' as four overlapping pieces). At 18 every label reads as one
# detection at 0.96-1.00.
LABEL_GAP = 5
LABEL_H = 23

# The ACCEPT button, measured live. Its three states cannot be told apart by
# template: the grey (nothing to accept) and green (ready) buttons carry the
# same word in the same place, and the green one scored 0.974 against the grey
# one in grayscale — enough to make a bot accept an empty window. Colour
# separates them outright, measured over the three live states:
#   grey/empty 0.000 green fraction, cooldown 0.137, green/ready 0.923.
# Box re-measured at dpi 120; the fractions above were measured at the old
# density and are re-verified against a live ready state before being trusted.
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


# Occupancy is read off the NAME PLATE, not the artwork. An occupied slot always
# has its item name written under it in bright text; an empty one has bare panel,
# which measured max brightness 42-43 on all eight slots. Two rejected
# alternatives, both for reasons seen live:
#   - artwork variance: the mouse cursor resting on an empty slot took it to
#     24.6 std against 0.0-4.1 for the other empties, i.e. a false "occupied".
#   - plate colour: a common item's plate is grey, and "Default Knife" measured
#     0.0 saturation, i.e. a false "empty" on a real item.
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


def read_offer(frame: np.ndarray, reader, side: str) -> list[tuple[str, int]]:
    """The (label, quantity) of every occupied slot on one side."""
    screen = (frame.shape[1], frame.shape[0])
    out: list[tuple[str, int]] = []
    for index in range(SLOTS_PER_SIDE):
        if not slot_occupied(frame, side, index):
            continue
        label = reader.read(label_box(side, index).scaled(screen).crop(frame)).strip()
        badge = reader.read(badge_box(side, index).scaled(screen).crop(frame)).strip()
        out.append((label, quantity_from_badge(badge)))
    return out


# Rarity read off the name plate, measured from live plates whose rarity was
# known from ItemDetails. This matters for correctness, not just ordering:
# 575 of 1080 items share a display name with another item, so the OCR'd label
# alone cannot identify half the catalogue. "Bat" is two items, one GODLY and
# one LEGENDARY; the plate colour is what separates them.
#
# Hue is the reliable channel (OpenCV 0-179). Value varies with the plate's
# gradient and the status text that can overlay it, so it is not used.
# Grey plates carry no hue at all, which is itself the COMMON signal.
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


def plate_colour(frame: np.ndarray, box: Box) -> tuple[int, int] | None:
    """Median (hue, saturation) of a name plate, ignoring its white glyphs."""
    region = box.scaled((frame.shape[1], frame.shape[0])).crop(frame)
    if region.size == 0:
        return None
    inner = region[4:-4, 3:-3] if region.shape[0] > 8 and region.shape[1] > 6 else region
    if inner.size == 0:
        return None
    pixels = inner.reshape(-1, 3)
    coloured = pixels[pixels.max(axis=1) < 230]
    if len(coloured) == 0:
        coloured = pixels
    bgr = np.median(coloured, axis=0).astype(np.uint8)
    hsv = cv2.cvtColor(np.uint8([[bgr]]), cv2.COLOR_BGR2HSV)[0][0]
    return int(hsv[0]), int(hsv[1])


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
