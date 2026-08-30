"""Join-flow steps: tablet device choice + immediate lobby-mode switch."""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Protocol

import numpy as np

from screen_trader.clock import Clock, SystemClock
from screen_trader.hit_targets import point_for
from screen_trader.templates_registry import list_templates, resolve_template_root
from screen_trader.trade_window import REFERENCE_HEIGHT, Box
from screen_trader.vision import TemplateMatch, match_named

logger = logging.getLogger(__name__)

DEFAULT_THRESHOLD = 0.85
LOBBY_BUTTON_THRESHOLD = 0.80
POLL_S = 0.35


class FlowDriver(Protocol):
    def screenshot(self) -> np.ndarray: ...

    def tap(self, x: int, y: int) -> None: ...


@dataclass
class FlowStepResult:
    ok: bool
    action: str
    detail: str = ""
    taps: list[tuple[int, int]] = field(default_factory=list)


@dataclass
class JoinEntryResult:
    tablet: FlowStepResult | None = None
    lobby_mode: FlowStepResult | None = None

    @property
    def ok(self) -> bool:
        parts = [r for r in (self.tablet, self.lobby_mode) if r is not None]
        return all(p.ok for p in parts) if parts else False


def _specs(root: Path | None = None):
    return list_templates(resolve_template_root(root) if root is None else root)


def _hit(
    frame: np.ndarray,
    specs: dict,
    tid: str,
    *,
    threshold: float = DEFAULT_THRESHOLD,
    color: bool = False,
) -> TemplateMatch | None:
    spec = specs.get(tid)
    if spec is None or not spec.path.is_file():
        return None
    return match_named(frame, spec, threshold=threshold, color=color)


def detect_device_select(frame: np.ndarray, *, root: Path | None = None) -> TemplateMatch | None:
    """True when Choose-Your-Device / tablet-choice UI is visible."""
    specs = _specs(root)
    # The Tablet card crop needs the standard threshold, not a loose one: at 0.75
    # it also fires on the respawn-confirmation dialog (0.764), which would have
    # the agent tap the Tablet card on a modal. Measured live at 800x450 —
    # true positive 0.943, respawn dialog 0.764, Roblox menu 0.611.
    # The full-frame fallback stays loose; it is 0.772 true and negative on all
    # three of those, so it separates with far more room.
    return _hit(frame, specs, "tablet_button") or _hit(
        frame, specs, "device_select", threshold=0.75
    )


def detect_join_prompt(frame: np.ndarray, *, root: Path | None = None) -> TemplateMatch | None:
    """True when Roblox's "Joining a friend?" launch prompt is blocking the join.

    Anchored on the heading rather than the Play button: the button is a plain
    blue rounded rect that Roblox reuses, while the heading is unique to this
    prompt. Captured natively at 800x450, so it matches at 1.000.
    """
    specs = _specs(root)
    return _hit(frame, specs, "join_prompt_title")


def dismiss_join_prompt(
    driver: FlowDriver,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    settle_s: float = 1.0,
) -> FlowStepResult:
    """Tap Play to get past the join prompt; no-op success when it is absent."""
    clock = clock or SystemClock()
    frame = driver.screenshot()
    if detect_join_prompt(frame, root=root) is None:
        return FlowStepResult(ok=True, action="join_prompt", detail="not_shown")

    # Play, not the Join beside a friend's name: the bot reaches its own server
    # through its deeplink, and joining whoever happens to be listed would put
    # it in the wrong game. The heading above already identified the scene, so
    # this is a pinned tap like every other button, not a second detection.
    x, y = point_for("join_prompt_play", frame)
    driver.tap(x, y)
    clock.sleep(settle_s)
    return FlowStepResult(ok=True, action="join_prompt", detail="tapped_play", taps=[(x, y)])


def detect_lobby(frame: np.ndarray, *, root: Path | None = None) -> bool:
    """Lobby chrome present (idle lobby or settings-over-lobby).

    Detected on the INVENTORY/SHOP/SPECTATE rail, which is fixed chrome. The
    full-frame ``lobby`` capture cannot do this: the camera and other players
    move, so live lobby frames score 0.30-0.91 against each other and 0.41
    against the template. The rail holds 0.953-0.966 across the same frames.
    """
    specs = _specs(root)
    # Native dpi-120 capture first; the 1600x900 rail is kept as a fallback for
    # frames captured before the density change.
    return (
        _hit(frame, specs, "lobby_rail", threshold=0.80) is not None
        or _hit(frame, specs, "lobby_sidebar") is not None
    )


