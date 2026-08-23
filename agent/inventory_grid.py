"""Inventory grid: card geometry, scroll position, and the scan order.

Measured off a live 800x450 trade window. The grid is the only way to add an
item: the in-trade search cannot add multiple quantities, so an item is found by
scrolling and reading cards.

Two properties make that cheap rather than a linear scan of 1080 items:

- the grid is sorted by rarity, and every expected item's rarity is known from
  ItemDetails, so a scan can stop once it has passed the target's band.
- a scrollbar sits right of the grid, so scroll position and end-of-list are
  observable instead of inferred from "nothing changed".

The top row is clipped by the viewport, so only fully visible rows are read.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from agent.trade_window import Box, rarity_from_plate

# Re-measured on a live 800x450 trade window: the coloured name plates sit at
# y266 and y351 (pitch 85) with columns at x128/194/260/326, which puts the card
# artwork at y207-266 and y292-351. A tap at the centre of the first row,
# (291,236), was confirmed live to add the item under it.
COLUMNS_X = (57, 140, 224, 307)
CARD_W = 78
CARD_H = 74
ROW_PITCH = 107
# First row whose card is fully inside the viewport.
FIRST_FULL_ROW_Y = 201
VISIBLE_ROWS = 2

# The plate itself is y266-280, but OCR is not given the plate — it is given a
# box padded past the glyphs. A crop tight to the text clips it and RapidOCR
# fragments the word: at 14px "Frostflame" read as "FrosS" and "Luger" as
# "LgBer", the same failure trade_window.py records for its own slot labels,
# which is why that module uses 18 rather than the 13 its text occupies.
LABEL_GAP = -3
LABEL_H = 25
BADGE_W = 30
BADGE_H = 18

# Scrollbar track, right of the grid. The thumb is markedly brighter than it.
SCROLLBAR_BOX = Box(390, 181, 10, 258)
THUMB_BRIGHTNESS_MARGIN = 12

# A scroll gesture drags inside the grid itself, not on the scrollbar.
# The duration matters as much as the distance: at 300ms this is a FLING, and
# momentum carried the grid from scroll fraction 0.19 straight to 0.99 in one
# gesture, skipping every row between and making a present item look absent.
# A slow drag moves only as far as the finger does.
SCROLL_X = 223
SCROLL_FROM_Y = 370
SCROLL_TO_Y = 263
SCROLL_DURATION_MS = 900


def _edge_tolerance(track_span: int) -> int:
    """Thumb edges are a few px fuzzy, so ends are judged proportionally."""
    return max(2, round(track_span * 0.03))


class GridReadError(Exception):
    """The grid could not be read well enough to act on."""


@dataclass(frozen=True)
class ScrollPosition:
    """Where the grid is scrolled to, read off the scrollbar thumb."""

    fraction: float
    at_top: bool
    at_bottom: bool
    thumb_span: int
    track_span: int

    @property
    def fully_visible(self) -> bool:
        """True when the whole list fits and no scrolling is needed."""
        return self.at_top and self.at_bottom


def card_box(row: int, column: int) -> Box:
    if not 0 <= column < len(COLUMNS_X):
        raise IndexError(f"column {column} outside 0..{len(COLUMNS_X) - 1}")
    if not 0 <= row < VISIBLE_ROWS:
        raise IndexError(f"row {row} outside 0..{VISIBLE_ROWS - 1}")
    return Box(COLUMNS_X[column], FIRST_FULL_ROW_Y + row * ROW_PITCH, CARD_W, CARD_H)


def card_label_box(row: int, column: int) -> Box:
    card = card_box(row, column)
    return Box(card.x, card.y + CARD_H + LABEL_GAP, CARD_W, LABEL_H)


def card_badge_box(row: int, column: int) -> Box:
    """Owned quantity, top-right of the card. Absent badge means one owned."""
    card = card_box(row, column)
    return Box(card.x + CARD_W - BADGE_W, card.y + 1, BADGE_W, BADGE_H)


def read_scroll_position(image: np.ndarray) -> ScrollPosition:
    """Locate the scrollbar thumb to derive position and end-of-list."""
    track = SCROLLBAR_BOX.crop(image)
    if track.size == 0:
        raise GridReadError("scrollbar track is outside the frame")

    grey = track.mean(axis=2) if track.ndim == 3 else track
    per_row = grey.mean(axis=1)
    threshold = per_row.mean() + THUMB_BRIGHTNESS_MARGIN
    lit = np.where(per_row > threshold)[0]
    if lit.size == 0:
        # No thumb brighter than the track means the list fits on one screen.
        return ScrollPosition(0.0, True, True, len(per_row), len(per_row))

    top, bottom = int(lit.min()), int(lit.max())
    track_span = len(per_row)
    thumb_span = bottom - top + 1
    slack = track_span - thumb_span
    fraction = 0.0 if slack <= 0 else top / slack
    return ScrollPosition(
        fraction=fraction,
        at_top=top <= _edge_tolerance(track_span),
        at_bottom=bottom >= track_span - 1 - _edge_tolerance(track_span),
        thumb_span=thumb_span,
        track_span=track_span,
    )


def scroll_up_gesture(screen: tuple[int, int]) -> tuple[int, int, int, int, int]:
    """Swipe that moves the grid back toward the top."""
    start = Box(SCROLL_X, SCROLL_TO_Y, 0, 0).scaled(screen)
    end = Box(SCROLL_X, SCROLL_FROM_Y, 0, 0).scaled(screen)
    return (start.x, start.y, end.x, end.y, SCROLL_DURATION_MS)


def grid_signature(frame: np.ndarray) -> bytes:
    """A cheap fingerprint of the grid area, for telling movement from stillness.

    Used instead of the scrollbar: the thumb reader was measured reporting
    fraction 0.19 then 0.99 across a gesture during which not one pixel of the
    screen changed, so neither at_top nor at_bottom can be trusted.
    """
    import cv2

    region = frame[
        GRID_VIEWPORT_TOP:GRID_VIEWPORT_BOTTOM,
        COLUMNS_X[0] : COLUMNS_X[-1] + CARD_W,
    ]
    if region.size == 0:
        return b""
    small = cv2.resize(cv2.cvtColor(region, cv2.COLOR_BGR2GRAY), (16, 16))
    return (small // 16).astype(np.uint8).tobytes()


def scroll_to_top(driver, *, clock=None, max_scrolls: int = 20) -> None:
    """Rewind the grid so a scan starts where the list does.

    Stops when the grid stops moving. The previous version waited for the
    scrollbar to report at_top, which it never did, so every call burned all 40
    swipes — 52 seconds of a 58 second add.
    """
    from agent.clock import SystemClock

    clock = clock or SystemClock()
    swipe = getattr(driver, "swipe", None)
    if swipe is None:
        raise GridReadError("driver cannot scroll: no swipe()")

    last = grid_signature(driver.screenshot())
    for _ in range(max_scrolls):
        x0, y0, x1, y1, duration = scroll_up_gesture((800, 450))
        swipe(x0, y0, x1, y1, duration)
        clock.sleep(0.45)
        current = grid_signature(driver.screenshot())
        if current == last:
            return
        last = current


def scroll_gesture(screen: tuple[int, int]) -> tuple[int, int, int, int, int]:
    """Swipe that advances the grid by roughly one row, scaled to ``screen``."""
    start = Box(SCROLL_X, SCROLL_FROM_Y, 0, 0).scaled(screen)
    end = Box(SCROLL_X, SCROLL_TO_Y, 0, 0).scaled(screen)
    return (start.x, start.y, end.x, end.y, SCROLL_DURATION_MS)


# The inventory has two tabs and the selection STICKS between trades: a window
# opened after someone last looked at Pets shows Pets, and a weapons scan then
# reads an empty grid and reports the items missing. Seen exactly that. Tapping
# a tab that is already selected is harmless, so the tab is simply asserted
# rather than detected — the active and inactive tabs differ by 0.03, which is
# too little to threshold reliably.
TAB_POSITIONS = {"weapons": (88, 182), "pets": (155, 182)}


def select_tab(driver, tab: str, *, clock=None, settle_s: float = 0.8) -> None:
    """Put the inventory on ``tab``. Idempotent."""
    from agent.clock import SystemClock

    if tab not in TAB_POSITIONS:
        raise GridReadError(f"unknown inventory tab {tab!r}")
    clock = clock or SystemClock()
    driver.tap(*TAB_POSITIONS[tab])
    clock.sleep(settle_s)


# The first two cards are always Default Knife and Default Gun, which cannot be
# traded, so a positional add starts past them.
FIRST_TRADEABLE_COLUMN = 2


def add_items_by_position(
    driver,
    count: int,
    *,
    clock=None,
    column: int = FIRST_TRADEABLE_COLUMN,
    row: int = 0,
    settle_s: float = 1.2,
) -> list[tuple[int, int]]:
    """Add ``count`` items by tapping the same grid position repeatedly.

    Adding an item REMOVES its card and the grid closes the gap — measured live:
    after Harvester was added from row 0 column 2, Icepiercer slid into that
    exact slot. So the same coordinate yields a different item each time, and
    re-tapping one position is how successive items get added. Computing four
    positions up front and tapping them in turn would instead skip items.

    Each tap is confirmed against the bot's own offer row before the next one,
    so a tap that failed to register stops the run rather than silently
    under-filling the offer.
    """
    from agent.clock import SystemClock
    from agent.trade_window import SLOTS_PER_SIDE, offer_count

    clock = clock or SystemClock()
    if not 1 <= count <= SLOTS_PER_SIDE:
        raise ValueError(f"count must be 1..{SLOTS_PER_SIDE}, got {count}")

    taps: list[tuple[int, int]] = []
    frame = driver.screenshot()
    before = offer_count(frame, "bot")

    for added in range(count):
        card = card_box(row, column)
        x, y = card.x + CARD_W // 2, card.y + CARD_H // 2
        driver.tap(x, y)
        taps.append((x, y))
        clock.sleep(settle_s)

        frame = driver.screenshot()
        now = offer_count(frame, "bot")
        if now != before + added + 1:
            raise GridReadError(
                f"tap {added + 1} of {count} at ({x},{y}) did not add an item: "
                f"bot offer holds {now}, expected {before + added + 1}"
            )
    return taps


def read_visible_cards(frame: np.ndarray, reader) -> list[tuple[int, int, str]]:
    """Every fully visible card as (row_y, column, label text).

    Rows are detected on the frame, not assumed: the grid scrolls continuously,
    so a card sits wherever the scroll left it.
    """
    screen = (frame.shape[1], frame.shape[0])
    cards: list[tuple[int, int, str]] = []
    for row_y in detect_row_ys(frame):
        for column in range(len(COLUMNS_X)):
            cards.append((row_y, column, read_row_label(frame, reader, row_y, column)))
    return cards


def read_row_label(frame: np.ndarray, reader, row_y: int, column: int) -> str:
    """One card's label at a detected row. A single crop, ~20ms."""
    from agent.item_match import looks_like_item_name

    screen = (frame.shape[1], frame.shape[0])
    text = reader.read(row_label_box(row_y, column).scaled(screen).crop(frame)).strip()
    return text if looks_like_item_name(text) else ""


