"""Trade request / window / reconnect handlers (spec §36.3)."""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal, Protocol

import numpy as np

from screen_trader.clock import Clock, SystemClock
from screen_trader.templates_registry import list_templates, resolve_template_root
from screen_trader.trade_window import (
    ACCEPT_READY_GREEN_FRACTION,
    Box,
    green_fraction,
    offer_count,
)
from screen_trader.vision import TemplateMatch, match_named

logger = logging.getLogger(__name__)

DEFAULT_THRESHOLD = 0.85
POLL_S = 0.35

TradePolicy = Literal["accept", "decline"]
TradeWindowKind = Literal[
    "open",
    "empty",
    "filled_cooldown",
    "filled_ready",
    "bot_accepted",
    "confirm",
]
TradeSceneKind = Literal["request", "window", "disconnect", "none"]


class FlowDriver(Protocol):
    def screenshot(self) -> np.ndarray: ...

    def tap(self, x: int, y: int) -> None: ...


@dataclass
class FlowStepResult:
    ok: bool
    action: str
    detail: str = ""
    taps: list[tuple[int, int]] = field(default_factory=list)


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


def detect_trade_request(
    frame: np.ndarray, *, root: Path | None = None
) -> TemplateMatch | None:
    """An INCOMING trade request is on screen.

    Anchored on the "NEW TRADE REQUEST FROM:" header, captured natively. The
    1600x900 captures are kept behind it only for frames from before the density
    change; on a live dpi-120 frame they score ~0.3.
    """
    specs = _specs(root)
    return (
        # The Accept button first: it exists ONLY while a request is incoming,
        # it is a fixed size, and it carries no text that changes. The header
        # anchor below contains the REQUESTER'S NAME, so it only ever matched
        # the player it was captured from - measured 0.603 against a live
        # request from another account, under its own 0.80 gate, while this
        # button scored 1.000 on the same frame.
        _hit(frame, specs, "tr_incoming_accept", threshold=0.85, color=True)
        or _hit(frame, specs, "tr_incoming_header", threshold=0.80)
        or _hit(frame, specs, "trade_request", threshold=0.80)
        or _hit(frame, specs, "trade_request_accept", threshold=0.85)
        or _hit(frame, specs, "trade_request_sidebar", threshold=0.70)
    )


def detect_trade_window_open(frame: np.ndarray, *, root: Path | None = None) -> bool:
    """Whether a trade window is on screen at all.

    Anchored on the "YOUR OFFER" heading, which is present in every state of the
    window. The 1600x900 full-frame captures cannot do this at 800x450: a live
    trade window scored 0.35 against them and classify_scene called it ``lobby``
    while a real trade was open on screen.
    """
    return _hit(frame, _specs(root), "tw_your_offer", threshold=0.80) is not None


def detect_trade_window(
    frame: np.ndarray, *, root: Path | None = None
) -> TradeWindowKind | None:
    """Classify trade-window UI.

    Presence is decided by the native "YOUR OFFER" anchor, and state by the
    button, in that order. The three full-frame captures this used to try first
    are 1600x900 and score ~0.2 against an 800x450 render, so they could only
    ever fail — 80ms of guaranteed-miss template matching on every tick, against
    the 4.6ms the anchor costs.

    Returns ``"open"`` when the window is present but its state is not one this
    can name. Callers must treat that as "observe, do not act": naming a state
    that was not actually read is how a bot accepts a window it never saw.
    """
    specs = _specs(root)
    if not detect_trade_window_open(frame, root=root):
        return None

    # Commit prompt first: it replaces the button entirely, so it must be tested
    # before anything that reads the button's colour.
    # ARE YOU SURE? is green and sits in the ACCEPT button's exact box, so the
    # colour test cannot separate them — mistaking one for the other taps a
    # COMMIT while believing it is an accept. The native capture scores 1.000;
    # the 1600x900 crop managed only 0.744 here, six thousandths under its own
    # threshold, so it is kept as a fallback and not relied on.
    if (
        _hit(frame, specs, "tw_are_you_sure", threshold=0.80) is not None
        or _hit(frame, specs, "trade_window_are_you_sure", threshold=0.75) is not None
    ):
        return "confirm"
    # Cooldown two ways. The notice itself is definitive where a native capture
    # exists (1.000 against 0.29-0.35 elsewhere). Absence of a button is the
    # fallback that needs no template: while the countdown runs, "Please wait (N)
    # before accepting." replaces the ACCEPT button outright, so there is nothing
    # to locate. Measured green inside the located button — empty 0.000, ready
    # 0.90-0.93 — separates the rest.
    # This bot has already accepted and is waiting on the partner. Worth its own
    # state rather than falling through to "open": the button here is CANCEL, in
    # the same box as ACCEPT, and an agent that restarted mid-trade would
    # otherwise have no way to know it must not accept again.
    if _hit(frame, specs, "tw_cancel", threshold=0.80, color=True) is not None:
        return "bot_accepted"
    if _hit(frame, specs, "tw_cooldown", threshold=0.80) is not None:
        return "filled_cooldown"
    button = _hit(frame, specs, "tw_accept_ready", threshold=0.60, color=True) or _hit(
        frame, specs, "tw_accept", threshold=0.60, color=True
    )
    if button is None:
        return "filled_cooldown"
    x, y = button.loc_xy
    width, height = button.size_wh
    if green_fraction(frame[y : y + height, x : x + width]) >= ACCEPT_READY_GREEN_FRACTION:
        return "filled_ready"
    # Nothing on either side is a state worth naming, and it is read from the
    # slots rather than a whole-frame template, so it holds at any resolution.
    if offer_count(frame, "bot") == 0 and offer_count(frame, "partner") == 0:
        return "empty"
    # Window is up, items are in it, but the button is neither green nor
    # counting down — a state with no native capture yet (CANCEL after this bot
    # accepted). Naming it would be a guess.
    return "open"