def detect_lobby_mode_active(frame: np.ndarray, *, root: Path | None = None) -> bool | None:
    """When Server Settings is open: True if Lobby (blue) wins over gray.

    Returns None if the Lobby button is not visible (settings closed).
    """
    specs = _specs(root)
    before = _hit(
        frame,
        specs,
        "lobby_button_before_toggle",
        threshold=LOBBY_BUTTON_THRESHOLD,
        color=True,
    )
    after = _hit(
        frame,
        specs,
        "lobby_button_after_toggle",
        threshold=LOBBY_BUTTON_THRESHOLD,
        color=True,
    )
    if before is None and after is None:
        return None
    if after is None:
        return False
    if before is None:
        return True
    return after.score >= before.score


def detect_server_settings_open(frame: np.ndarray, *, root: Path | None = None) -> bool:
    specs = _specs(root)
    return (
        _hit(frame, specs, "server_setting_before_toggle", threshold=0.70) is not None
        or _hit(frame, specs, "server_setting_after_toggle", threshold=0.70) is not None
        or detect_lobby_mode_active(frame, root=root) is not None
    )


def tap_tablet_choice(
    driver: FlowDriver,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    settle_s: float = 1.0,
) -> FlowStepResult:
    """If device-select UI is showing, tap the Tablet card; else no-op success."""
    clock = clock or SystemClock()
    frame = driver.screenshot()
    hit = detect_device_select(frame, root=root)
    if hit is None:
        return FlowStepResult(ok=True, action="tablet_choice", detail="not_shown")
    x, y = point_for("tap_tablet", frame)
    driver.tap(x, y)
    clock.sleep(settle_s)
    return FlowStepResult(
        ok=True,
        action="tablet_choice",
        detail=f"tapped_{hit.template_id}",
        taps=[(x, y)],
    )


def ensure_lobby_mode(
    driver: FlowDriver,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    timeout_s: float = 20.0,
) -> FlowStepResult:
    """On lobby detection, open Server Settings and select Lobby mode immediately.

    Steps:
    1. Confirm lobby chrome (``server_setting_icon`` / lobby frame).
    2. If Lobby button already blue → close settings if open → done.
    3. Tap Server gear → wait for settings.
    4. Tap gray ``lobby_button_before_toggle`` → wait for blue ``after``.
    5. Tap close (X).
    """
    clock = clock or SystemClock()
    specs = _specs(root)
    taps: list[tuple[int, int]] = []
    deadline = clock.now() + timeout_s

    frame = driver.screenshot()
    if not detect_lobby(frame, root=root):
        return FlowStepResult(ok=False, action="lobby_mode", detail="not_in_lobby")

    def _still_time() -> bool:
        return clock.now() < deadline

    # Already in lobby mode with settings open?
    state = detect_lobby_mode_active(frame, root=root)
    if state is True:
        close = _hit(frame, specs, "server_setting_close", threshold=0.75)
        if close:
            driver.tap(*close.center)
            taps.append(close.center)
            clock.sleep(POLL_S)
        return FlowStepResult(
            ok=True, action="lobby_mode", detail="already_active", taps=taps
        )

    # Open Server Settings if Lobby button not visible.
    if state is None:
        gx, gy = point_for("open_server", frame)
        driver.tap(gx, gy)
        taps.append((gx, gy))
        clock.sleep(0.6)
        while _still_time():
            frame = driver.screenshot()
            state = detect_lobby_mode_active(frame, root=root)
            if state is not None:
                break
            if detect_server_settings_open(frame, root=root):
                break
            clock.sleep(POLL_S)
        else:
            return FlowStepResult(
                ok=False, action="lobby_mode", detail="settings_open_timeout", taps=taps
            )

    frame = driver.screenshot()
    state = detect_lobby_mode_active(frame, root=root)
    if state is True:
        detail = "already_active_in_settings"
    elif state is False:
        # Confirm gray Lobby control is visible, then tap pinned coords.
        btn = _hit(
            frame,
            specs,
            "lobby_button_before_toggle",
            threshold=LOBBY_BUTTON_THRESHOLD,
            color=True,
        )
        if btn is None:
            return FlowStepResult(
                ok=False, action="lobby_mode", detail="lobby_button_missing", taps=taps
            )
        lx, ly = point_for("toggle_lobby", frame)
        driver.tap(lx, ly)
        taps.append((lx, ly))
        clock.sleep(0.5)
        while _still_time():
            frame = driver.screenshot()
            if detect_lobby_mode_active(frame, root=root) is True:
                break
            clock.sleep(POLL_S)
        else:
            return FlowStepResult(
                ok=False, action="lobby_mode", detail="toggle_verify_timeout", taps=taps
            )
        detail = "toggled"
    else:
        return FlowStepResult(
            ok=False, action="lobby_mode", detail="settings_not_visible", taps=taps
        )

    frame = driver.screenshot()
    close = _hit(frame, specs, "server_setting_close", threshold=0.75)
    if close:
        driver.tap(*close.center)
        taps.append(close.center)
        clock.sleep(POLL_S)
    return FlowStepResult(ok=True, action="lobby_mode", detail=detail, taps=taps)