def find_card(frame: np.ndarray, reader, name: str) -> tuple[int, int] | None:
    """Locate a card by item name among the visible rows.

    Resolved through ``item_match``, never by string equality: this UI font
    makes RapidOCR read "Icepiercer" as "lcepiercer" and drop spaces.
    """
    from agent.item_match import normalize, score

    best: tuple[float, int, int] | None = None
    for row in range(VISIBLE_ROWS):
        for column in range(len(COLUMNS_X)):
            text = read_card_label(frame, reader, row, column)
            if not normalize(text):
                continue
            hit = score(text, name)
            if best is None or hit > best[0]:
                best = (hit, row, column)
            # A perfect read is not going to be beaten; stop paying for the rest.
            if hit >= 0.995:
                return (row, column)
    if best is None or best[0] < 0.72:
        return None
    return (best[1], best[2])


def read_card_label(frame: np.ndarray, reader, row: int, column: int) -> str:
    """One card's label. A single crop, so re-checking a card is ~10ms."""
    screen = (frame.shape[1], frame.shape[0])
    return reader.read(card_label_box(row, column).scaled(screen).crop(frame)).strip()


def add_item_by_name(
    driver,
    reader,
    name: str,
    quantity: int = 1,
    *,
    clock=None,
    settle_s: float = 0.45,
    max_scrolls: int = 40,
) -> list[tuple[int, int]]:
    """Add ``quantity`` of ``name``, locating the card as rarely as possible.

    A stack stays put as it is drawn down, so the card only moves when the last
    one leaves it — at which point the grid closes the gap and something else
    slides into that position. Locating once and then re-checking only the card
    just tapped costs one OCR crop per unit instead of eight plus a screenshot,
    and it still refuses to tap a position that is no longer the wanted item.
    """
    from agent.clock import SystemClock
    from agent.item_match import score

    clock = clock or SystemClock()
    taps: list[tuple[int, int]] = []
    position: tuple[int, int] | None = None

    for unit in range(quantity):
        if position is None:
            position = _scroll_to_card(driver, reader, name, clock, max_scrolls)
            if position is None:
                raise GridReadError(
                    f"{name!r} not found in the grid "
                    f"(added {unit} of {quantity} before it ran out)"
                )
        row, column = position
        card = card_box(row, column)
        x, y = card.x + CARD_W // 2, card.y + CARD_H // 2
        driver.tap(x, y)
        taps.append((x, y))
        clock.sleep(settle_s)

        if unit + 1 == quantity:
            break
        # Still the same item under the cursor? One crop decides.
        frame = driver.screenshot()
        if score(read_card_label(frame, reader, row, column), name) < 0.72:
            position = None
    return taps