def detect_disconnect(
    frame: np.ndarray, *, root: Path | None = None
) -> TemplateMatch | None:
    """Detect the Disconnected modal by its Reconnect button.

    The full-frame ``disconnect`` capture carries the game world behind the
    modal, so it only matches when that background matches too — 0.08 against a
    live disconnect on another map. The button crop is the invariant part.
    """
    specs = _specs(root)
    # The modal is only MOSTLY opaque - the map shows through it faintly - so
    # the crop scores by how similar the map behind it is, not just by the
    # button. Measured across 21 frames, matching at its own scale and origin:
    #
    #   with the modal      0.810  0.810  0.837  1.000  1.000
    #   without it (16)     0.525 and below
    #
    # 0.85 sat inside the positive range and rejected three real disconnects,
    # which left the bot sitting on a modal it could not see. The gap between
    # the two populations is 0.525 to 0.810, so the bar goes in the middle.
    return _hit(frame, specs, "dc_reconnect", threshold=0.75) or _hit(
        frame, specs, "reconnect_button", threshold=0.75
    )


def classify_trade_scene(
    frame: np.ndarray, *, root: Path | None = None
) -> TradeSceneKind:
    """Pick the highest-priority trade-related scene for one frame."""
    if detect_disconnect(frame, root=root) is not None:
        return "disconnect"
    if detect_trade_window(frame, root=root) is not None:
        return "window"
    if detect_trade_request(frame, root=root) is not None:
        return "request"
    return "none"


# The sender's name on an incoming request, directly under the header. This is
# NOT the trade window's partner header — a different panel in a different place.
INCOMING_SENDER_BOX = (620, 106, 150, 26)


# The sender's name sits directly under the heading, one heading-height down and
# about six tenths of one tall. Measured on a live request at 800x450.
SENDER_NAME_DY = 1.0
SENDER_NAME_DH = 0.6


def request_sender_box(header: TemplateMatch) -> Box:
    """Where the sender's name is, placed from the heading that was found."""
    x, y = header.loc_xy
    width, height = header.size_wh
    return Box(x, y + round(SENDER_NAME_DY * height), width, max(1, round(SENDER_NAME_DH * height)))


def incoming_request_sender(frame: np.ndarray, reader) -> str:
    """Who sent the incoming trade request, or "" if unreadable.

    Placed from the heading rather than from a stored box. MM2 moved the name
    onto its own line, so the stored box now covers the HEADING - it read back
    "NEW TRADE REQUEST FRC", which matches no username, and every request was
    declined as an impersonator. The heading is the one part that matches
    reliably, and everything in the panel is positioned from it.
    """
    header = _hit(frame, _specs(None), "tr_incoming_header", threshold=0.70)
    if header is None:
        return ""
    return reader.read(request_sender_box(header).crop(frame)).strip()


# Where Accept and Decline sit relative to the request heading, in units of the
# heading itself. Measured on a live 800x450 request: two heading-heights below
# its top, and 0.32 / 0.81 of its width across.
#
# Anchored on the heading because the buttons cannot be matched directly —
# Roblox sizes a button's box with the layout and the glyphs inside it with the
# device density, so a corpus crop of one is the wrong shape on any device with
# a different density and peaks at 0.50. The heading is all text and scales as
# one, so it still matches, and it carries the scale the offsets need.
REQUEST_BUTTON_DY = 2.0
REQUEST_BUTTON_DX = {"accept": 0.318, "decline": 0.806}


def request_button(header: TemplateMatch, which: str) -> tuple[int, int]:
    """Tap point for Accept or Decline, placed from the heading that was found."""
    if which not in REQUEST_BUTTON_DX:
        raise ValueError(f"which must be accept|decline, got {which!r}")
    x, y = header.loc_xy
    width, height = header.size_wh
    return (
        round(x + REQUEST_BUTTON_DX[which] * width),
        round(y + REQUEST_BUTTON_DY * height),
    )


