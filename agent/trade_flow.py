"""Trade request / window / reconnect handlers (spec §36.3)."""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal, Protocol

import numpy as np

from agent.clock import Clock, SystemClock
from agent.cooldown import AcceptCooldown
from agent.templates_registry import list_templates, resolve_template_root
from agent.trade_window import (
    ACCEPT_READY_GREEN_FRACTION,
    green_fraction,
    offer_count,
)
from agent.vision import TemplateMatch, detect_accept_ready, match_named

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
        _hit(frame, specs, "tr_incoming_header", threshold=0.80)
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
    # The corpus is captured at 1600x900 and matched against an 800x450 render,
    # and resampling costs fidelity: the button peaks at 0.81, not the ~0.99 of
    # a native match. Measured on a live idle-kick frame against 15 modal-free
    # frames, whose best was 0.355.
    return _hit(frame, specs, "reconnect_button", threshold=0.75)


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


def incoming_request_sender(frame: np.ndarray, reader) -> str:
    """Who sent the incoming trade request, or "" if unreadable."""
    from agent.trade_window import Box

    screen = (frame.shape[1], frame.shape[0])
    return reader.read(Box(*INCOMING_SENDER_BOX).scaled(screen).crop(frame)).strip()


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
            from agent.item_match import score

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
    if button is None:
        return FlowStepResult(
            ok=False, action="trade_request", detail=f"{policy}_button_not_found"
        )
    x, y = button.center
    driver.tap(x, y)
    taps = [(x, y)]
    clock.sleep(settle_s)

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


def _verify_against_leg(frame, reader, expected_bot, expected_partner) -> str | None:
    """Refusal reason if the window is not exactly the leg, else None.

    With no leg and no reader there is nothing to check against, and a tap here
    either arms or commits a real trade. So the absence of expectations is a
    refusal, not a free pass: this function is called immediately before both
    taps precisely because the partner can edit until the moment they commit.
    """
    from agent.trade_validation import offer_mismatch
    from agent.trade_window import read_offer

    if expected_bot is None or expected_partner is None or reader is None:
        return "no leg to verify the window against"

    for side, expected in (("bot", expected_bot), ("partner", expected_partner)):
        problem = offer_mismatch(read_offer(frame, reader, side), expected)
        if problem is not None:
            return f"{side} offer does not match the leg: {problem}"
    return None


def _note_filled_transition(
    cooldown: AcceptCooldown,
    *,
    kind: TradeWindowKind,
    last_kind: TradeWindowKind | None,
) -> None:
    """Reset AcceptCooldown when filled cooldown chrome appears (offer change)."""
    if kind == "filled_cooldown" and last_kind != "filled_cooldown":
        cooldown.note_offer_change(side="either")


