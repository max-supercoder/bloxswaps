"""Inventory grid: card geometry, scroll position, and the scan order.

Measured off a live 800x450 trade window. The grid is the only way to add an
item: the in-trade search cannot add multiple quantities, so an item is found by
scrolling and reading cards.

The grid is sorted by rarity then name, so ``add_plan`` walks it once in that
order and meets every wanted item without ever scrolling back.

End of list is judged on the grid's own pixels, not on the scrollbar. The thumb
is reliable enough to GRAB, which is how the rewind works, but not to derive a
position from: the reader that tried scored 0.19 then 0.99 across a gesture in
which no pixel changed.

The top row is clipped by the viewport, so only fully visible rows are read.
"""

from __future__ import annotations

import logging
import os
from enum import Enum

import numpy as np

from screen_trader.trade_window import (
    CHROMA_MIN_HUE_BANDS,
    SEARCH_BOX,
    Box,
    chroma_chip_box,
    hue_band_count,
    rarity_from_plate,
)

# Measured on a live 800x450 trade window; a tap at a card's centre adds it.
COLUMNS_X = (57, 140, 224, 307)
CARD_W = 78
CARD_H = 74
ROW_PITCH = 107
# First row whose card is fully inside the viewport.
FIRST_FULL_ROW_Y = 201
VISIBLE_ROWS = 2

# Padded past the plate: a crop tight to the text makes RapidOCR fragment the
# word ("Frostflame" read as "FrosS" at 14px).
LABEL_GAP = -3
LABEL_H = 25
BADGE_W = 30
BADGE_H = 18

# The scrollbar at x 390..400 is decorative. A drag was tried at every x from
# 391 to 403 with the thumb parked at the bottom of its track: it never moved,
# and neither did the list. Scrolling is only ever done by dragging the grid.

# Every gesture stays inside the grid viewport. The old ones started at y=263
# and so anything longer than 187px ran off the bottom of an 800x450 screen and
# was silently clamped: 230px and 300px drags moved the list the same distance.
SCROLL_X = 223
SCROLL_TOP_Y = 200

# Measured on a live grid: the list moves 0.262 of a track unit per pixel of
# finger, exactly linear from 107px to 160px, and one row of items is 28 track
# units. So a drag of ROW_PITCH advances one row, which is what the old 107px
# gesture did.
#
# Deliberately under two rows even though two are on screen and both are read:
# under-travel merely re-reads a row, over-travel walks past one and reports an
# item the bot owns as missing.
SCROLL_STEP_ROWS = 1.8
SCROLL_STEP_PX = round(ROW_PITCH * SCROLL_STEP_ROWS)
SCROLL_DURATION_MS = 600

# Nothing to read on the way past, so the rewind takes the longest drag the
# viewport allows, fires several back to back without looking, and only then
# checks. One drag moves ~63 track units of a 199-unit range, so three cover
# the list from anywhere; checking between them costs a screenshot and a settle
# each and was most of the 5.5s a full rewind measured.
REWIND_PX = 240
REWIND_BATCH = 3
REWIND_DURATION_MS = 400
# Longer than a mid-list settle on purpose. A batch that reaches the top drives
# the remainder of its travel into the elastic boundary, and the spring-back was
# measured still moving at 0.3s: the first scan then read nothing and the walk
# reported an item the bot owns as missing.
REWIND_SETTLE_S = 0.6

# Measured settled within 0.15s of the gesture ending, at every duration from
# 400ms to 900ms, with no overscroll bounce at any of them.
SCROLL_SETTLE_S = 0.3

logger = logging.getLogger(__name__)

# How closely an offer slot's label has to read like the item that was tapped.
# The same 0.72 the rest of the agent uses for OCR'd names. This compares one
# OCR read against another, not a card against the catalogue, so it is checking
# that the tap landed - not deciding what the item is.
OFFER_LABEL_MATCH = 0.72


def _edge_tolerance(track_span: int) -> int:
    """Thumb edges are a few px fuzzy, so ends are judged proportionally."""
    return max(2, round(track_span * 0.03))


class GridReadError(Exception):
    """The grid could not be read well enough to act on."""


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


def scroll_up_gesture(screen: tuple[int, int]) -> tuple[int, int, int, int, int]:
    """Swipe that moves the grid back toward the top of the list."""
    start = Box(SCROLL_X, SCROLL_TOP_Y, 0, 0).scaled(screen)
    end = Box(SCROLL_X, SCROLL_TOP_Y + REWIND_PX, 0, 0).scaled(screen)
    return (start.x, start.y, end.x, end.y, SCROLL_DURATION_MS)