def run_join_entry(
    driver: FlowDriver,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    lobby_timeout_s: float = 20.0,
) -> JoinEntryResult:
    """Run tablet choice (if shown) then lobby-mode switch as soon as lobby appears."""
    clock = clock or SystemClock()
    tablet = tap_tablet_choice(driver, clock=clock, root=root)
    logger.info(
        "lobby_step_outcome action=%s detail=%s ok=%s taps=%s",
        tablet.action,
        tablet.detail,
        tablet.ok,
        tablet.taps,
    )

    # Poll briefly for lobby after tablet (loading may intervene).
    deadline = clock.now() + lobby_timeout_s
    while clock.now() < deadline:
        frame = driver.screenshot()
        # Re-offer tablet if it reappears.
        if detect_device_select(frame, root=root):
            tablet = tap_tablet_choice(driver, clock=clock, root=root)
            logger.info(
                "lobby_step_outcome action=%s detail=%s ok=%s taps=%s",
                tablet.action,
                tablet.detail,
                tablet.ok,
                tablet.taps,
            )
            continue
        if detect_lobby(frame, root=root):
            lobby = ensure_lobby_mode(
                driver, clock=clock, root=root, timeout_s=max(5.0, deadline - clock.now())
            )
            logger.info(
                "lobby_step_outcome action=%s detail=%s ok=%s taps=%s",
                lobby.action,
                lobby.detail,
                lobby.ok,
                lobby.taps,
            )
            return JoinEntryResult(tablet=tablet, lobby_mode=lobby)
        clock.sleep(POLL_S)

    timeout = FlowStepResult(ok=False, action="lobby_mode", detail="lobby_timeout")
    logger.info(
        "lobby_step_outcome action=%s detail=%s ok=%s",
        timeout.action,
        timeout.detail,
        timeout.ok,
    )
    return JoinEntryResult(tablet=tablet, lobby_mode=timeout)


# The claim modal, measured live at 800x450 dpi 120. The item icon sits above a
# rarity plate, the quantity badge top-right, the Claim button below.
CLAIM_ITEM_BOX = (302, 118, 196, 176)
CLAIM_LABEL_BOX = (302, 298, 196, 36)
CLAIM_BADGE_BOX = (430, 128, 68, 40)


def detect_claim(frame: np.ndarray, *, root: Path | None = None) -> TemplateMatch | None:
    """The post-trade claim modal is up.

    The items are ALREADY in the inventory. This modal is a notification that
    they arrived, and claiming only dismisses it - nothing is stranded by
    leaving it up, and the trade is settled whether it is tapped or not.

    It is still worth clearing, for two reasons that have nothing to do with the
    payout. It covers the screen, including the leaderboard every later trade
    request is sent from, so a bot that cannot see it is blind until it goes.
    And it names what arrived, which is the bot's own first-hand record of the
    receiving half of a trade - evidence, not custody.
    """
    # Two labels, one meaning: "Claim (n/N)" for a multi-item receipt and a plain
    # "Claim" when only one item came back. They do not match each other, and
    # matching only the first left every single-item payout unclaimed.
    #
    # The multi-item label carries a COUNT that changes as the modals are worked
    # through, so its template can never match exactly - the digits are part of
    # the crop. Measured over 32 frames:
    #
    #   "Claim (1/4)" live      0.713   <- its ceiling, not a poor reading
    #   a single-item modal     0.566
    #   no modal at all (30)    0.397 and below
    #
    # At 0.80 the count-bearing button was unmatchable, so a four-item
    # notification sat on screen covering the leaderboard and the bot recorded no
    # evidence of what it received. The plain label has fixed text, matches
    # 1.000, and keeps the strict bar.
    specs = _specs(root)
    return _hit(frame, specs, "claim_button", threshold=0.60) or _hit(
        frame, specs, "claim_button_single", threshold=0.80
    )