def handle_trade_window(
    driver: FlowDriver,
    cooldown: AcceptCooldown,
    *,
    clock: Clock | None = None,
    root: Path | None = None,
    timeout_s: float = 60.0,
    frame: np.ndarray | None = None,
    max_misses: int = 5,
    reader=None,
    expected_bot: list[tuple[str, int]] | None = None,
    expected_partner: list[tuple[str, int]] | None = None,
) -> FlowStepResult:
    """Wait through Accept cooldown, tap Accept when ready, then confirm.

    MUST NOT tap ``accept_trade`` while ``AcceptCooldown.can_accept()`` is False
    or ``detect_accept_ready`` reports False.

    ``frame`` — optional already-captured screenshot (avoids live race when
    ``run_trade_step`` classified this scene on a prior grab). Transient misses
    are tolerated up to ``max_misses`` before ``not_in_window``.
    """
    clock = clock or SystemClock()
    specs = _specs(root)
    taps: list[tuple[int, int]] = []
    deadline = clock.now() + timeout_s
    last_kind: TradeWindowKind | None = None
    accepted = False
    pending = frame
    misses = 0

    while clock.now() < deadline:
        if pending is not None:
            frame = pending
            pending = None
        else:
            frame = driver.screenshot()
        kind = detect_trade_window(frame, root=root)

        if kind is None:
            if accepted:
                # The window closed after this bot armed ACCEPT but before it
                # ever reached the commit prompt. Nothing was committed, so this
                # is not a completed trade and must not be reported as one — a
                # caller that settles on ok=True would credit a trade that never
                # happened.
                return FlowStepResult(
                    ok=False,
                    action="trade_window",
                    detail="closed_before_commit",
                    taps=taps,
                )
            misses += 1
            if misses >= max_misses:
                return FlowStepResult(
                    ok=False, action="trade_window", detail="not_in_window", taps=taps
                )
            clock.sleep(POLL_S)
            continue
        misses = 0

        if kind == "confirm":
            refusal = _verify_against_leg(
                frame, reader, expected_bot, expected_partner
            )
            if refusal is not None:
                return FlowStepResult(
                    ok=False, action="trade_window", detail=refusal, taps=taps
                )
            # Tap the button where it was found. The static coordinate scaled
            # linearly to (577,356) at 800x450, while ARE YOU SURE? occupies
            # y313-345 and DECLINE starts at y355 — the tap lands past the
            # confirm button and on DECLINE, cancelling the trade the bot just
            # accepted while still reporting "confirmed".
            # Native capture first. The 1600x900 crop scores 0.715 on a real
            # 800x450 confirm frame, under its own 0.75 gate, so on its own the
            # commit is unreachable and the bot strands itself half-accepted.
            button = _hit(frame, specs, "tw_are_you_sure", threshold=0.80, color=True) or _hit(
                frame, specs, "trade_window_are_you_sure", threshold=0.75
            )
            if button is None:
                return FlowStepResult(
                    ok=False,
                    action="trade_window",
                    detail="confirm_button_not_found",
                    taps=taps,
                )
            cx, cy = button.center
            driver.tap(cx, cy)
            taps.append((cx, cy))
            clock.sleep(POLL_S)
            return FlowStepResult(
                ok=True, action="trade_window", detail="confirmed", taps=taps
            )

        _note_filled_transition(cooldown, kind=kind, last_kind=last_kind)
        last_kind = kind

        if kind == "bot_accepted":
            # Observed, not remembered: an agent that restarted mid-trade has no
            # `accepted` flag, and CANCEL sits in the same box ACCEPT did, so
            # without this it would tap again and withdraw its own acceptance.
            accepted = True
            clock.sleep(POLL_S)
            continue

        if accepted:
            clock.sleep(POLL_S)
            continue

        if kind == "empty":
            clock.sleep(POLL_S)
            continue

        visual_ready = detect_accept_ready(frame, root=root)
        blocked = (
            kind == "filled_cooldown"
            or visual_ready is False
            or not cooldown.can_accept()
        )
        if blocked:
            if not cooldown.can_accept():
                cooldown.wait_until_ready()
            else:
                clock.sleep(POLL_S)
            continue

        # kind == filled_ready, visual ready, cooldown clear
        if kind == "filled_ready" and visual_ready is True and cooldown.can_accept():
            refusal = _verify_against_leg(
                frame, reader, expected_bot, expected_partner
            )
            if refusal is not None:
                return FlowStepResult(
                    ok=False, action="trade_window", detail=refusal, taps=taps
                )
            # Same reason as confirm: never tap a linearly scaled point in the
            # trade UI. The green ACCEPT is the only acceptable target, and if it
            # cannot be located the bot must not tap at all.
            button = _hit(frame, specs, "tw_accept_ready", threshold=0.80, color=True)
            if button is None:
                clock.sleep(POLL_S)
                continue
            ax, ay = button.center
            driver.tap(ax, ay)
            taps.append((ax, ay))
            accepted = True
            clock.sleep(0.5)
            continue

        clock.sleep(POLL_S)

    detail = "confirm_timeout" if accepted else "accept_timeout"
    return FlowStepResult(ok=False, action="trade_window", detail=detail, taps=taps)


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


def run_trade_step(
    driver: FlowDriver,
    *,
    cooldown: AcceptCooldown | None = None,
    policy: TradePolicy = "accept",
    clock: Clock | None = None,
    root: Path | None = None,
    window_timeout_s: float = 60.0,
    request_timeout_s: float = 15.0,
) -> FlowStepResult:
    """Classify current frame once and dispatch the matching handler.

    Passes the classified frame into the handler so live ADB does not race a
    second screenshot that can miss a brief trade window.
    """
    clock = clock or SystemClock()
    cooldown = cooldown or AcceptCooldown(clock=clock)
    frame = driver.screenshot()
    scene = classify_trade_scene(frame, root=root)
    logger.info("scene_classified name=trade:%s", scene)

    if scene == "disconnect":
        result = ensure_reconnect(driver, clock=clock, root=root, frame=frame)
        logger.info(
            "trade_step_outcome action=%s detail=%s ok=%s taps=%s",
            result.action,
            result.detail,
            result.ok,
            result.taps,
        )
        return result

    if scene == "request":
        result = handle_trade_request(
            driver,
            policy=policy,
            clock=clock,
            root=root,
            timeout_s=request_timeout_s,
            frame=frame,
        )
        logger.info(
            "trade_step_outcome action=%s detail=%s ok=%s taps=%s",
            result.action,
            result.detail,
            result.ok,
            result.taps,
        )
        return result

    if scene == "window":
        result = handle_trade_window(
            driver,
            cooldown,
            clock=clock,
            root=root,
            timeout_s=window_timeout_s,
            frame=frame,
        )
        logger.info(
            "trade_step_outcome action=%s detail=%s ok=%s taps=%s",
            result.action,
            result.detail,
            result.ok,
            result.taps,
        )
        return result

    logger.info("trade_step_outcome action=trade_step detail=none ok=True")
    return FlowStepResult(ok=True, action="trade_step", detail="none")