def _scroll_to_card(driver, reader, name: str, clock, max_scrolls: int):
    """Find ``name``, scrolling from the top until it appears or the list ends."""
    frame = driver.screenshot()
    found = find_card(frame, reader, name)
    if found is not None:
        return found

    for _ in range(max_scrolls):
        position = read_scroll_position(frame)
        if position.at_bottom:
            return None
        x0, y0, x1, y1, duration = scroll_gesture((frame.shape[1], frame.shape[0]))
        swipe = getattr(driver, "swipe", None)
        if swipe is None:
            raise GridReadError("driver cannot scroll: no swipe()")
        swipe(x0, y0, x1, y1, duration)
        clock.sleep(0.5)
        frame = driver.screenshot()
        found = find_card(frame, reader, name)
        if found is not None:
            return found
    return None


# The green "Chroma" chip sits immediately above the name plate, left-aligned,
# and is the ONLY place a card says it is chroma — the label underneath reads
# the base name ("Sweet", not "Chroma Sweet"). Proportions are taken from a
# card screenshot rather than a live frame, so the band is deliberately wide
# and the test is a colour run rather than an exact box.
# UNVALIDATED against a live chroma card in this fleet's grid.
# Measured against a real Chroma Sweet: the chip is a ~13x13 blob, so a loose
# box dilutes it. Scanning a whole inventory, this box reads 0.184 on the chroma
# card and at most 0.014 on every other card; the original 46x28 box read 0.093
# against 0.057, which is not a margin worth betting an item on.
CHROMA_CHIP_DX = 8
CHROMA_CHIP_DY = -20
CHROMA_CHIP_W = 32
CHROMA_CHIP_H = 16
# The chip is a RAINBOW gradient with "Chroma" written on it, so what marks it
# is not a colour but the SPREAD of colours. A green test called Skully chroma
# because its green skull artwork sits in the chip zone. Counting hue bands
# separates them outright: measured across a pets inventory, chroma cards span
# 8-9 of 12 bands and every other card at most 3.
CHROMA_HUE_BUCKETS = 12
CHROMA_MIN_SATURATION = 90
CHROMA_MIN_VALUE = 70
CHROMA_BAND_MIN_SHARE = 0.04
CHROMA_MIN_HUE_BANDS = 6