def handle_trade_request(
    driver: FlowDriver,
    *,
    policy: TradePolicy = "accept",
    clock: Clock | None = None,
    root: Path | None = None,
    timeout_s: float = 15.0,
    settle_s: float = 0.5,
    frame: np.ndarray | None = None,
    reader=None,
    expected_sender: str | None = None,
) -> FlowStepResult:
    """Accept or decline a visible trade request.

    ``expected_sender`` is who the bot is waiting on. Anyone else's request is
    declined rather than accepted: opening a window with the wrong player takes
    the bot out of the lobby and puts it in a trade the backend knows nothing
    about. An unreadable name is not treated as a mismatch — it is left alone
    for a later frame, because OCR failing is not evidence of an impostor.
    """
    clock = clock or SystemClock()
    if policy not in ("accept", "decline"):
        raise ValueError(f"policy must be accept|decline, got {policy!r}")

    if frame is None:
        frame = driver.screenshot()
    specs = _specs(root)
    hit = detect_trade_request(frame, root=root)
    if hit is None:
        return FlowStepResult(ok=True, action="trade_request", detail="not_shown")

    # Tap the button where it was found. A static coordinate is scaled by the
    # frame's resolution ratio, and Roblox does not scale its UI that way: the
    # same construction put the Reconnect tap 20px past its button. Refuse
    # rather than tap a guessed point — a stray tap in the trade UI is not free.
    if policy == "accept" and expected_sender is not None and reader is not None:
        sender = incoming_request_sender(frame, reader)
        if sender:
            from screen_trader.item_match import score

            if score(sender, expected_sender) < 0.72:
                policy = "decline"
                logger.info(
                    "declining request from %r, waiting on %r", sender, expected_sender
                )

    native = "tr_incoming_accept" if policy == "accept" else "tr_incoming_decline"
    legacy = "trade_request_accept" if policy == "accept" else "trade_request_decline"
    button = _hit(frame, specs, native, threshold=0.80, color=True) or _hit(
        frame, specs, legacy, threshold=0.75
    )
    if button is not None:
        x, y = button.center
    else:
        header = _hit(frame, specs, "tr_incoming_header", threshold=0.70)
        if header is None:
            return FlowStepResult(
                ok=False, action="trade_request", detail=f"{policy}_button_not_found"
            )
        x, y = request_button(header, policy)
    driver.tap(x, y)
    taps = [(x, y)]
    # No settle here. The loop below already polls at POLL_S for exactly the
    # condition this slept for, so the sleep only guaranteed the fast case was
    # never taken - on the critical path of every user-initiated trade.
    deadline = clock.now() + timeout_s
    while clock.now() < deadline:
        frame = driver.screenshot()
        if policy == "accept":
            if detect_trade_window(frame, root=root) is not None:
                return FlowStepResult(
                    ok=True,
                    action="trade_request",
                    detail="accepted_window",
                    taps=taps,
                )
            if detect_trade_request(frame, root=root) is None:
                return FlowStepResult(
                    ok=True,
                    action="trade_request",
                    detail="accepted_cleared",
                    taps=taps,
                )
        else:
            if detect_trade_request(frame, root=root) is None:
                return FlowStepResult(
                    ok=True,
                    action="trade_request",
                    detail="declined",
                    taps=taps,
                )
        clock.sleep(POLL_S)

    return FlowStepResult(
        ok=False,
        action="trade_request",
        detail="verify_timeout",
        taps=taps,
    )


def leave_trade_window(
    driver: FlowDriver,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    frame: np.ndarray | None = None,
) -> FlowStepResult:
    """Decline a trade window this bot has no business being in.

    Only ever for a window with NO leg behind it. A window that belongs to a
    live trade is the trade FSM's to close, and one that has been committed must
    never be touched at all.
    """
    clock = clock or SystemClock()
    if frame is None:
        frame = driver.screenshot()

    button = _hit(frame, _specs(root), "tw_decline", threshold=0.70, color=True)
    if button is None:
        return FlowStepResult(
            ok=False, action="leave_trade_window", detail="decline_button_not_located"
        )

    driver.tap(*button.center)
    clock.sleep(1.2)
    gone = detect_trade_window(driver.screenshot(), root=root) is None
    return FlowStepResult(
        ok=gone,
        action="leave_trade_window",
        detail="left" if gone else "window_still_open",
        taps=[button.center],
    )


def ensure_reconnect(
    driver: FlowDriver,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    settle_s: float = 0.5,
    frame: np.ndarray | None = None,
) -> FlowStepResult:
    """Tap Reconnect when the disconnect modal is visible; else no-op success."""
    clock = clock or SystemClock()
    if frame is None:
        frame = driver.screenshot()
    hit = detect_disconnect(frame, root=root)
    if hit is None:
        return FlowStepResult(ok=True, action="reconnect", detail="not_shown")

    # Tap where the button was actually found, not where a static target says it
    # should be. The static coordinate is scaled by the frame's resolution ratio,
    # but Roblox scales its UI on its own steps: at 800x450 that put the tap 20px
    # low, just past the button's bottom edge, and the modal never cleared.
    x, y = hit.center
    driver.tap(x, y)
    clock.sleep(settle_s)
    return FlowStepResult(
        ok=True,
        action="reconnect",
        detail="tapped",
        taps=[(x, y)],
    )
