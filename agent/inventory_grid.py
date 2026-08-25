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
from dataclasses import dataclass

import numpy as np

from agent.trade_window import (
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
    from agent.clock import SystemClock

    if tab not in TAB_POSITIONS:
        raise GridReadError(f"unknown inventory tab {tab!r}")
    clock = clock or SystemClock()
    driver.tap(*TAB_POSITIONS[tab])
    clock.sleep(settle_s)


# The first two cards are always Default Knife and Default Gun, which cannot be
# traded, so a positional add starts past them.
FIRST_TRADEABLE_COLUMN = 2


def read_row_label(frame: np.ndarray, reader, row_y: int, column: int) -> str:
    """One card's label at a detected row. A single crop, ~20ms."""
    from agent.item_match import looks_like_item_name

    screen = (frame.shape[1], frame.shape[0])
    text = reader.read(row_label_box(row_y, column).scaled(screen).crop(frame)).strip()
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
SEARCH_SETTLE_S = 0.35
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


def type_search(driver, text: str, *, clock) -> None:
    """Focus the field, wipe it, and type ``text``.

    Wiping is not optional. Reading the field back to confirm is deliberately
    NOT done: at this size OCR renders "Harvester" as "Hanvestel" and "Default"
    as "Defaut", identically at every typing speed, so a read-back would reject
    correct input. What is checked instead is the RESULT CARDS, whose labels are
    large and read cleanly.
    """
    driver.tap(*SEARCH_XY)
    clock.sleep(0.25)
    _shell(driver, "input", "keyevent", "KEYCODE_MOVE_END")
    _shell(driver, "input", "keyevent", *(["KEYCODE_DEL"] * SEARCH_CLEAR_PRESSES))
    clock.sleep(0.15)
    _shell(driver, "input", "text", text.replace(" ", "%s"))
    clock.sleep(SEARCH_SETTLE_S)


def search_candidates(driver, reader, want) -> list[tuple[int, int]]:
    """Every card the filter left that could be ``want``, as (row_y, column).

    Filtering is a SUBSTRING match: "Ice" returns Icebreaker, Icepiercer,
    Icecream and Iceflake. The results are a shortlist, never an answer, so each
    goes through the same name/rarity/chroma gate the walk uses.
    """
    from agent.trade_plan import matches

    frame = driver.screenshot()
    hits = []
    for row_y in detect_row_ys(frame)[:SEARCH_MAX_RESULT_ROWS]:
        for column in range(len(COLUMNS_X)):
            label = read_row_label(frame, reader, row_y, column)
            if not label:
                continue
            if matches(
                label,
                want,
                card_is_chroma=card_is_chroma_at(frame, row_y, column),
                card_rarity=rarity_from_plate(frame, row_label_box(row_y, column)),
            ):
                hits.append((row_y, column))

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
    from agent.artwork import forced_choice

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
        # Nothing in the catalogue reads like this item, so the text gates that
        # already passed are the whole answer.
        return hits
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
        # NOT scaled, deliberately. `row_y` came from detect_row_ys scanning
        # this frame directly, so it is already in the frame's own coordinates,
        # and the taps that follow use the box exactly as it is here. Scaling it
        # made the card VERIFIED and the card TAPPED two different cards above
        # 800x450. This whole grid path is written against a reference-size
        # frame; the offer-slot reader in trade_window is the one that scales.
        box = row_card_box(row_y, column)
        crop = frame[box.y : box.y + box.h, box.x : box.x + box.w]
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
) -> bool:
    """Add one of ``want`` via the search field. False when search cannot.

    Refuses on more than one surviving candidate rather than choosing. 391 items
    share a display name AND rarity AND chroma and differ only in artwork, so a
    second survivor means the screen genuinely cannot tell them apart, and
    tapping either would be guessing with someone's item. Which of the cards
    survive is decided in search_candidates, by the picture.
    """
    hits: list[tuple[int, int]] = []
    for attempt in range(SEARCH_ATTEMPTS):
        type_search(driver, want.display_name, clock=clock)
        filtered = grid_signature(driver.screenshot())
        hits = search_candidates(driver, reader, want)
        if hits:
            break
        if attempt + 1 >= SEARCH_ATTEMPTS:
            break
        # Nothing came back. Before concluding the item is not here - and
        # walking the entire inventory to prove it - check whether the FILTER is
        # even still applied.
        #
        # The partner adding an item re-renders the window and drops the filter
        # while LEAVING THE TYPED TEXT in the box, so the field looks untouched
        # and the grid quietly goes back to showing everything. Watching the
        # search box for a change therefore sees nothing, which is how this was
        # missed the first time. The grid is what changes, so the grid is what
        # is watched: if it has been repainted since the filter was applied, the
        # filter went with it and the search is simply typed again.
        if grid_signature(driver.screenshot()) != filtered:
            logger.info(
                "search_filter_dropped item=%s, applying it again",
                want.display_name,
            )
            continue
        break

    if len(hits) != 1:
        logger.info(
            "search_inconclusive item=%s candidates=%d", want.display_name, len(hits)
        )
        return False

    row_y, column = hits[0]
    box = row_card_box(row_y, column)
    return _tap_until_it_lands(
        driver,
        box.x + box.w // 2,
        box.y + box.h // 2,
        clock=clock,
        expect_new_slot=expect_new_slot,
    )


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
    driver, x: int, y: int, *, clock, expect_new_slot: bool = True
) -> bool:
    """Tap, and confirm a slot actually filled. False when it never does.

    Only a FIRST unit opens a slot. A second of an item already in the offer
    lands inside the slot it is in and leaves the count alone, so demanding an
    increase there would call a good tap a miss and abandon the rest of the
    quantity - the same mistake that made the test harness give up on every
    stack it tried to build.
    """
    from agent.trade_window import offer_count

    if not expect_new_slot:
        driver.tap(x, y)
        clock.sleep(0.45)
        return True

    before = offer_count(driver.screenshot(), "bot")
    for attempt in range(TAP_ATTEMPTS):
        driver.tap(x, y)
        for _ in range(TAP_CONFIRM_TRIES):
            clock.sleep(TAP_CONFIRM_S)
            if offer_count(driver.screenshot(), "bot") > before:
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

    Returns {display_name: added_count}; raises if anything was never seen,
    because a partially filled offer is worse than a refused one.
    """
    from agent.clock import SystemClock
    from agent.trade_plan import best_match, matches, plan_order

    clock = clock or SystemClock()

    # A leg can hold weapons AND pets, which live on different tabs, so each tab
    # gets its own pass rather than one pass on whichever tab was selected last.
    tabs = {tab_for(item.category, tab) for item in plan}
    if len(tabs) > 1:
        added: dict[str, int] = {}
        for one in sorted(tabs):
            part = [item for item in plan if tab_for(item.category, tab) == one]
            for name, count in add_plan(driver, reader, part, clock=clock, tab=one).items():
                added[name] = added.get(name, 0) + count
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
    for item in plan:
        name = item.key
        while outstanding.get(name, 0) > 0:
            first = added.get(item.display_name, 0) == 0
            if not add_one_by_search(
                driver, reader, item, clock=clock, expect_new_slot=first
            ):
                break
            added[item.display_name] = added.get(item.display_name, 0) + 1
            # Satisfied lines are REMOVED, not zeroed. _finish raises on a
            # non-empty dict, and {"Rainbow": 0} is non-empty, so leaving the
            # key behind makes a completely successful add report that it never
            # found the item. The walk pops for the same reason.
            if outstanding[name] - 1 == 0:
                del outstanding[name]
            else:
                outstanding[name] -= 1

    if not outstanding:
        return _finish(driver, reader, added, outstanding)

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
                rarity = rarity_from_plate(frame, row_label_box(row_y, column))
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
                card = row_card_box(row_y, column)
                x, y = card.x + CARD_W // 2, card.y + CARD_H // 2
                may_exhaust = owned <= wanted

                for unit in range(wanted):
                    driver.tap(x, y)
                    clock.sleep(settle_s)
                    added[candidate.display_name] = (
                        added.get(candidate.display_name, 0) + 1
                    )
                    if not may_exhaust or unit + 1 >= wanted:
                        continue
                    frame = driver.screenshot()
                    still = read_row_label(frame, reader, row_y, column)
                    if not matches(
                        still,
                        by_key[hit],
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
        clock.sleep(SCROLL_SETTLE_S)

    return _finish(driver, reader, added, outstanding)


def _finish(driver, reader, added: dict, outstanding: dict) -> dict:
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
    from agent.item_match import score
    from agent.trade_window import read_offer

    in_offer: dict[str, int] = {}
    for label, quantity in read_offer(driver.screenshot(), reader, "bot"):
        in_offer[label] = in_offer.get(label, 0) + quantity
    short = {
        name: count
        for name, count in added.items()
        if sum(
            quantity
            for label, quantity in in_offer.items()
            if score(label, name) >= OFFER_LABEL_MATCH
        )
        < count
    }
    if short:
        raise GridReadError(
            f"tapped but not in the offer: {short} (offer holds {in_offer})"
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

    value = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)[:, :, 2]
    found: list[int] = []
    for column_x in COLUMNS_X:
        profile = value[:, column_x : column_x + CARD_W].mean(axis=1)
        y = max(GRID_VIEWPORT_TOP, 1)
        limit = min(GRID_VIEWPORT_BOTTOM, len(profile) - 1)
        while y < limit:
            if profile[y] > PLATE_BRIGHT_V and profile[y - 1] < PLATE_GAP_V:
                end = y
                while end + 1 < len(profile) and profile[end + 1] > PLATE_BRIGHT_V:
                    end += 1
                if PLATE_BAND_MIN_H <= end - y + 1 <= PLATE_BAND_MAX_H:
                    found.append(y)
                y = end + 1
            else:
                y += 1

    rows: list[int] = []
    for y in sorted(found):
        if not rows or y - rows[-1] > ROW_CLUSTER_TOLERANCE:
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

    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    mask = cv2.inRange(hsv, np.array([0, 120, 90]), np.array([180, 255, 255]))
    count, _labels, stats, _c = cv2.connectedComponentsWithStats(mask, 8)

    grid_right = COLUMNS_X[-1] + CARD_W + 12
    ys: list[int] = []
    for x, y, w, h, _area in stats[1:]:
        if PLATE_MIN_W <= w <= PLATE_MAX_W and PLATE_MIN_H <= h <= PLATE_MAX_H and x < grid_right:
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


def chroma_hue_bands(frame: np.ndarray, row_y: int, column: int) -> int:
    """How many hue bands the chip zone spans, for a detected row."""
    plate = Box(COLUMNS_X[column], row_y, CARD_W, LABEL_H)
    return hue_band_count(frame, chroma_chip_box(plate))


def card_is_chroma_at(frame: np.ndarray, row_y: int, column: int) -> bool:
    """Whether this card carries the rainbow Chroma chip."""
    return chroma_hue_bands(frame, row_y, column) >= CHROMA_MIN_HUE_BANDS