def add_plan(
    driver,
    reader,
    plan: list,
    *,
    clock=None,
    settle_s: float = 0.22,
    max_scrolls: int = 40,
    tab: str = "weapons",
) -> dict:
    """Add a whole plan in ONE pass down the grid.

    ``settle_s`` is deliberately short. It used to be the only thing standing
    between a tap and the belief it worked, so it had to be generous; now the
    offer itself is checked before this returns, so a tap the UI swallowed is
    caught for certain rather than waited out on the off chance.

    The grid is sorted by rarity then display name, so every planned item is met
    exactly once on a single top-to-bottom walk. Adding item by item instead
    restarts the search for each, re-reading rows already passed and — because
    the search only scrolls forward — silently missing anything above where the
    previous item was found.

    Returns {display_name: added_count}; raises if anything was never seen,
    because a partially filled offer is worse than a refused one.
    """
    from agent.clock import SystemClock
    from agent.trade_plan import best_match, matches

    clock = clock or SystemClock()
    select_tab(driver, tab, clock=clock)
    scroll_to_top(driver, clock=clock)
    outstanding = {item.display_name: item.quantity for item in plan}
    by_name = {item.display_name: item for item in plan}
    added: dict[str, int] = {}
    last_signature = None

    for _ in range(max_scrolls):
        if not outstanding:
            break
        frame = driver.screenshot()
        rows = detect_row_ys(frame)

        for row_y in rows:
            for column in range(len(COLUMNS_X)):
                if not outstanding:
                    break
                label = read_row_label(frame, reader, row_y, column)
                if not label:
                    continue
                chroma = card_is_chroma_at(frame, row_y, column)
                rarity = rarity_from_plate(frame, row_label_box(row_y, column))
                # best_match, not the first that matches: with 575 of 1080
                # items sharing a display name, several plan lines can match one
                # label, and first-past-the-post picks by dict order rather than
                # by which item this card actually is. best_match also refuses a
                # tie outright instead of guessing.
                candidate = best_match(
                    label,
                    [by_name[n] for n in outstanding],
                    card_is_chroma=chroma,
                    card_rarity=rarity,
                )
                if candidate is None:
                    continue
                hit = candidate.display_name
                wanted = outstanding.pop(hit)
                # How many the card holds decides whether it can survive the
                # taps. Taking fewer than are owned cannot exhaust the stack, so
                # the card cannot move, so there is nothing to re-check between
                # taps — which saves a screenshot and an OCR pass per unit. Only
                # a stack being emptied makes the grid reflow.
                owned = read_row_quantity(frame, reader, row_y, column)
                card = row_card_box(row_y, column)
                x, y = card.x + CARD_W // 2, card.y + CARD_H // 2
                may_exhaust = owned <= wanted

                for unit in range(wanted):
                    driver.tap(x, y)
                    clock.sleep(settle_s)
                    added[hit] = added.get(hit, 0) + 1
                    if not may_exhaust or unit + 1 >= wanted:
                        continue
                    frame = driver.screenshot()
                    still = read_row_label(frame, reader, row_y, column)
                    if not matches(
                        still,
                        by_name[hit],
                        card_is_chroma=card_is_chroma_at(frame, row_y, column),
                        card_rarity=rarity_from_plate(
                            frame, row_label_box(row_y, column)
                        ),
                    ):
                        # Stack exhausted; the grid closed the gap.
                        outstanding[hit] = wanted - unit - 1
                        break
                frame = driver.screenshot()

        if not outstanding:
            break
        # End of list is judged on content, not the scrollbar: the thumb reading
        # was measured returning 0.19 -> 0.99 while nothing on screen moved.
        signature = grid_signature(frame)
        if signature == last_signature:
            break
        last_signature = signature
        x0, y0, x1, y1, duration = scroll_gesture((frame.shape[1], frame.shape[0]))
        swipe = getattr(driver, "swipe", None)
        if swipe is None:
            raise GridReadError("driver cannot scroll: no swipe()")
        swipe(x0, y0, x1, y1, duration)
        clock.sleep(0.6)

    if outstanding:
        raise GridReadError(f"never found in the grid: {outstanding}")

    # Every tap was believed to have landed, but "the card changed" is not the
    # same claim as "the item is in the offer". Seen live: add_plan reported
    # adding Sandy and the offer did not contain it, which the trade only caught
    # later because the partner's side is validated before accepting. Check the
    # thing that actually matters, here, where it is still recoverable.
    from agent.item_match import normalize
    from agent.trade_window import read_offer

    in_offer: dict[str, int] = {}
    for label, quantity in read_offer(driver.screenshot(), reader, "bot"):
        in_offer[normalize(label)] = in_offer.get(normalize(label), 0) + quantity
    short = {
        name: count
        for name, count in added.items()
        if in_offer.get(normalize(name), 0) < count
    }
    if short:
        raise GridReadError(
            f"tapped but not in the offer: {short} (offer holds {in_offer})"
        )
    return added


