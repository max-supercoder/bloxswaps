"""Minimal Scene FSM: classify + legal-transition guard + tick dispatch.

Class U (2-observation) / Class V (post-action) confirmation is deferred —
see emu-screen-reader-bot.md §36.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
from typing import Literal, Protocol

import numpy as np

from agent.clock import Clock, SystemClock
from agent.cooldown import AcceptCooldown
from agent.lobby_flow import (
    claim_all,
    detect_claim,
    detect_device_select,
    detect_join_prompt,
    detect_lobby,
    dismiss_join_prompt,
    tap_tablet_choice,
)
from agent.templates_registry import list_templates, resolve_template_root
from agent.trade_flow import (
    detect_disconnect,
    detect_trade_request,
    detect_trade_window,
    ensure_reconnect,
    handle_trade_request,
    handle_trade_window,
)
from agent.unknown_scene import capture_unknown
from agent.vision import TemplateMatch, match_named

logger = logging.getLogger(__name__)

TradePolicy = Literal["accept", "decline"]
DEFAULT_THRESHOLD = 0.85


class Scene(str, Enum):
    """Practical scene labels for the minimal poll FSM."""

    DISCONNECT = "disconnect"
    TRADE_WINDOW = "trade_window"
    TRADE_REQUEST = "trade_request"
    DEVICE_SELECT = "device_select"
    JOIN_PROMPT = "join_prompt"
    CLAIM = "claim"
    LOADING = "loading"
    LOBBY = "lobby"
    UNKNOWN = "unknown"


# Allowed next scenes from each current scene (practical labels ≈ §8 subset).
# DISCONNECT and UNKNOWN are always legal *targets* (handled in is_legal_transition).
ALLOWED_NEXT: dict[Scene, frozenset[Scene]] = {
    Scene.LOBBY: frozenset(
        {
            Scene.LOBBY,
            Scene.TRADE_REQUEST,
            Scene.TRADE_WINDOW,
            Scene.DEVICE_SELECT,
            Scene.JOIN_PROMPT,
            Scene.CLAIM,
            Scene.LOADING,
        }
    ),
    Scene.TRADE_REQUEST: frozenset(
        {
            Scene.TRADE_REQUEST,
            Scene.TRADE_WINDOW,
            Scene.LOBBY,
            Scene.LOADING,
        }
    ),
    Scene.TRADE_WINDOW: frozenset(
        {
            Scene.TRADE_WINDOW,
            Scene.LOBBY,
            Scene.CLAIM,
            Scene.LOADING,
        }
    ),
    Scene.DEVICE_SELECT: frozenset(
        {
            Scene.DEVICE_SELECT,
            Scene.JOIN_PROMPT,
            Scene.LOADING,
            Scene.LOBBY,
        }
    ),
    Scene.CLAIM: frozenset(
        {
            Scene.CLAIM,
            Scene.LOBBY,
            Scene.TRADE_REQUEST,
            Scene.LOADING,
        }
    ),
    Scene.JOIN_PROMPT: frozenset(
        {
            Scene.JOIN_PROMPT,
            Scene.DEVICE_SELECT,
            Scene.LOADING,
            Scene.LOBBY,
        }
    ),
    Scene.LOADING: frozenset(
        {
            Scene.LOADING,
            Scene.LOBBY,
            Scene.DEVICE_SELECT,
            Scene.TRADE_REQUEST,
            Scene.TRADE_WINDOW,
        }
    ),
    Scene.DISCONNECT: frozenset(
        {
            Scene.DISCONNECT,
            Scene.LOADING,
            Scene.LOBBY,
            Scene.DEVICE_SELECT,
        }
    ),
    # From unknown, any recovery scene is legal.
    Scene.UNKNOWN: frozenset(Scene),
}


class FlowDriver(Protocol):
    def screenshot(self) -> np.ndarray: ...

    def tap(self, x: int, y: int) -> None: ...


@dataclass(frozen=True)
class TransitionDecision:
    accepted: bool
    from_scene: Scene | None
    to_scene: Scene
    reason: str


@dataclass
class StateMachine:
    """Tracks current scene and rejects illegal jumps (no Class U/V yet)."""

    scene: Scene | None = None
    illegal_count: int = 0

    def consider(self, candidate: Scene) -> TransitionDecision:
        """Accept or reject a classified candidate relative to ``self.scene``.

        On accept, advances ``self.scene`` (including UNKNOWN). On reject,
        leaves ``self.scene`` unchanged and increments ``illegal_count``.
        """
        if self.scene is None:
            decision = TransitionDecision(
                accepted=True,
                from_scene=None,
                to_scene=candidate,
                reason="boot",
            )
            self.scene = candidate
            return decision

        if is_legal_transition(self.scene, candidate):
            reason = "ok"
            if candidate == Scene.DISCONNECT and candidate not in ALLOWED_NEXT.get(
                self.scene, frozenset()
            ):
                reason = "disconnect_any"
            elif candidate == Scene.UNKNOWN:
                reason = "unknown_soft"
            decision = TransitionDecision(
                accepted=True,
                from_scene=self.scene,
                to_scene=candidate,
                reason=reason,
            )
            self.scene = candidate
            return decision

        self.illegal_count += 1
        decision = TransitionDecision(
            accepted=False,
            from_scene=self.scene,
            to_scene=candidate,
            reason="illegal",
        )
        logger.warning(
            "illegal_transition from=%s to=%s count=%s",
            self.scene.value,
            candidate.value,
            self.illegal_count,
        )
        return decision


def is_legal_transition(current: Scene | None, candidate: Scene) -> bool:
    """Return True if ``current → candidate`` is allowed.

    Rules:
    - First observation (``current is None``) always legal.
    - ``UNKNOWN`` and ``DISCONNECT`` are always legal targets.
    - Otherwise candidate must be in ``ALLOWED_NEXT[current]``.
    """
    if current is None:
        return True
    if candidate in (Scene.UNKNOWN, Scene.DISCONNECT):
        return True
    return candidate in ALLOWED_NEXT.get(current, frozenset())


@dataclass
class TickResult:
    ok: bool
    scene: Scene
    action: str
    detail: str = ""
    taps: list[tuple[int, int]] = field(default_factory=list)
    unknown_path: Path | None = None
    from_scene: Scene | None = None
    transition_accepted: bool = True
    # What a claim actually paid out. This is the receiving side's only
    # first-hand record of a completed trade, so it is carried out of the tick
    # rather than logged and dropped.
    claimed: list[tuple[str, int]] = field(default_factory=list)


def _specs(root: Path | None = None):
    return list_templates(resolve_template_root(root) if root is None else root)


def _hit(
    frame: np.ndarray,
    specs: dict,
    tid: str,
    *,
    threshold: float = DEFAULT_THRESHOLD,
) -> TemplateMatch | None:
    spec = specs.get(tid)
    if spec is None or not spec.path.is_file():
        return None
    return match_named(frame, spec, threshold=threshold)


def detect_loading(frame: np.ndarray, *, root: Path | None = None) -> TemplateMatch | None:
    """Loading / teleport splash (transient)."""
    specs = _specs(root)
    return _hit(frame, specs, "loading_1", threshold=0.75) or _hit(
        frame, specs, "loading_2", threshold=0.75
    )


def classify_scene(frame: np.ndarray, *, root: Path | None = None) -> Scene:
    """Pick the highest-priority scene for one frame.

    Priority: disconnect → trade window → trade request → join prompt →
    device select → loading → lobby → unknown.
    """
    if detect_disconnect(frame, root=root) is not None:
        return Scene.DISCONNECT
    if detect_trade_window(frame, root=root) is not None:
        return Scene.TRADE_WINDOW
    if detect_trade_request(frame, root=root) is not None:
        return Scene.TRADE_REQUEST
    if detect_claim(frame, root=root) is not None:
        return Scene.CLAIM
    if detect_join_prompt(frame, root=root) is not None:
        return Scene.JOIN_PROMPT
    if detect_device_select(frame, root=root) is not None:
        return Scene.DEVICE_SELECT
    if detect_loading(frame, root=root) is not None:
        return Scene.LOADING
    if detect_lobby(frame, root=root):
        return Scene.LOBBY
    return Scene.UNKNOWN


def tick(
    driver: FlowDriver,
    *,
    cooldown: AcceptCooldown | None = None,
    policy: TradePolicy = "accept",
    clock: Clock | None = None,
    root: Path | None = None,
    window_timeout_s: float = 60.0,
    request_timeout_s: float = 15.0,
    unknown_dir: Path | str | None = None,
    serial: str | None = None,
    sm: StateMachine | None = None,
    reader=None,
) -> TickResult:
    """Screenshot once, classify, guard legality, dispatch or soft-capture.

    Passes the classified frame into trade handlers so live ADB does not race a
    second grab. Unknown is soft: capture + log + continue (never abort).
    Illegal transitions (when ``sm`` is set): log, soft-capture evidence, skip
    handlers, leave prior scene on the machine.
    """
    clock = clock or SystemClock()
    cooldown = cooldown or AcceptCooldown(clock=clock)
    frame = driver.screenshot()
    scene = classify_scene(frame, root=root)
    logger.info("scene_classified name=%s", scene.value)

    from_scene: Scene | None = sm.scene if sm is not None else None
    if sm is not None:
        decision = sm.consider(scene)
        if not decision.accepted:
            cap = capture_unknown(
                frame,
                reason="illegal_transition",
                out_dir=unknown_dir,
                scene_label=f"{decision.from_scene.value}->{scene.value}"
                if decision.from_scene
                else scene.value,
                serial=serial,
            )
            logger.info(
                "tick_outcome action=illegal_transition detail=%s->%s ok=True path=%s",
                decision.from_scene.value if decision.from_scene else None,
                scene.value,
                cap.png_path,
            )
            return TickResult(
                ok=True,
                scene=scene,
                action="illegal_transition",
                detail=f"{decision.from_scene.value}->{scene.value}"
                if decision.from_scene
                else scene.value,
                unknown_path=cap.png_path,
                from_scene=decision.from_scene,
                transition_accepted=False,
            )

    if scene == Scene.DISCONNECT:
        step = ensure_reconnect(driver, clock=clock, root=root, frame=frame)
        return _from_step(scene, step, from_scene=from_scene)

    if scene == Scene.TRADE_REQUEST:
        step = handle_trade_request(
            driver,
            policy=policy,
            clock=clock,
            root=root,
            timeout_s=request_timeout_s,
            frame=frame,
        )
        return _from_step(scene, step, from_scene=from_scene)

    if scene == Scene.TRADE_WINDOW:
        step = handle_trade_window(
            driver,
            cooldown,
            clock=clock,
            root=root,
            timeout_s=window_timeout_s,
            frame=frame,
        )
        return _from_step(scene, step, from_scene=from_scene)

    if scene == Scene.JOIN_PROMPT:
        step = dismiss_join_prompt(driver, clock=clock, root=root)
        return _from_step(scene, step, from_scene=from_scene)

    if scene == Scene.DEVICE_SELECT:
        step = tap_tablet_choice(driver, clock=clock, root=root)
        return _from_step(scene, step, from_scene=from_scene)

    if scene == Scene.CLAIM:
        # A completed trade does not deposit anything: it shows one modal per
        # received item, and the items are not in the inventory until each is
        # claimed. Without this branch the modal is classified, captured as an
        # unknown scene, and never dismissed — so it blocks the screen forever
        # and the whole payout of every completed trade is stranded.
        claimed = claim_all(driver, clock=clock, root=root, reader=reader)
        logger.info("tick_outcome action=claim detail=%d ok=True", len(claimed))
        return TickResult(
            ok=True,
            scene=scene,
            action="claim",
            detail=f"claimed={len(claimed)}",
            from_scene=from_scene,
            transition_accepted=True,
            claimed=claimed,
        )

    if scene == Scene.LOBBY:
        # Idle. Server Settings only render for the VIP server's owner, and this
        # agent is never the owner — the lobby bot is, and it drives lobby mode
        # through its own executor. Tapping the gear here would hit empty space.
        logger.info("tick_outcome action=lobby detail=idle ok=True")
        return TickResult(
            ok=True,
            scene=scene,
            action="lobby",
            detail="idle",
            from_scene=from_scene,
        )

    if scene == Scene.LOADING:
        logger.info("tick_outcome action=loading detail=wait ok=True")
        return TickResult(
            ok=True,
            scene=scene,
            action="loading",
            detail="wait",
            from_scene=from_scene,
        )

    # UNKNOWN — soft capture, do not abort the poll loop.
    cap = capture_unknown(
        frame,
        reason="classifier_miss",
        out_dir=unknown_dir,
        scene_label=scene.value,
        serial=serial,
    )
    logger.info(
        "tick_outcome action=unknown detail=captured ok=True path=%s",
        cap.png_path,
    )
    return TickResult(
        ok=True,
        scene=scene,
        action="unknown",
        detail="captured",
        unknown_path=cap.png_path,
        from_scene=from_scene,
    )


def _from_step(
    scene: Scene, step, *, from_scene: Scene | None = None
) -> TickResult:
    logger.info(
        "tick_outcome action=%s detail=%s ok=%s taps=%s",
        step.action,
        step.detail,
        step.ok,
        step.taps,
    )
    return TickResult(
        ok=step.ok,
        scene=scene,
        action=step.action,
        detail=step.detail,
        taps=list(step.taps),
        from_scene=from_scene,
    )


# Handler map for documentation / future Class U/V FSM.
SCENE_HANDLERS = {
    Scene.DISCONNECT: "ensure_reconnect",
    Scene.TRADE_REQUEST: "handle_trade_request",
    Scene.TRADE_WINDOW: "handle_trade_window",
    Scene.CLAIM: "claim_all",
    Scene.JOIN_PROMPT: "dismiss_join_prompt",
    Scene.DEVICE_SELECT: "tap_tablet_choice",
    Scene.LOBBY: "wait",
    Scene.LOADING: "wait",
    Scene.UNKNOWN: "capture_unknown",
}