def read_claim(frame: np.ndarray, reader, *, root: Path | None = None):
    """(item label, quantity) of the item currently offered for claiming."""
    from screen_trader.trade_window import Box, quantity_from_badge

    screen = (frame.shape[1], frame.shape[0])
    label = reader.read(Box(*CLAIM_LABEL_BOX).scaled(screen).crop(frame)).strip()
    badge = reader.read(Box(*CLAIM_BADGE_BOX).scaled(screen).crop(frame)).strip()
    return label, quantity_from_badge(badge) if label else 0


def claim_all(
    driver: FlowDriver,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    reader=None,
    settle_s: float = 1.2,
    max_items: int = 8,
    on_frame=None,
    first_wait_s: float = 4.0,
) -> list[tuple[str, int]]:
    """Claim every pending item, returning what was claimed.

    What it returns is the bot's own evidence of what a completed trade actually
    paid out, which is the only first-hand record of the receiving side.
    ``on_frame`` is handed each modal before it is dismissed, for callers that
    want to keep the pixels as well as the reading.
    """
    clock = clock or SystemClock()
    claimed: list[tuple[str, int]] = []

    # The window closing and the notification appearing are a race, and a single
    # look lost it: the same deposit claimed cleanly once and reported
    # "closed_without_receipt" the next time, which withholds the only proof the
    # receiving half of the trade happened. The items are not at stake either
    # way - the evidence is. Waited for ONCE: a give-only leg has no modal at
    # all, and must not pay this on every trade.
    deadline = clock.now() + first_wait_s
    frame = driver.screenshot()
    while detect_claim(frame, root=root) is None and clock.now() < deadline:
        clock.sleep(0.25)
        frame = driver.screenshot()

    for _ in range(max_items):
        button = detect_claim(frame, root=root)
        if button is None:
            break
        if reader is not None:
            claimed.append(read_claim(frame, reader, root=root))
        if on_frame is not None:
            on_frame(frame)
        driver.tap(*button.center)
        clock.sleep(settle_s)
        frame = driver.screenshot()
    return claimed


def detect_request_pending(frame: np.ndarray, *, root: Path | None = None) -> TemplateMatch | None:
    """This bot's OWN outgoing trade request is still waiting.

    Distinct from an incoming request. This is the sender's only signal: it
    appears when the request is sent and vanishes when the other side declines,
    accepts, or it expires — so its disappearance alone does not say which.

    Either signal is enough. The header sits under the leaderboard, so what is
    above it moves with the player count and drags its score to 0.743 — under
    the 0.80 it needs, which left a sent request looking unsent. The Cancel
    button is clear of that: 0.990, against 0.253 with nothing pending.
    """
    specs = _specs(root)
    return _hit(frame, specs, "tr_pending_header", threshold=0.80) or _hit(
        frame, specs, "tr_pending_cancel", threshold=0.80
    )


def cancel_request(
    driver: FlowDriver,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    settle_s: float = 1.2,
) -> FlowStepResult:
    """Withdraw this bot's outgoing request. No-op success if none is pending."""
    clock = clock or SystemClock()
    frame = driver.screenshot()
    if detect_request_pending(frame, root=root) is None:
        return FlowStepResult(ok=True, action="cancel_request", detail="not_pending")

    button = _hit(frame, _specs(root), "tr_pending_cancel", threshold=0.80)
    if button is None:
        return FlowStepResult(
            ok=False, action="cancel_request", detail="cancel_button_not_found"
        )
    driver.tap(*button.center)
    clock.sleep(settle_s)
    if detect_request_pending(driver.screenshot(), root=root) is not None:
        return FlowStepResult(
            ok=False, action="cancel_request", detail="still_pending", taps=[button.center]
        )
    return FlowStepResult(
        ok=True, action="cancel_request", detail="cancelled", taps=[button.center]
    )