# A plate is a horizontal bar the width of a card. Most carry a rarity colour,
# but a common item's is grey ("Default Knife" measured 0.0 saturation), so rows
# are found from the coloured ones and the rest are extrapolated on the pitch.
# The scrolling viewport: below the Weapons/Pets tabs, down to the panel floor.
GRID_VIEWPORT_TOP = 189
GRID_VIEWPORT_BOTTOM = 447
# A card must be at least this visible to be worth tapping; a row peeking under
# the tab bar can have a readable plate while its card centre lands on the tabs.
MIN_VISIBLE_CARD_FRACTION = 0.6

PLATE_MIN_W = 60
PLATE_MAX_W = 96
PLATE_MIN_H = 12
PLATE_MAX_H = 26
ROW_CLUSTER_TOLERANCE = 8


def detect_row_ys(frame: np.ndarray) -> list[int]:
    """Y of every card row's name plate, read off the frame.

    The grid scrolls continuously, so rows do not sit at fixed offsets: the same
    inventory was seen with plates at y272/379 and later at y218/325/433. Any
    constant row position is therefore only right at one scroll position, which
    is how a scan came back with 'X' for a card that was plainly on screen.
    """
    import cv2

    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    mask = cv2.inRange(hsv, np.array([0, 120, 90]), np.array([180, 255, 255]))
    count, _labels, stats, _c = cv2.connectedComponentsWithStats(mask, 8)

    grid_right = COLUMNS_X[-1] + CARD_W + 12
    ys: list[int] = []
    for x, y, w, h, _area in stats[1:]:
        if PLATE_MIN_W <= w <= PLATE_MAX_W and PLATE_MIN_H <= h <= PLATE_MAX_H and x < grid_right:
            ys.append(int(y))
    if not ys:
        return []

    rows: list[int] = []
    for y in sorted(ys):
        if not rows or y - rows[-1] > ROW_CLUSTER_TOLERANCE:
            rows.append(y)

    # Fill in rows whose items are all grey (a common item's plate carries no
    # colour, so such a row leaves no mark on the mask).
    filled = set(rows)
    for base in list(rows):
        for step in range(-4, 5):
            candidate = base + step * ROW_PITCH
            if all(abs(candidate - r) > ROW_CLUSTER_TOLERANCE for r in filled):
                filled.add(candidate)

    usable = []
    for y in sorted(filled):
        plate_bottom = y + LABEL_GAP + LABEL_H
        card_top = y - CARD_H
        visible = (y - max(card_top, GRID_VIEWPORT_TOP)) / CARD_H
        if (
            plate_bottom <= GRID_VIEWPORT_BOTTOM
            and visible >= MIN_VISIBLE_CARD_FRACTION
        ):
            usable.append(y)
    return usable


