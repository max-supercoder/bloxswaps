"""Trade request / window / reconnect handlers (spec §36.3)."""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal, Protocol

import numpy as np

from agent.clock import Clock, SystemClock
from agent.cooldown import AcceptCooldown
from agent.hit_targets import point
from agent.templates_registry import list_templates, resolve_template_root
from agent.vision import TemplateMatch, detect_accept_ready, match_named

logger = logging.getLogger(__name__)

DEFAULT_THRESHOLD = 0.85
POLL_S = 0.35

TradePolicy = Literal["accept", "decline"]
TradeWindowKind = Literal["empty", "filled_cooldown", "filled_ready", "confirm"]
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
    """Trade-request sidebar / full frame visible."""
    specs = _specs(root)
    return (
        _hit(frame, specs, "trade_request", threshold=0.80)
        or _hit(frame, specs, "trade_request_accept", threshold=0.85)
        or _hit(frame, specs, "trade_request_sidebar", threshold=0.70)
    )


def detect_trade_window(
    frame: np.ndarray, *, root: Path | None = None
) -> TradeWindowKind | None:
    """Classify trade-window UI.

    Full-frame ``trade_window_confirm`` collides with ``filled_ready`` (~0.99).
    Confirm is therefore gated on the ``are you sure`` button crop.
    """
    specs = _specs(root)
    if _hit(frame, specs, "trade_window_are_you_sure", threshold=0.85) is not None:
        return "confirm"

    ready = _hit(frame, specs, "trade_window_filled_ready", threshold=0.85)
    cool = _hit(frame, specs, "trade_window_filled_cooldown", threshold=0.85)
    if ready is not None and cool is not None:
        return "filled_ready" if ready.score >= cool.score else "filled_cooldown"
    if ready is not None:
        return "filled_ready"
    if cool is not None:
        return "filled_cooldown"
    if _hit(frame, specs, "trade_window_empty", threshold=0.80) is not None:
        return "empty"
    return None


def detect_disconnect(
    frame: np.ndarray, *, root: Path | None = None
) -> TemplateMatch | None:
    specs = _specs(root)
    return _hit(frame, specs, "disconnect", threshold=0.80)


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


def handle_trade_request(
    driver: FlowDriver,
    *,
    policy: TradePolicy = "accept",
    clock: Clock | None = None,
    root: Path | None = None,
    timeout_s: float = 15.0,
    settle_s: float = 0.5,
    frame: np.ndarray | None = None,
) -> FlowStepResult:
    """Accept or decline a visible trade request via pinned hit targets."""
    clock = clock or SystemClock()
    if policy not in ("accept", "decline"):
        raise ValueError(f"policy must be accept|decline, got {policy!r}")

    if frame is None:
        frame = driver.screenshot()
    hit = detect_trade_request(frame, root=root)
    if hit is None:
        return FlowStepResult(ok=True, action="trade_request", detail="not_shown")

    action_id = "accept_request" if policy == "accept" else "decline_request"
    x, y = point(action_id)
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
) -> FlowStepResult:
    """Wait through Accept cooldown, tap Accept when ready, then confirm.

    MUST NOT tap ``accept_trade`` while ``AcceptCooldown.can_accept()`` is False
    or ``detect_accept_ready`` reports False.

    ``frame`` — optional already-captured screenshot (avoids live race when
    ``run_trade_step`` classified this scene on a prior grab). Transient misses
    are tolerated up to ``max_misses`` before ``not_in_window``.
    """
    clock = clock or SystemClock()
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
                return FlowStepResult(
                    ok=True,
                    action="trade_window",
                    detail="completed_no_confirm",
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
            cx, cy = point("confirm_trade")
            driver.tap(cx, cy)
            taps.append((cx, cy))
            clock.sleep(POLL_S)
            return FlowStepResult(
                ok=True, action="trade_window", detail="confirmed", taps=taps
            )

        _note_filled_transition(cooldown, kind=kind, last_kind=last_kind)
        last_kind = kind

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
            ax, ay = point("accept_trade")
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

    x, y = point("tap_reconnect")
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