# The leaderboard panel, measured at 800x450 dpi 120. Names occupy the left of
# it; the score column on the right is excluded so a two-digit score cannot be
# read as part of a username. Reference units, like every other box here — they
# are scaled to the frame before use, because a host rendering wider draws the
# panel somewhere else entirely and sliced raw they cut empty background.
LEADERBOARD_BOX = Box(628, 8, 132, 104)
LEADERBOARD_ROW_MIN_H = 6
LEADERBOARD_ROW_MAX_H = 16
LEADERBOARD_TEXT_MIN = 165


def leaderboard_box(frame: np.ndarray) -> Box:
    """The leaderboard panel in this frame's own pixels."""
    return LEADERBOARD_BOX.scaled((frame.shape[1], frame.shape[0]))


def leaderboard_rows(frame: np.ndarray) -> list[tuple[int, int]]:
    """(top, bottom) of each text band in the leaderboard, in FRAME pixels.

    Rows are found rather than assumed: players join and leave, so a row's
    position is a function of how many people are above it.
    """
    import cv2

    panel = leaderboard_box(frame)
    region = panel.crop(frame)
    if region.size == 0:
        return []
    grey = cv2.cvtColor(region, cv2.COLOR_BGR2GRAY)
    lit = (grey > LEADERBOARD_TEXT_MIN).sum(axis=1)

    bands: list[tuple[int, int]] = []
    start = None
    for index, count in enumerate(lit):
        if count > 2 and start is None:
            start = index
        elif count <= 2 and start is not None:
            bands.append((start, index - 1))
            start = None
    if start is not None:
        bands.append((start, len(lit) - 1))

    # A row is text, so its height scales with the text, not with the panel.
    scale = frame.shape[0] / REFERENCE_HEIGHT
    low = max(1, round(LEADERBOARD_ROW_MIN_H * scale))
    high = round(LEADERBOARD_ROW_MAX_H * scale)
    return [
        (panel.y + a, panel.y + b) for a, b in bands if low <= (b - a + 1) <= high
    ]