def row_label_box(row_y: int, column: int) -> Box:
    """Label crop for a detected row, padded the way OCR needs."""
    return Box(COLUMNS_X[column], row_y + LABEL_GAP, CARD_W, LABEL_H)


def row_badge_box(row_y: int, column: int) -> Box:
    """Owned-quantity badge for a detected row, top-right of the card."""
    card = row_card_box(row_y, column)
    return Box(card.x + CARD_W - BADGE_W, card.y + 1, BADGE_W, BADGE_H)


def read_row_quantity(frame: np.ndarray, reader, row_y: int, column: int) -> int:
    """How many of this item the inventory holds. No badge means one."""
    from agent.trade_window import quantity_from_badge

    screen = (frame.shape[1], frame.shape[0])
    text = reader.read(row_badge_box(row_y, column).scaled(screen).crop(frame)).strip()
    return quantity_from_badge(text)


def row_card_box(row_y: int, column: int) -> Box:
    """The card sitting above a detected plate."""
    return Box(COLUMNS_X[column], row_y - CARD_H, CARD_W, CARD_H)


def row_chroma_chip_box(row_y: int, column: int) -> Box:
    """Where the Chroma chip sits on a card, for a detected row."""
    card = row_card_box(row_y, column)
    return Box(card.x + CHROMA_CHIP_DX, row_y + CHROMA_CHIP_DY, CHROMA_CHIP_W, CHROMA_CHIP_H)


def chroma_hue_bands(frame: np.ndarray, row_y: int, column: int) -> int:
    """How many hue bands the chip zone spans. A rainbow spans many, art few."""
    import cv2

    screen = (frame.shape[1], frame.shape[0])
    region = row_chroma_chip_box(row_y, column).scaled(screen).crop(frame)
    if region.size == 0:
        return 0
    hsv = cv2.cvtColor(region, cv2.COLOR_BGR2HSV)
    lit = (hsv[:, :, 1] > CHROMA_MIN_SATURATION) & (hsv[:, :, 2] > CHROMA_MIN_VALUE)
    hues = hsv[:, :, 0][lit]
    if hues.size == 0:
        return 0
    counts, _edges = np.histogram(hues, bins=CHROMA_HUE_BUCKETS, range=(0, 180))
    return int((counts / hues.size >= CHROMA_BAND_MIN_SHARE).sum())


def card_is_chroma_at(frame: np.ndarray, row_y: int, column: int) -> bool:
    """Whether this card carries the rainbow Chroma chip."""
    return chroma_hue_bands(frame, row_y, column) >= CHROMA_MIN_HUE_BANDS