def grid_signature(frame: np.ndarray) -> bytes:
    """A cheap fingerprint of the grid area, for telling movement from stillness.

    Compares equal only when no NEW frame has been rendered, which is not the
    same as the grid having stopped. Safe here because the samples either side
    are a whole gesture apart; anything sampling faster than the emulator's
    30fps would read a dropped frame as stillness.
    """
    import cv2

    scale, dx, dy = row_placement(frame)
    region = frame[
        round(GRID_VIEWPORT_TOP * scale + dy) : round(GRID_VIEWPORT_BOTTOM * scale + dy),
        round(COLUMNS_X[0] * scale + dx) : round((COLUMNS_X[-1] + CARD_W) * scale + dx),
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
    from screen_trader.clock import SystemClock

    clock = clock or SystemClock()
    swipe = getattr(driver, "swipe", None)
    if swipe is None:
        raise GridReadError("driver cannot scroll: no swipe()")

    last = grid_signature(driver.screenshot())
    for _ in range(max_scrolls):
        x0, y0, x1, y1, _duration = scroll_up_gesture((800, 450))
        for _ in range(REWIND_BATCH):
            swipe(x0, y0, x1, y1, REWIND_DURATION_MS)
        clock.sleep(REWIND_SETTLE_S)
        current = grid_signature(driver.screenshot())
        # Unchanged across a whole batch means the list could not move: it is
        # at the top. Safe to read as stillness because the samples are a batch
        # apart, far longer than a dropped frame.
        if current == last:
            return
        last = current


def scroll_gesture(screen: tuple[int, int]) -> tuple[int, int, int, int, int]:
    """Swipe that advances the grid by ``SCROLL_STEP_ROWS``, scaled to ``screen``."""
    start = Box(SCROLL_X, SCROLL_TOP_Y + SCROLL_STEP_PX, 0, 0).scaled(screen)
    end = Box(SCROLL_X, SCROLL_TOP_Y, 0, 0).scaled(screen)
    return (start.x, start.y, end.x, end.y, SCROLL_DURATION_MS)


# The tab selection STICKS between trades, so a weapons scan after someone left
# it on Pets reads an empty grid. Asserted rather than detected: re-tapping the
# selected tab is harmless, and active and inactive differ by only 0.03.
TAB_POSITIONS = {"weapons": (88, 182), "pets": (155, 182)}
# Which tab an item's catalogue type is filed under. Guns, Knives and Misc share
# the weapons tab; Pets have their own, and a leg holding one has to switch to
# it or the walk meets every card on the wrong tab and reports the item missing.
TAB_FOR_CATEGORY = {"pet": "pets"}


def tab_for(category: str, default: str = "weapons") -> str:
    """The inventory tab holding an item of this catalogue type."""
    return TAB_FOR_CATEGORY.get((category or "").strip().lower(), default)


def select_tab(driver, tab: str, *, clock=None, settle_s: float = 0.8) -> None:
    """Put the inventory on ``tab``. Idempotent."""
    from screen_trader.clock import SystemClock

    if tab not in TAB_POSITIONS:
        raise GridReadError(f"unknown inventory tab {tab!r}")
    clock = clock or SystemClock()
    driver.tap(*window_point(driver.screenshot(), *TAB_POSITIONS[tab]))
    clock.sleep(settle_s)


# The first two cards are always Default Knife and Default Gun, which cannot be
# traded, so a positional add starts past them.
FIRST_TRADEABLE_COLUMN = 2


def row_placement(frame: np.ndarray) -> tuple[float, int, int]:
    """Scale and origin the grid is drawn at in THIS frame.

    ``row_y`` values come from ``detect_row_ys`` scanning the frame, so they are
    already in its coordinates, but ``COLUMNS_X`` and ``CARD_W`` are reference
    constants. Using them raw means the row is measured and the column assumed;
    scaling the whole box instead moves ``row_y`` a second time. Both are wrong
    off the reference size and identical on it, which is why neither showed up
    until the emulator moved to another density.

    Taken from the window itself, so it carries the window offset too. Falls
    back to the reference scale when no window can be located: a grid with no
    trade window around it is not a case this can improve.
    """
    from screen_trader.window_geometry import WindowNotFound, detect

    try:
        layout = detect(frame)
    except WindowNotFound:
        return 1.0, 0, 0
    return layout.scale, layout.dx, layout.dy


def window_point(frame: np.ndarray, x: int, y: int) -> tuple[int, int]:
    """A reference-space tap point placed where this frame draws it.

    Tabs and the search field were tapped at their reference coordinates, which
    is only right when the window happens to be drawn at reference size. At any
    other density the tap lands outside the field and the filter never applies -
    seen live as a search that typed into nothing and left the grid unchanged.
    """
    scale, dx, dy = row_placement(frame)
    return (round(x * scale + dx), round(y * scale + dy))


def _row_box(
    frame: np.ndarray, row_y: int, column: int, dy: int, width: int, height: int
) -> Box:
    """A reference-sized box placed on a detected row, in frame coordinates."""
    scale, dx, _dy = row_placement(frame)
    return Box(
        round(COLUMNS_X[column] * scale + dx),
        row_y + round(dy * scale),
        max(1, round(width * scale)),
        max(1, round(height * scale)),
    )


def card_for_artwork(crop: np.ndarray) -> np.ndarray:
    """A card crop at the size the artwork gates were measured against.

    MIN_FIT and MIN_MARGIN were read off 78x74 grid cards. A host drawing the
    grid larger hands over a bigger crop, and the same card then fits its own
    render several points lower - the reference is resampled to a different size
    and the fine detail aliases differently. Measured on the four Eternals at
    1200x675, every card against its OWN render:

        card          as captured (116x110)   at 78x74
        Eternal       0.656  under the floor  0.780
        Eternal II    0.677  under the floor  0.822
        Eternal III   0.710                   0.824
        Eternal IV    0.797                   0.870

    The ranking was right in both columns - each card's best match was itself -
    so nothing was misread. Two of the four simply could not clear a floor that
    was never measured at their size, and the bot refused items it had
    correctly identified.
    """
    height, width = crop.shape[:2]
    if (width, height) == (CARD_W, CARD_H) or crop.size == 0:
        return crop
    import cv2

    interp = cv2.INTER_AREA if width > CARD_W else cv2.INTER_CUBIC
    return cv2.resize(crop, (CARD_W, CARD_H), interpolation=interp)


def card_box_on(frame: np.ndarray, row_y: int, column: int) -> Box:
    """The card above a detected plate, at the scale this frame draws the UI.

    Measured live before this existed: `tap_did_not_land` three times on an item
    the artwork search had already found at margin 0.316, because at the smaller
    layout the grid starts at x=128 rather than 57 and the tap fell in the gap
    between two cards.
    """
    return row_card_box(frame, row_y, column)


def read_row_label(frame: np.ndarray, reader, row_y: int, column: int) -> str:
    """One card's label at a detected row. A single crop, ~20ms.

    This is the ONE place a plate is known to hold an item name, so it is the
    one place a closed-vocabulary resolver may answer. A reader that offers
    `resolve_label` gets asked for the item; anything else is read as text.
    """
    from screen_trader.item_match import looks_like_item_name
    from screen_trader.plate import crop_for_ocr

    label = row_label_box(frame, row_y, column)
    resolve = getattr(reader, "resolve_label", None)
    if resolve is not None:
        # The WHOLE plate, not `crop_for_ocr`'s tight crop. The reader wants the
        # glyphs isolated; the templates were calibrated on the plate as the
        # screen draws it, and they need the backdrop to find the ink and the
        # full width to tell a long name from a short one. Measured on the four
        # real Eternals: whole plate 0.869-0.889 and 4/4, the tight crop
        # 0.387-0.484 and every one of them read as `Eternal`.
        card = row_card_box(frame, row_y, column)
        text = resolve(
            frame[label.y : label.y + label.h, label.x : label.x + label.w],
            icon_crop=frame[card.y : card.y + card.h, card.x : card.x + card.w],
        ).strip()
    else:
        text = reader.read(crop_for_ocr(frame, label)).strip()
    return text if looks_like_item_name(text) else ""


# The in-grid search field. Typing filters the grid to matching cards, which
# reaches any item in about a second where a walk to the far end takes ten.
SEARCH_XY = (SEARCH_BOX[0] + SEARCH_BOX[2] // 2, SEARCH_BOX[1] + SEARCH_BOX[3] // 2)
# The field KEEPS its text between operations: typing into a dirty field made
# "RainbowRainbow" and returned nothing. Longest display name is well under this.
SEARCH_CLEAR_PRESSES = 28
# How many times a search is retyped when the window wipes it out from under
# us. The partner changing their offer re-renders the grid and clears the
# field, and giving up on the first empty result sent the bot scrolling the
# whole inventory for a card the filter would have shown immediately.
SEARCH_ATTEMPTS = 3
# How many times the whole locate-and-tap is repeated when the tap misses.
# Measured live: a partner adding an item mid-search reflowed the grid, three
# taps hit the wrong row, and the leg then walked the entire inventory to reach
# the same card - 17 seconds to do what a second search does in about one.
LOCATE_ATTEMPTS = 3

class Search(Enum):
    """What a search attempt came to.

    An enum rather than a string or a bool on purpose: every one of these is
    truthy, so `if not add_one_by_search(...)` would read NOT_FOUND as success
    and quietly count an item that was never added. Callers have to say which
    outcome they mean.
    """

    ADDED = "added"
    #: The card was located and the tap did not land, so the grid moved under
    #: it. Internal to add_one_by_search, which searches again rather than
    #: retrying a coordinate that now points at a different card; it is never
    #: returned to a caller.
    MISSED = "missed"
    #: The filter could not reach the item. Walking the grid is worth its cost.
    NOT_FOUND = "not_found"
    #: The filter found several and the artwork could not choose between them.
    #: Walking shows those same cards and asks that same question.
    AMBIGUOUS = "ambiguous"
SEARCH_SETTLE_S = 0.35
# How long a typed filter has to change the grid before the search is treated as
# not having been applied at all: 26 looks at 0.06s, about 1.6s. Counted rather
# than clocked, so it terminates whatever the clock does. Generous, because it
# costs nothing when the grid answers at once - which it usually does in about
# 200ms.
SEARCH_APPLY_TRIES = 26
SEARCH_POLL_S = 0.06
# Results land in the first rows; anything past them is not a filtered result.
SEARCH_MAX_RESULT_ROWS = 2
ADB_PATH = os.environ.get("MM2_ADB", "D:/MuMuPlayerGlobal/nx_main/adb.exe")


def _shell(driver, *args) -> None:
    """adb shell, for the one thing no driver exposes: typing."""
    import subprocess

    # Not every driver carries the serial in the same place, and a wrong one
    # would type into another emulator.
    serial = getattr(driver, "serial", None) or getattr(
        getattr(driver, "config", None), "serial", None
    )
    if not serial:
        raise GridReadError("driver exposes no serial; cannot type")
    subprocess.run(
        [ADB_PATH, "-s", serial, "shell", *args],
        capture_output=True,
        timeout=20,
    )


def type_search(driver, text: str, *, clock) -> bool:
    """Focus the field, wipe it, type ``text``, and wait for the grid to answer.

    Returns whether the grid actually changed, which is the only honest reading
    of "the filter is in effect". Reading the FIELD back to confirm is
    deliberately not done: at this size OCR renders "Harvester" as "Hanvestel"
    and "Default" as "Defaut", identically at every typing speed, so a read-back
    would reject correct input.

    Waited out rather than slept through. MEASURED on the tape: a search typed
    the instant a trade window opened was read four times in a row against a
    grid that had not painted yet, came back empty each time, and the leg fell
    through to a full-inventory walk - while the very next frames showed the
    three cards it had been looking for. A fixed settle is a guess about how
    busy the emulator is; the grid changing is the event itself.
    """
    driver.tap(*window_point(driver.screenshot(), *SEARCH_XY))
    clock.sleep(0.25)
    _shell(driver, "input", "keyevent", "KEYCODE_MOVE_END")
    _shell(driver, "input", "keyevent", *(["KEYCODE_DEL"] * SEARCH_CLEAR_PRESSES))
    clock.sleep(0.15)
    # AFTER the wipe, not before it. Clearing a previous search repaints the
    # grid back to the whole inventory, and that repaint satisfies "the grid
    # changed" all by itself - so the wait below could return "the filter is in
    # effect" while the grid shows everything and the typed text has not landed.
    before = grid_signature(driver.screenshot())
    _shell(driver, "input", "text", text.replace(" ", "%s"))

    # Changed is not the same as finished. The grid repaints over several
    # frames, and reading it on the first frame that differs catches it
    # mid-flight - measured, that returned the PREVIOUS result set and a card
    # that had already been taken into the offer was tapped again. So it waits
    # for the grid to move and then to hold still.
    changed = False
    last = None
    for _ in range(SEARCH_APPLY_TRIES):
        clock.sleep(SEARCH_POLL_S)
        now = grid_signature(driver.screenshot())
        if not changed:
            if now != before:
                changed, last = True, now
            continue
        if now == last:
            return True
        last = now
    return changed


def _cell_still_holds(frame, reader, row_y: int, column: int, want) -> bool:
    """Whether ``(row_y, column)`` on THIS frame is still ``want``.

    The same gate `search_candidates` used to choose the cell, run once more
    against the frame the tap is about to be aimed at.
    """
    from screen_trader.trade_plan import matches

    label = read_row_label(frame, reader, row_y, column)
    if not label:
        return False
    return matches(
        label,
        want,
        card_is_chroma=card_is_chroma_at(frame, row_y, column),
        card_rarity=rarity_from_plate(frame, row_label_box(frame, row_y, column)),
    )


def search_candidates(driver, reader, want) -> list[tuple[int, int]]:
    """Every card the filter left that could be ``want``, as (row_y, column).

    Filtering is a SUBSTRING match: "Ice" returns Icebreaker, Icepiercer,
    Icecream and Iceflake. The results are a shortlist, never an answer, so each
    goes through the same name/rarity/chroma gate the walk uses.
    """
    from screen_trader.reading import explains
    from screen_trader.trade_plan import matches

    frame = driver.screenshot()
    read = []
    for row_y in detect_row_ys(frame)[:SEARCH_MAX_RESULT_ROWS]:
        for column in range(len(COLUMNS_X)):
            label = read_row_label(frame, reader, row_y, column)
            if not label:
                continue
            if matches(
                label,
                want,
                card_is_chroma=card_is_chroma_at(frame, row_y, column),
                card_rarity=rarity_from_plate(
                    frame, row_label_box(frame, row_y, column)
                ),
            ):
                read.append((row_y, column, label))

    # `matches` scores similarity, which is symmetric and therefore cannot tell
    # a card apart from a LONGER name containing it. Searching "Eternal"
    # returned all four Eternals as candidates for plain `Eternal`, because
    # "Eternal II" scores 0.875 against it and "Eternal m" scores 0.933 - four
    # survivors is an ambiguity, so the leg refused an item that was on screen.
    #
    # Asking instead whether `want` could have PRODUCED each reading is
    # directional and settles it: `Eternal` cannot produce "Eternal II".
    # Applied only when it actually narrows, so a card whose read is damaged in
    # a way screen_trader/reading.py does not model still reaches the artwork rather
    # than vanishing from the grid.
    explained = [
        (row_y, column)
        for row_y, column, label in read
        if explains(want.display_name, label)
    ]
    hits = explained if explained else [(row_y, column) for row_y, column, _ in read]

    # Every hit is ranked, not just contested ones. Skipping the picture when the
    # text matched exactly ONE card is the same mistake in a smaller costume:
    # measured, a grid holding a single `Summer_Stickers_K_2023` was tapped
    # straight into the offer for a `Stickers_G_2024` line, because both cards
    # print "Stickers" on a grey COMMON plate and nothing else was consulted.
    # The tap also emptied that plan line, so the walk that would have found the
    # right card never ran and the leg died holding a Knife it was never owed.
    if not hits:
        return hits
    return _artwork_filter(frame, hits, want)


def _looks_like_itself_filter(frame, hits: list, want) -> list:
    """Of ``hits``, the cards whose picture is at least plausibly ``want``.

    Used where the item has no rivals to be ranked against, so there is no
    forced choice to make - just a floor the card has to clear on its own
    render. A card that cannot clear it was named by its text alone and the
    text has already been shown to be the weakest evidence on the screen.
    """
    from screen_trader.artwork import MIN_FIT, reference, similarity

    render = reference(want.image)
    if render is None:
        # No render fetched. Refusing here would strand the item over a network
        # failure, which is not the same as evidence against the card.
        return hits

    kept = []
    for row_y, column in hits:
        box = row_card_box(frame, row_y, column)
        crop = card_for_artwork(frame[box.y : box.y + box.h, box.x : box.x + box.w])
        fit = similarity(crop, render, (BADGE_W, BADGE_H))
        if fit >= MIN_FIT:
            kept.append((row_y, column))
        else:
            logger.info(
                "search_unlike_itself item=%s row=%d col=%d fit=%.3f floor=%.2f",
                want.display_name,
                row_y,
                column,
                fit,
                MIN_FIT,
            )
    return kept


def _artwork_filter(frame, hits: list, want) -> list:
    """Of several cards that read the same, the ones the picture says are ``want``.

    The written gates cannot separate a bot holding Stickers_G_2024,
    Stickers_G_2025 and Summer_Stickers_K_2023: same name, same COMMON plate, no
    chroma chip. Refusing there was safe but sent every one of them down a grid
    walk that then ate the trade's whole timeout.

    Each card is ranked against the wanted item AND its lookalikes, and kept
    only if the wanted item wins outright. Ranking is inside that supplied set,
    never open-set.
    """
    from screen_trader.artwork import forced_choice

    class _Rival:
        def __init__(self, name, image):
            self.in_game_name = name
            self.image = image

    rivals = [
        _Rival(str(row.get("itemDetailsId", "?")), str(row.get("image", "")))
        for row in want.lookalikes
        if row.get("image")
    ]
    if not rivals:
        # Nothing in the catalogue is KNOWN to read like this item. That is not
        # the same as nothing being able to: the rival table is a model of how
        # names misread, and a model is never complete. Treating "no listed
        # lookalike" as "definitely safe" is how a card nobody looked at reached
        # the offer - the leg that owed an `Eyeball`, which has no rival entry,
        # tapped a `Fire Bear` and no picture was ever consulted.
        #
        # So the card still has to look like the thing it claims to be. This is
        # a floor, not a ranking: there is nothing to rank against, and the item
        # only has to clear MIN_FIT on its own render.
        if not want.image:
            return hits
        return _looks_like_itself_filter(frame, hits, want)
    if not want.image:
        # There ARE items that read identically and no picture to separate them.
        # Handing the hits back unfiltered here said "all of these are fine",
        # which is the opposite of what is known: none of them can be shown to
        # be the right one. Refuse and let the walk try.
        logger.info(
            "search_no_artwork item=%s rivals=%d candidates=%d",
            want.display_name,
            len(rivals),
            len(hits),
        )
        return []

    me = _Rival(want.display_name, want.image)
    kept = []
    for row_y, column in hits:
        box = row_card_box(frame, row_y, column)
        crop = card_for_artwork(frame[box.y : box.y + box.h, box.x : box.x + box.w])
        winner, margin, reason = forced_choice(crop, [me, *rivals], (BADGE_W, BADGE_H))
        if winner is None:
            logger.info(
                "search_artwork_undecided item=%s row %d col %d reason=%s",
                want.display_name,
                row_y,
                column,
                reason,
            )
        if winner is me:
            kept.append((row_y, column))
            logger.info(
                "search_artwork_kept item=%s at row %d col %d margin=%.3f",
                want.display_name,
                row_y,
                column,
                margin,
            )
    return kept


def add_one_by_search(
    driver, reader, want, *, clock, expect_new_slot: bool = True
) -> Search:
    """Add one of ``want`` via the search field, and say what happened.

    Refuses on more than one surviving candidate rather than choosing. 391 items
    share a display name AND rarity AND chroma and differ only in artwork, so a
    second survivor means the screen genuinely cannot tell them apart, and
    tapping either would be guessing with someone's item. Which of the cards
    survive is decided in search_candidates, by the picture.
    """
    for locate in range(LOCATE_ATTEMPTS):
        found = _locate_and_tap(driver, reader, want, clock, expect_new_slot)
        if found is not Search.MISSED:
            return found
        if locate == LOCATE_ATTEMPTS - 1:
            return Search.NOT_FOUND
        # The card was found and the tap did not land. That means the grid moved
        # between locating it and touching it, which is a thing the window does
        # on its own: the partner adding an item re-renders it and drops the
        # filter while LEAVING THE TYPED TEXT in the box, so the row that held
        # the card now holds something else. Retrying the same coordinate cannot
        # work; searching again can.
        #
        # Safe to repeat because `_tap_until_it_lands` only returns False after
        # measuring that the offer did NOT grow. Every path where a tap might
        # have landed unseen returns True instead, so this cannot double-add.
        logger.info(
            "search_grid_moved item=%s, searching again (%d)",
            want.display_name,
            locate + 1,
        )
    return Search.NOT_FOUND


def _locate_and_tap(driver, reader, want, clock, expect_new_slot: bool) -> Search:
    """One pass: filter to ``want``, and tap the single card that survives."""
    hits: list[tuple[int, int]] = []
    for attempt in range(SEARCH_ATTEMPTS):
        # Nothing coming back is two different things, and only one of them
        # means the item is absent. The partner adding an item re-renders the
        # window and drops the filter while LEAVING THE TYPED TEXT in the box,
        # so the field looks untouched while the grid quietly goes back to
        # showing everything - watching the box therefore sees nothing, which is
        # how this was missed the first time. And a grid that has not painted
        # yet looks exactly like a grid with no matches.
        #
        # Both are answered by the same question: did the grid change when the
        # filter was typed. If it did and nothing matched, the item is not
        # there. If it did not, nothing has been searched yet.
        applied = type_search(driver, want.display_name, clock=clock)
        hits = search_candidates(driver, reader, want)
        if hits or applied:
            break
        logger.info(
            "search_never_applied item=%s attempt=%d, typing it again",
            want.display_name,
            attempt + 1,
        )

    if len(hits) != 1:
        logger.info(
            "search_inconclusive item=%s candidates=%d", want.display_name, len(hits)
        )
        # WHY it failed decides what to do next, and the two answers are
        # opposites. Nothing found means the filter could not reach the item and
        # the walk is worth its cost. SEVERAL found means the search worked
        # perfectly and the ARTWORK could not choose between the cards it
        # returned - and the walk meets those same cards and faces that same
        # choice. Measured live: a leg for `Eternal` searched cleanly, got four
        # Eternals back, could not separate them, and then swiped through the
        # whole inventory to arrive at the identical question, burning the
        # trade's clock on the way.
        return Search.AMBIGUOUS if hits else Search.NOT_FOUND

    row_y, column = hits[0]
    # Prove the cell AGAIN, on the frame the tap will be aimed at.
    #
    # Identity was settled on a frame captured at the top of this function, and
    # everything since - reading eight labels, eight plates, eight chips - costs
    # about a second. The grid does not hold still for it: the partner adding an
    # item re-renders it and DROPS THE FILTER while leaving the typed text in
    # the box, which is already documented at type_search. When that happens the
    # survivors stop being compacted to column 0 and the whole inventory slides
    # back underneath the coordinate.
    #
    # Measured live: a leg owing an `Eyeball` searched "Eyeball", got exactly
    # one hit so the tap went to column 0, and a `Fire Bear` landed in the offer
    # - the pets tab unfiltered has Fire Bear in column 0. It was never
    # identified as anything; it was tapped unread. Re-reading one cell costs
    # about 80ms against a one-second exposure, and a disagreement returns
    # MISSED, which add_one_by_search already handles by searching again.
    frame = driver.screenshot()
    # With no reader there is nothing to re-read the cell with, which is the
    # blind-tap case the tap helper already announces and _finish already
    # backstops. Verifying is an improvement where it is possible, not a new
    # requirement that removes a path.
    if reader is not None and not _cell_still_holds(frame, reader, row_y, column, want):
        logger.info(
            "grid_reflowed the cell at row=%d col=%d is no longer %s",
            row_y,
            column,
            want.display_name,
        )
        return Search.MISSED

    box = card_box_on(frame, row_y, column)
    return Search.ADDED if _tap_until_it_lands(
        driver,
        box.x + box.w // 2,
        box.y + box.h // 2,
        clock=clock,
        reader=reader,
        expect_new_slot=expect_new_slot,
    ) else Search.MISSED


# A tap can be swallowed: the grid reflows as items land, and the card that was
# under the finger a moment ago has moved. Watched rather than waited out -
# offer_count is 0.02ms against a capture at ~13ms, so confirming costs a
# fraction of the blind sleep it replaces and usually returns sooner.
#
# MEASURED: a leg filling three slots identified two of them at artwork margins
# of 0.863 and 0.965, tapped the third, slept, and reported success. The miss
# only surfaced at the end as "tapped but not in the offer", by which point the
# whole leg was lost to BOT_MISSING_ITEMS.
TAP_CONFIRM_S = 0.08
TAP_CONFIRM_TRIES = 8
TAP_ATTEMPTS = 3


def _tap_until_it_lands(
    driver, x: int, y: int, *, clock, reader=None, expect_new_slot: bool = True
) -> bool:
    """Tap, and confirm the offer actually grew. False when it never does.

    What "grew" means depends on which unit this is. A FIRST unit opens a slot,
    and slots are counted from pixels alone (0.02ms). A SECOND unit of an item
    already in the offer lands inside the slot it is in and leaves the slot
    count alone - so there the quantity badges are read instead, which costs an
    OCR pass but is the only thing that actually changes.

    Watching the wrong one of those two is not a small error in either
    direction: demanding a new slot for a second unit calls a good tap a miss
    and abandons the rest of the quantity, and NOT checking at all reports every
    such tap as landed without anything having looked.
    """
    from screen_trader.trade_window import badges_readable, offer_count, offer_units

    def measure() -> int | None:
        """How much is in the offer, or None when the badges cannot say.

        `quantity_from_badge` reads an unreadable badge as ONE, which is right
        for a slot holding a single item and wrong here: a stack whose badge did
        not read looks like it never grew, so every retry taps again - and each
        of those taps really does deposit another item. Not knowing has to be
        distinguishable from not having changed.
        """
        frame = driver.screenshot()
        if expect_new_slot or reader is None:
            return offer_count(frame, "bot")
        if not badges_readable(frame, reader, "bot"):
            return None
        return offer_units(frame, reader, "bot")

    if not expect_new_slot and reader is None:
        # Nothing here can see a second unit arrive, so this is a blind tap and
        # says so. _finish still catches it at the end of the leg.
        logger.info("tap_unverified at=(%d,%d) no reader for the badges", x, y)
        driver.tap(x, y)
        clock.sleep(0.45)
        return True

    before = measure()
    if before is None:
        logger.info("tap_unverified at=(%d,%d) a badge would not read", x, y)
        driver.tap(x, y)
        clock.sleep(0.45)
        return True

    for attempt in range(TAP_ATTEMPTS):
        seen = measure()
        if seen is None:
            # The badges stopped reading mid-flight. Tapping again on that is
            # how one item becomes three.
            logger.info("tap_gave_up at=(%d,%d) the badges stopped reading", x, y)
            return True
        if attempt and seen > before:
            # The previous tap landed after its own budget ran out. Tapping
            # again here would put a SECOND unit in - an over-offer, which
            # _finish does not look for because it only counts shortfalls.
            logger.info("tap_landed_late at=(%d,%d) attempt=%d", x, y, attempt)
            return True
        driver.tap(x, y)
        for _ in range(TAP_CONFIRM_TRIES):
            clock.sleep(TAP_CONFIRM_S)
            now = measure()
            if now is not None and now > before:
                return True
        logger.info("tap_did_not_land at=(%d,%d) attempt=%d", x, y, attempt + 1)
    return False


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

    ``settle_s`` is short because the offer itself is checked before this
    returns, so a swallowed tap is caught rather than waited out.

    The grid is sorted by rarity then display name, so one top-to-bottom walk
    meets every planned item exactly once. Adding item by item instead restarts
    the search each time, and since it only scrolls forward it silently misses
    anything above where the previous item was found.

    Returns {plan key: added_count}; raises if anything was never seen,
    because a partially filled offer is worse than a refused one.

    Keyed by the plan line's IDENTITY rather than by the name on the card. The
    bot chooses its own cards and proves each one against the full lookalike
    field before it taps, so at this point it KNOWS what went in - and a leg can
    hold Stickers_G_2024, Stickers_G_2025 and Summer_Stickers_K_2023 at once,
    all three printing "Stickers". Returning the printed name threw that
    knowledge away and left the offer to be identified all over again from
    pixels, which is the one reading that cannot tell those three apart.
    """
    from screen_trader.clock import SystemClock
    from screen_trader.trade_plan import best_match, matches, plan_order
    from screen_trader.trade_window import offer_units

    clock = clock or SystemClock()
    # What was already in the offer before this touched anything. The read-back
    # at the end could only ever see a SHORTFALL, so a tap that landed twice -
    # or a card that was not this plan's - passed the grid's own check and only
    # the API stopped it. Counted from a baseline rather than assumed to be
    # zero, because a leg can be filled in more than one pass.
    started_with = offer_units(driver.screenshot(), reader, "bot") if reader else None

    # A leg can hold weapons AND pets, which live on different tabs, so each tab
    # gets its own pass rather than one pass on whichever tab was selected last.
    tabs = {tab_for(item.category, tab) for item in plan}
    if len(tabs) > 1:
        added: dict[str, int] = {}
        for one in sorted(tabs):
            part = [item for item in plan if tab_for(item.category, tab) == one]
            for key, count in add_plan(driver, reader, part, clock=clock, tab=one).items():
                added[key] = added.get(key, 0) + count
        return added

    select_tab(driver, tabs.pop() if tabs else tab, clock=clock)
    # Walked in the grid's own order, so a single downward pass meets every item
    # without ever scrolling back for one it has already gone past.
    plan = plan_order(plan)
    # Keyed by identity, never by display name: three leg lines can share one
    # name and collapsing them lost two of the three items.
    outstanding = {item.key: item.quantity for item in plan}
    by_key = {item.key: item for item in plan}
    added: dict[str, int] = {}
    last_signature = None

    # Search first. It reaches any item in about a second, needs no scrolling,
    # and cannot walk past one. Whatever it cannot resolve falls through to the
    # walk below, which is slower but meets every card on the way.
    unwalkable: set[str] = set()
    for item in plan:
        name = item.key
        while outstanding.get(name, 0) > 0:
            # Whether THIS item still has to open a slot of its own. Keyed by
            # identity: three plan lines can share one display name, and keying
            # the question by the name answered it for the wrong line - two of
            # the three taps then went unconfirmed and were reported as landed
            # without anything having looked.
            first = added.get(name, 0) == 0
            outcome = add_one_by_search(
                driver, reader, item, clock=clock, expect_new_slot=first
            )
            if outcome is not Search.ADDED:
                if outcome is Search.AMBIGUOUS:
                    unwalkable.add(name)
                break
            added[name] = added.get(name, 0) + 1
            # Satisfied lines are REMOVED, not zeroed. _finish raises on a
            # non-empty dict, and {"Rainbow": 0} is non-empty, so leaving the
            # key behind makes a completely successful add report that it never
            # found the item. The walk pops for the same reason.
            if outstanding[name] - 1 == 0:
                del outstanding[name]
            else:
                outstanding[name] -= 1

    if unwalkable:
        # The walk cannot answer what the search already could not. Refusing
        # here costs the caller a cancelled leg instead of a cancelled leg
        # PLUS a full scroll of the inventory, which is what pushed these into
        # the backend's trade timeout.
        logger.info(
            "walk_skipped items=%s could not be told apart from their lookalikes",
            sorted(unwalkable),
        )
        return _finish(driver, reader, added, outstanding, by_key, started_with)

    if not outstanding:
        return _finish(driver, reader, added, outstanding, by_key, started_with)

    logger.info("search_left_over items=%s falling back to the walk", outstanding)
    scroll_to_top(driver, clock=clock)

    for _ in range(max_scrolls):
        if not outstanding:
            break
        frame = driver.screenshot()
        rows = detect_row_ys(frame)

        for row_y in rows:
            for column in range(len(COLUMNS_X)):
                if not outstanding:
                    break
                rarity = rarity_from_plate(frame, row_label_box(frame, row_y, column))
                label = read_row_label(frame, reader, row_y, column)
                if not label:
                    continue
                chroma = card_is_chroma_at(frame, row_y, column)
                # Not the first match: 575 of 1080 items share a display name,
                # so several plan lines can match one label. best_match refuses
                # a tie rather than picking by dict order.
                candidate = best_match(
                    label,
                    [by_key[n] for n in outstanding],
                    card_is_chroma=chroma,
                    card_rarity=rarity,
                )
                if candidate is None:
                    continue
                # The written gates got it this far; the picture still has to
                # agree. Without this the walk undid the refusal search had just
                # made: search_candidates declined a `Summer_Stickers_K_2023`
                # standing in for a `Stickers_G_2024`, add_plan fell through to
                # here, and the walk tapped that very card - same label, same
                # COMMON plate, no chroma chip, and nothing left looking at it.
                if not _artwork_filter(frame, [(row_y, column)], candidate):
                    logger.info(
                        "walk_artwork_rejected item=%s row=%d col=%d",
                        candidate.display_name,
                        row_y,
                        column,
                    )
                    continue
                hit = candidate.key
                wanted = outstanding.pop(hit)
                # Only an emptied stack reflows the grid, so taking fewer than
                # are owned needs no re-check between taps.
                owned = read_row_quantity(frame, reader, row_y, column)
                card = row_card_box(frame, row_y, column)
                x, y = card.x + card.w // 2, card.y + card.h // 2
                may_exhaust = owned <= wanted

                for unit in range(wanted):
                    # Confirmed, the same way the search path confirms its own.
                    # This loop used to tap and sleep and count it as added, and
                    # the count is what the OFFER is now reported from - so a
                    # swallowed tap here became a claim, in the report the API
                    # judges, that an item is in the window when it is not.
                    if not _tap_until_it_lands(
                        driver,
                        x,
                        y,
                        clock=clock,
                        reader=reader,
                        expect_new_slot=added.get(hit, 0) == 0,
                    ):
                        logger.info(
                            "walk_tap_did_not_land item=%s row=%d col=%d",
                            candidate.display_name,
                            row_y,
                            column,
                        )
                        outstanding[hit] = wanted - unit
                        break
                    added[hit] = added.get(hit, 0) + 1
                    if not may_exhaust or unit + 1 >= wanted:
                        continue
                    frame = driver.screenshot()
                    still = read_row_label(frame, reader, row_y, column)
                    if not matches(
                        still,
                        by_key[hit],
                        card_is_chroma=card_is_chroma_at(frame, row_y, column),
                        card_rarity=rarity_from_plate(
                            frame, row_label_box(frame, row_y, column)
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
        clock.sleep(SCROLL_SETTLE_S)

    return _finish(driver, reader, added, outstanding, by_key, started_with)


def _finish(
    driver,
    reader,
    added: dict,
    outstanding: dict,
    by_key: dict,
    started_with: int | None = None,
) -> dict:
    """Every exit from the walk lands here, so none of them skips the check."""
    if outstanding:
        raise GridReadError(f"never found in the grid: {outstanding}")

    # "The card changed" is not "the item is in the offer" — seen live, this
    # reported adding Sandy against an offer that did not hold it.
    #
    # Matched the way every other label comparison in the agent is, because this
    # one reads the SAME text twice through OCR and demanded the two agree
    # exactly. Measured live: the bot found and tapped `Gifts` at margin 0.666,
    # the offer slot then read "gifs", and a trade the bot had got right was
    # cancelled as BOT_MISSING_ITEMS. Identity is not being decided here - that
    # was settled by the artwork before the tap - so a near miss is an OCR slip,
    # not a different item.
    # The comparison is the NAME GATE, not a similarity score.
    #
    # A symmetric score cannot tell a slip from a different item, and the
    # difference matters most exactly where the items are worth most. `Eternal
    # III` scores 0.947 against `Eternal II`, `Sparkle10` 0.941 against
    # `Sparkle1`, `CandyCorn` 1.000 against `Candy Corn` - 487 same-tab pairs
    # clear the 0.72 floor, so for those this check waved a wrong item through
    # and the unit count matched too. It caught the `Fire Bear` tapped for an
    # `Eyeball` only because that pair happens to score 0.40.
    #
    # `matches` is directional: it asks whether the wanted item could have been
    # READ as this label. That keeps the OCR-slip tolerance this check exists
    # for - `Gifts` read back as "gifs" still passes - while refusing a longer
    # name the item cannot produce. Rarity and chroma are passed as the plan's
    # own, because the offer read gives no plate and this is re-checking the
    # name, not re-deciding the item.
    from screen_trader.trade_plan import matches, wants_chroma
    from screen_trader.trade_window import read_offer

    in_offer: dict[str, int] = {}
    for label, quantity in read_offer(driver.screenshot(), reader, "bot"):
        in_offer[label] = in_offer.get(label, 0) + quantity
    short = {
        key: count
        for key, count in added.items()
        if sum(
            quantity
            for label, quantity in in_offer.items()
            if matches(
                label,
                by_key[key],
                card_is_chroma=wants_chroma(by_key[key]),
                card_rarity=by_key[key].rarity,
            )
        )
        < count
    }
    if short:
        raise GridReadError(
            f"tapped but not in the offer: {short} (offer holds {in_offer})"
        )

    # And nothing MORE than was meant to go in. A shortfall loses the bot a
    # trade; an excess gives away an item nobody asked for, and this check used
    # to be blind to it in both of the ways it can happen - a tap that landed
    # twice, and a card that was not this plan's at all.
    if started_with is not None:
        from screen_trader.trade_window import offer_units

        now = offer_units(driver.screenshot(), reader, "bot")
        expected = started_with + sum(added.values())
        if now != expected:
            # Both directions, because the per-item check above cannot see
            # either one when two plan lines share a display name: `Stickers`
            # appears on three different items, so ONE slot holding one unit
            # satisfies the "did each of them land" question for all three.
            # MEASURED: a withdrawal of two different Stickers reported both
            # added with one in the window.
            raise GridReadError(
                f"the offer holds {now} item(s), {expected} were meant to be in it"
                f" (it started with {started_with} and {sum(added.values())} were added)"
            )
    return added


# Rows are found from the coloured plates and the rest extrapolated on the
# pitch, because a COMMON plate is grey (Default Knife measured 0.0 saturation).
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


# A plate is a bright band with a dark gutter above and below it, whatever its
# rarity: measured 48 -> 117 -> 33 down a grey COMMON plate and 48 -> 205 -> 33
# down a coloured one. Brightness therefore finds plates that saturation cannot.
PLATE_BRIGHT_V = 70
PLATE_GAP_V = 60
PLATE_BAND_MIN_H = 9
PLATE_BAND_MAX_H = 26


def _rows_by_brightness(frame: np.ndarray) -> list[int]:
    """Plate rows found by brightness, for grids with no coloured plate at all.

    Scanned per COLUMN rather than across the grid: a filtered search can leave
    one card in a row, and averaging that row across four columns buries it
    under the empty ones.
    """
    import cv2

    scale, dx, dy = row_placement(frame)
    card_w = max(1, round(CARD_W * scale))
    band_min = max(1, round(PLATE_BAND_MIN_H * scale))
    band_max = round(PLATE_BAND_MAX_H * scale)
    tolerance = max(1, round(ROW_CLUSTER_TOLERANCE * scale))

    value = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)[:, :, 2]
    found: list[int] = []
    for reference_x in COLUMNS_X:
        column_x = round(reference_x * scale + dx)
        profile = value[:, column_x : column_x + card_w].mean(axis=1)
        y = max(round(GRID_VIEWPORT_TOP * scale + dy), 1)
        limit = min(round(GRID_VIEWPORT_BOTTOM * scale + dy), len(profile) - 1)
        while y < limit:
            if profile[y] > PLATE_BRIGHT_V and profile[y - 1] < PLATE_GAP_V:
                end = y
                while end + 1 < len(profile) and profile[end + 1] > PLATE_BRIGHT_V:
                    end += 1
                if band_min <= end - y + 1 <= band_max:
                    found.append(y)
                y = end + 1
            else:
                y += 1

    rows: list[int] = []
    for y in sorted(found):
        if not rows or y - rows[-1] > tolerance:
            rows.append(y)
    return rows


def detect_row_ys(frame: np.ndarray) -> list[int]:
    """Y of every card row's name plate, read off the frame.

    The grid scrolls continuously, so rows do not sit at fixed offsets: the same
    inventory was seen with plates at y272/379 and later at y218/325/433. Any
    constant row position is therefore only right at one scroll position, which
    is how a scan came back with 'X' for a card that was plainly on screen.
    """
    import cv2

    scale, dx, dy = row_placement(frame)
    min_w, max_w = round(PLATE_MIN_W * scale), round(PLATE_MAX_W * scale)
    min_h, max_h = round(PLATE_MIN_H * scale), round(PLATE_MAX_H * scale)
    tolerance = max(1, round(ROW_CLUSTER_TOLERANCE * scale))
    pitch = round(ROW_PITCH * scale)
    card_h = max(1, round(CARD_H * scale))
    viewport_top = round(GRID_VIEWPORT_TOP * scale + dy)
    viewport_bottom = round(GRID_VIEWPORT_BOTTOM * scale + dy)

    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    mask = cv2.inRange(hsv, np.array([0, 120, 90]), np.array([180, 255, 255]))
    count, _labels, stats, _c = cv2.connectedComponentsWithStats(mask, 8)

    grid_right = round((COLUMNS_X[-1] + CARD_W + 12) * scale + dx)
    ys: list[int] = []
    for x, y, w, h, _area in stats[1:]:
        if min_w <= w <= max_w and min_h <= h <= max_h and x < grid_right:
            ys.append(int(y))
    # Both readings, always. The saturation mask cannot see a grey COMMON plate
    # at all, and brightness alone is noisier off-grid, so neither is complete:
    # a live two-Stickers search had the mask return a single spurious row at
    # y321 while the real plates sat at y277, and falling back only when the
    # mask found NOTHING meant that frame was never re-read. A row missed here
    # is an item the bot reports as one it does not own.
    ys.extend(_rows_by_brightness(frame))
    if not ys:
        return []

    rows: list[int] = []
    for y in sorted(ys):
        if not rows or y - rows[-1] > tolerance:
            rows.append(y)

    # Fill in rows whose items are all grey (a common item's plate carries no
    # colour, so such a row leaves no mark on the mask).
    filled = set(rows)
    for base in list(rows):
        for step in range(-4, 5):
            candidate = base + step * pitch
            if all(abs(candidate - r) > tolerance for r in filled):
                filled.add(candidate)

    usable = []
    for y in sorted(filled):
        plate_bottom = y + round((LABEL_GAP + LABEL_H) * scale)
        card_top = y - card_h
        visible = (y - max(card_top, viewport_top)) / card_h
        if plate_bottom <= viewport_bottom and visible >= MIN_VISIBLE_CARD_FRACTION:
            usable.append(y)
    return usable


def row_label_box(frame: np.ndarray, row_y: int, column: int) -> Box:
    """Label crop for a detected row, padded the way OCR needs."""
    return _row_box(frame, row_y, column, LABEL_GAP, CARD_W, LABEL_H)


def row_badge_box(frame: np.ndarray, row_y: int, column: int) -> Box:
    """Owned-quantity badge for a detected row, top-right of the card."""
    scale, _dx, _dy = row_placement(frame)
    card = row_card_box(frame, row_y, column)
    width = max(1, round(BADGE_W * scale))
    height = max(1, round(BADGE_H * scale))
    return Box(card.x + card.w - width, card.y + 1, width, height)


def read_row_quantity(frame: np.ndarray, reader, row_y: int, column: int) -> int:
    """How many of this item the inventory holds. No badge means one."""
    from screen_trader.trade_window import quantity_from_badge

    text = reader.read(row_badge_box(frame, row_y, column).crop(frame)).strip()
    return quantity_from_badge(text)


def row_card_box(frame: np.ndarray, row_y: int, column: int) -> Box:
    """The card sitting above a detected plate."""
    return _row_box(frame, row_y, column, -CARD_H, CARD_W, CARD_H)


def chroma_hue_bands(frame: np.ndarray, row_y: int, column: int) -> int:
    """How many hue bands the chip zone spans, for a detected row."""
    scale, _dx, _dy = row_placement(frame)
    return hue_band_count(
        frame,
        chroma_chip_box(_row_box(frame, row_y, column, 0, CARD_W, LABEL_H), scale),
    )


def card_is_chroma_at(frame: np.ndarray, row_y: int, column: int) -> bool:
    """Whether this card carries the rainbow Chroma chip."""
    return chroma_hue_bands(frame, row_y, column) >= CHROMA_MIN_HUE_BANDS