def find_player_row(frame: np.ndarray, reader, username: str) -> tuple[int, int] | None:
    """Tap point for a player's leaderboard row, found by reading the names."""
    from screen_trader.item_match import normalize, score

    panel = leaderboard_box(frame)
    best = None
    for top, bottom in leaderboard_rows(frame):
        # Already frame pixels; scaling again would move the row off the name.
        box = Box(panel.x, top - 2, panel.w, bottom - top + 5)
        text = reader.read(box.crop(frame)).strip()
        if not normalize(text):
            continue
        hit = score(text, username)
        if best is None or hit > best[0]:
            best = (hit, (_name_centre_x(frame, top, bottom), (top + bottom) // 2))
    if best is None or best[0] < 0.72:
        return None
    return best[1]


def _name_centre_x(frame: np.ndarray, top: int, bottom: int) -> int:
    """Middle of the name TEXT, not of the row.

    The row box spans the panel, whose right end is the score column: its centre
    lands on the score, and tapping there opens nothing.
    """
    import cv2

    panel = leaderboard_box(frame)
    band = frame[top : bottom + 1, panel.x : panel.x + panel.w]
    if band.size == 0:
        return panel.x + panel.w // 2
    grey = cv2.cvtColor(band, cv2.COLOR_BGR2GRAY)
    lit = np.where((grey > LEADERBOARD_TEXT_MIN).any(axis=0))[0]
    if lit.size == 0:
        return panel.x + panel.w // 2
    # Names are left-aligned and the score is far right; keep the left run only.
    left = lit[lit < panel.w * 0.7]
    span = left if left.size else lit
    return int(panel.x + (span.min() + span.max()) // 2)


# The username shown at the top of an open player panel.
PANEL_NAME_BOX = (468, 15, 176, 28)


def panel_username(frame: np.ndarray, reader) -> str:
    """Who the open player panel is for, or "" if none is open."""
    from screen_trader.trade_window import Box

    screen = (frame.shape[1], frame.shape[0])
    return reader.read(Box(*PANEL_NAME_BOX).scaled(screen).crop(frame)).strip()


def _await(probe, clock: Clock, timeout_s: float, interval_s: float = 0.35):
    """Poll ``probe`` until it returns something truthy, or give up."""
    deadline = clock.now() + timeout_s
    while True:
        found = probe()
        if found:
            return found
        if clock.now() >= deadline:
            return None
        clock.sleep(interval_s)


def send_trade_request(
    driver: FlowDriver,
    reader,
    username: str,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    settle_s: float = 5.0,
) -> FlowStepResult:
    """Open a player's panel and press Trade, confirming the request went out.

    Success is the PENDING panel appearing, not the tap landing: tapping Trade
    on a player who has trade requests disabled, or who left between the read
    and the tap, does nothing at all.
    """
    clock = clock or SystemClock()
    specs = _specs(root)

    from screen_trader.item_match import score

    frame = driver.screenshot()
    taps: list[tuple[int, int]] = []

    # A panel may already be open. Tapping the row it belongs to CLOSES it, so
    # the row tap is only right when the panel is shut or showing someone else.
    open_panel = _hit(frame, specs, "player_panel_trade", threshold=0.80)
    already_correct = (
        open_panel is not None
        and score(panel_username(frame, reader), username) >= 0.72
    )

    if not already_correct:
        row = find_player_row(frame, reader, username)
        if row is None:
            return FlowStepResult(
                ok=False,
                action="send_trade_request",
                detail=f"{username!r} not in the lobby",
            )
        driver.tap(*row)
        taps.append(row)

    # Polled, not slept: the panel opens in anything from well under a second to
    # over two, and a fixed wait either wastes the fast case or fails the slow
    # one. A single 1.5s sleep here was measured failing against a panel that
    # was up by 2.5s.
    button = _await(
        lambda: _hit(driver.screenshot(), specs, "player_panel_trade", threshold=0.80),
        clock,
        settle_s,
    )
    if button is None:
        return FlowStepResult(
            ok=False, action="send_trade_request", detail="panel_has_no_trade_button",
            taps=taps,
        )

    driver.tap(*button.center)
    taps.append(button.center)
    pending = _await(
        lambda: detect_request_pending(driver.screenshot(), root=root), clock, settle_s
    )
    if pending is None:
        return FlowStepResult(
            ok=False, action="send_trade_request", detail="request_did_not_go_out",
            taps=taps,
        )
    return FlowStepResult(
        ok=True, action="send_trade_request", detail="pending", taps=taps
    )


def ensure_clean_lobby(
    driver: FlowDriver,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    settle_s: float = 1.5,
) -> FlowStepResult:
    """Get back to a lobby that can start a trade.

    A trade window or a pending request left over from a previous attempt
    swallows every leaderboard tap, so a new request silently does nothing. This
    clears whichever is in the way. It declines rather than accepts: leftovers
    belong to a leg that is no longer being tracked.
    """
    from screen_trader.trade_flow import (
        detect_trade_request,
        detect_trade_window,
        handle_trade_request,
    )

    clock = clock or SystemClock()
    specs = _specs(root)
    taps: list[tuple[int, int]] = []
    frame = driver.screenshot()

    if detect_trade_window(frame, root=root) is not None:
        button = _hit(frame, specs, "tw_decline", threshold=0.80, color=True)
        if button is None:
            return FlowStepResult(
                ok=False, action="clean_lobby", detail="decline_button_not_found"
            )
        driver.tap(*button.center)
        taps.append(button.center)
        clock.sleep(settle_s)
        frame = driver.screenshot()

    if detect_claim(frame, root=root) is not None:
        claim_all(driver, clock=clock, root=root)
        frame = driver.screenshot()

    if detect_request_pending(frame, root=root) is not None:
        result = cancel_request(driver, clock=clock, root=root)
        taps.extend(result.taps)
        frame = driver.screenshot()

    if detect_trade_request(frame, root=root) is not None:
        handle_trade_request(driver, policy="decline", clock=clock, root=root, frame=frame)
        frame = driver.screenshot()

    if not detect_lobby(frame, root=root):
        return FlowStepResult(ok=False, action="clean_lobby", detail="not_in_lobby", taps=taps)
    return FlowStepResult(ok=True, action="clean_lobby", detail="clear", taps=taps)


# Roblox kicks an idle client after 20 minutes; the bot sat through exactly that
# once and lost its session ("You were disconnected for being idle 20 minutes").
# Respawning resets the timer, and is safe to do only when nothing is in flight.
IDLE_RESPAWN_INTERVAL_S = 30.0
ROBLOX_MENU_ICON = (28, 22)


def detect_roblox_menu(frame: np.ndarray, *, root: Path | None = None) -> TemplateMatch | None:
    """The Roblox in-game menu is open.

    Measured across 28 frames, the tab row separates the two states cleanly:

        menu open     0.677  0.677
        menu closed   0.332 and below (n=26)

    0.80 sat above BOTH open readings, so an open menu read as closed - and the
    menu covers the leaderboard, so the bot then reported every player missing
    from a lobby it simply could not see.
    """
    return _hit(frame, _specs(root), "menu_tabs", threshold=0.50)


def close_roblox_menu(driver: FlowDriver) -> None:
    """Shut the menu with the key Roblox binds to it.

    The menu labels its own shortcuts - ESC Resume - so this needs no template
    and no coordinate, which matters because the menu is Roblox's own UI and
    scales with the device density rather than the render size.
    """
    from screen_trader.inventory_grid import _shell

    try:
        _shell(driver, "input", "keyevent", "KEYCODE_ESCAPE")
    except Exception as exc:
        logger.info("close_menu_failed reason=%s", exc)


def respawn(
    driver: FlowDriver,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    timeout_s: float = 6.0,
) -> FlowStepResult:
    """Open the Roblox menu and respawn, to clear Roblox's 20-minute idle kick.

    Every step is confirmed on screen rather than assumed: if the menu does not
    open, or Respawn is not where it should be, this backs out through Resume
    rather than leaving the menu open over the game.
    """
    clock = clock or SystemClock()
    specs = _specs(root)
    taps: list[tuple[int, int]] = []

    if detect_roblox_menu(driver.screenshot(), root=root) is None:
        driver.tap(*ROBLOX_MENU_ICON)
        taps.append(ROBLOX_MENU_ICON)
        if _await(lambda: detect_roblox_menu(driver.screenshot(), root=root), clock, timeout_s) is None:
            # The tap may have opened it anyway; an unseen menu left open covers
            # the leaderboard and blinds every lobby read that follows.
            close_roblox_menu(driver)
            return FlowStepResult(ok=False, action="respawn", detail="menu_did_not_open", taps=taps)

    frame = driver.screenshot()
    button = _hit(frame, specs, "menu_respawn_native", threshold=0.80)
    if button is None:
        # Backing out through the key rather than the button: the Resume crop
        # overlaps its own negatives (0.662 closed against 0.726 open), so a
        # threshold that finds it reliably would also fire without it.
        close_roblox_menu(driver)
        return FlowStepResult(ok=False, action="respawn", detail="no_respawn_button", taps=taps)

    driver.tap(*button.center)
    taps.append(button.center)

    # The confirmation is not optional: Respawn always raises "Are you sure you
    # want to respawn your character?", and the menu tabs are GONE behind it. So
    # "the menu closed" is satisfied by the dialog itself, and a respawn that
    # was never confirmed used to report success — the modal just sat there.
    confirm = _await(
        lambda: _hit(driver.screenshot(), specs, "respawn_confirm_native", threshold=0.80),
        clock,
        timeout_s,
    )
    if confirm is None:
        close_roblox_menu(driver)
        return FlowStepResult(
            ok=False, action="respawn", detail="no_confirm_dialog", taps=taps
        )

    driver.tap(*confirm.center)
    taps.append(confirm.center)

    # Success is the dialog going away, which only happens once it is answered.
    gone = _await(
        lambda: _hit(driver.screenshot(), specs, "respawn_confirm_native", threshold=0.80)
        is None,
        clock,
        timeout_s,
    )
    return FlowStepResult(
        ok=bool(gone), action="respawn",
        detail="respawned" if gone else "confirm_dialog_stuck", taps=taps,
    )
