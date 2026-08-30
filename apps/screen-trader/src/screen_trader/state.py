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

from screen_trader.clock import Clock, SystemClock
from screen_trader.lobby_flow import (
    claim_all,
    detect_claim,
    detect_device_select,
    detect_join_prompt,
    detect_lobby,
    dismiss_join_prompt,
    respawn,
    tap_tablet_choice,
)
from screen_trader.join import LOADING_STALL_S
from screen_trader.templates_registry import list_templates, resolve_template_root
from screen_trader.trade_flow import (
    detect_disconnect,
    detect_trade_request,
    detect_trade_window,
    ensure_reconnect,
    handle_trade_request,
    leave_trade_window,
)
from screen_trader.trade_session import TradeState
from screen_trader.unknown_scene import capture_unknown
from screen_trader.vision import TemplateMatch, match_named

logger = logging.getLogger(__name__)

TradePolicy = Literal["accept", "decline"]
DEFAULT_THRESHOLD = 0.85

# Roblox kicks an idle client after 20 minutes, and a kicked bot is a bot that
# has to be rebooted before it can trade again. Any input resets that timer;
# respawning is the one this agent can confirm actually happened.
RESPAWN_INTERVAL_S = 30.0

# How long a window is held when the API says this player has a trade with us.
#
# A window from anyone NOT on that list is closed immediately: the API creates
# the session before it sends a request, and declines any sender it is not
# waiting on, so a window with no leg behind it was never authorised. Waiting on
# one only covers the leaderboard that every later request is sent from.
# Generous on purpose: the cost of waiting on a real trade is a slower trade,
# and the cost of closing on one is a trade that cannot happen at all. A window
# from anyone NOT on that list is closed immediately, so this is never paid for
# a stray one.
EXPECTED_WINDOW_S = 20.0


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
    # Roblox's own app, outside any game. Where a join starts and where a lost
    # one lands, and NOT an unnamed scene - it was the great majority of what
    # the agent had been saving as one.
    ROBLOX_APP = "roblox_app"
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
            Scene.ROBLOX_APP,
        }
    ),
    Scene.TRADE_REQUEST: frozenset(
        {
            Scene.TRADE_REQUEST,
            Scene.TRADE_WINDOW,
            Scene.LOBBY,
            Scene.LOADING,
            Scene.ROBLOX_APP,
        }
    ),
    Scene.TRADE_WINDOW: frozenset(
        {
            Scene.TRADE_WINDOW,
            Scene.LOBBY,
            Scene.CLAIM,
            Scene.LOADING,
            Scene.ROBLOX_APP,
        }
    ),
    Scene.DEVICE_SELECT: frozenset(
        {
            Scene.DEVICE_SELECT,
            Scene.JOIN_PROMPT,
            Scene.LOADING,
            Scene.LOBBY,
            Scene.ROBLOX_APP,
        }
    ),
    Scene.CLAIM: frozenset(
        {
            Scene.CLAIM,
            Scene.LOBBY,
            Scene.TRADE_REQUEST,
            Scene.LOADING,
            Scene.ROBLOX_APP,
        }
    ),
    Scene.JOIN_PROMPT: frozenset(
        {
            Scene.JOIN_PROMPT,
            Scene.DEVICE_SELECT,
            Scene.LOADING,
            Scene.LOBBY,
            Scene.ROBLOX_APP,
        }
    ),
    Scene.LOADING: frozenset(
        {
            Scene.LOADING,
            Scene.LOBBY,
            Scene.DEVICE_SELECT,
            Scene.TRADE_REQUEST,
            Scene.TRADE_WINDOW,
            Scene.ROBLOX_APP,
        }
    ),
    Scene.DISCONNECT: frozenset(
        {
            Scene.DISCONNECT,
            Scene.LOADING,
            Scene.LOBBY,
            Scene.DEVICE_SELECT,
            Scene.ROBLOX_APP,
        }
    ),
    Scene.ROBLOX_APP: frozenset(
        {
            Scene.ROBLOX_APP,
            Scene.JOIN_PROMPT,
            Scene.DEVICE_SELECT,
            Scene.LOADING,
            Scene.LOBBY,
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
    last_respawn_at: float | None = None
    # When the CURRENT scene was first seen. A scene that does not change is
    # indistinguishable from one that is stuck without this.
    entered_at: float = 0.0
    # When the client was last INSIDE the game. See out_of_game_for.
    out_of_game_since: float | None = None

    def out_of_game_for(self, now: float) -> float:
        """How long the client has been outside the game, however it looks.

        LOADING and ROBLOX_APP are one condition with two faces, and they
        alternate while a join limps along. `held_for` restarts on every change
        of scene, so timing them apart meant the stall clock was reset by the
        very flapping that proves it is stuck.
        """
        if self.scene not in (Scene.LOADING, Scene.ROBLOX_APP):
            return 0.0
        started = self.out_of_game_since
        return 0.0 if started is None else now - started

    def held_for(self, now: float) -> float:
        """How long the current scene has been up."""
        return now - self.entered_at

    def consider(self, candidate: Scene, now: float = 0.0) -> TransitionDecision:
        """Accept or reject a classified candidate relative to ``self.scene``.

        On accept, advances ``self.scene`` (including UNKNOWN). On reject,
        leaves ``self.scene`` unchanged and increments ``illegal_count``.
        """
        if candidate != self.scene:
            self.entered_at = now
        # Kept across the flapping, so a join that alternates between the app
        # and the loading screen still ages.
        out_of_game = candidate in (Scene.LOADING, Scene.ROBLOX_APP)
        if not out_of_game:
            self.out_of_game_since = None
        elif self.out_of_game_since is None:
            self.out_of_game_since = now
        if self.scene is None:
            decision = TransitionDecision(
                accepted=True,
                from_scene=None,
                to_scene=candidate,
                reason="boot",
            )
            self.scene = candidate
            return decision

        reason = "ok"
        if not is_expected_transition(self.scene, candidate):
            # Counted and logged, and then ACTED ON. See is_expected_transition.
            self.illegal_count += 1
            reason = "unexpected"
            logger.warning(
                "unexpected_transition from=%s to=%s count=%s - acting on it anyway",
                self.scene.value,
                candidate.value,
                self.illegal_count,
            )
        elif candidate == Scene.DISCONNECT and candidate not in ALLOWED_NEXT.get(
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


def is_expected_transition(current: Scene | None, candidate: Scene) -> bool:
    """Whether ``current -> candidate`` is a sequence we have seen before.

    Not a permission. A scene is read from its own anchor on the frame in front
    of the agent, and a scene that was READ is real whether or not the previous
    one predicted it - so this says "surprising", and surprising is logged, not
    obeyed.

    It used to veto the handler. MEASURED on the captures the agent saved: a
    REAL incoming trade request, Accept and Decline on screen, arrived while the
    machine's last scene was the join prompt. `join_prompt -> trade_request` was
    not in the table, so the request was refused for 20 consecutive seconds
    until it expired - one trade lost, and nothing in the unknown bucket to say
    why. The same shape cost ~40s of refusing to tap Play on
    `loading -> join_prompt`.

    A wrong reading is not what this protected against either: every handler
    locates its own button by template and refuses when it cannot, so acting on
    a misread scene taps nothing.
    """
    if current is None:
        return True
    if candidate in (Scene.UNKNOWN, Scene.DISCONNECT):
        return True
    return candidate in ALLOWED_NEXT.get(current, frozenset())


def is_legal_transition(current: Scene | None, candidate: Scene) -> bool:
    """Kept for callers that ask the old question. Every transition is legal."""
    return True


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
    # What the backend should be told about this tick.
    events: list[tuple[str, dict]] = field(default_factory=list)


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
    """Loading / teleport splash (transient).

    Two screens wear this name: Roblox's splash while it joins, and MM2's
    "Loading Character..." once it has. Only the first was captured, so a bot on
    the second classified UNKNOWN.
    """
    specs = _specs(root)
    return (
        _hit(frame, specs, "loading_character", threshold=0.85)
        # The caption changes - Character, Inventory - and the box does not, so
        # matching the WORDS misses every other stage of the same screen. The
        # dagger is on all of them.
        or _hit(frame, specs, "loading_logo", threshold=0.75)
        or _hit(frame, specs, "loading_1", threshold=0.75)
        or _hit(frame, specs, "loading_2", threshold=0.75)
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
    # Before device select and loading: the app draws neither, and a bot that
    # has fallen out of the game is not in any in-game scene at all.
    if _hit(frame, _specs(root), "roblox_app", threshold=0.80) is not None:
        return Scene.ROBLOX_APP
    if detect_device_select(frame, root=root) is not None:
        return Scene.DEVICE_SELECT
    if detect_loading(frame, root=root) is not None:
        return Scene.LOADING
    if detect_lobby(frame, root=root):
        return Scene.LOBBY
    return Scene.UNKNOWN


def _from_trade(scene: Scene, out, from_scene: Scene | None) -> TickResult:
    """One trade tick, in the shape the poll loop reports."""
    # Logged like every other tick. Without this a live trade is the ONE path
    # that says nothing: a bot sat in a window for 48 seconds and the log showed
    # only the scene, so what the trade FSM decided each tick was invisible.
    logger.info(
        "tick_outcome action=%s detail=%s state=%s ok=%s taps=%s",
        out.action,
        out.detail,
        out.state.value,
        out.state is not TradeState.ABORTING,
        out.taps,
    )
    return TickResult(
        ok=out.state is not TradeState.ABORTING,
        scene=scene,
        action=out.action,
        detail=out.detail,
        taps=out.taps,
        from_scene=from_scene,
        events=out.events,
    )


def tick(
    driver: FlowDriver,
    *,
    policy: TradePolicy = "accept",
    clock: Clock | None = None,
    root: Path | None = None,
    request_timeout_s: float = 15.0,
    unknown_dir: Path | str | None = None,
    serial: str | None = None,
    sm: StateMachine | None = None,
    reader=None,
    rejoin=None,
    trade=None,
    expected_traders: frozenset[str] | None = None,
) -> TickResult:
    """Screenshot once, classify, guard legality, dispatch or soft-capture.

    Passes the classified frame into trade handlers so live ADB does not race a
    second grab. Unknown is soft: capture + log + continue (never abort).
    Illegal transitions (when ``sm`` is set): log, soft-capture evidence, skip
    handlers, leave prior scene on the machine.

    ``rejoin`` re-fires the join deeplink, and is called only when the loading
    screen has held past ``LOADING_STALL_S``. It needs ``sm`` to know that: a
    single frame cannot say how long a scene has been up.
    """
    clock = clock or SystemClock()
    now = clock.now()
    frame = driver.screenshot()
    scene = classify_scene(frame, root=root)
    logger.info("scene_classified name=%s", scene.value)

    from_scene: Scene | None = sm.scene if sm is not None else None
    if sm is not None:
        decision = sm.consider(scene, now)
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
        # Both of these are REQUIRED for the impostor check to run at all: the
        # guard needs a reader to see who sent it and a name to compare against,
        # and without them it silently falls through to policy="accept". The bot
        # would open a window with anyone who asks, mid-session, and the backend
        # has no way to see who is across the table.
        step = handle_trade_request(
            driver,
            policy=policy,
            clock=clock,
            root=root,
            timeout_s=request_timeout_s,
            frame=frame,
            reader=reader,
            expected_sender=(
                trade.session.target_username if trade is not None else None
            ),
        )
        return _from_step(scene, step, from_scene=from_scene)

    # A live trade owns every scene it can act in, not just the window. A trade
    # waiting for the partner to accept sits in the LOBBY — its own state reads
    # the pending-request panel there — so excluding the lobby left those
    # sessions unticked: never advancing, never timing out, never cleared, and
    # silently swallowing every later request as a duplicate.
    if trade is not None and scene in (
        Scene.TRADE_WINDOW,
        Scene.CLAIM,
        Scene.LOBBY,
    ):
        return _from_trade(scene, trade.step(driver, reader, frame), from_scene)

    if scene == Scene.TRADE_WINDOW:
        # No leg, so nothing legitimate can be traded here YET: someone opened a
        # window on this bot, or one outlived its trade. Leaving it up is not
        # neutral - it covers the leaderboard every later request is sent from,
        # so the bot silently stops trading. Seen live after a trade expired.
        #
        # Whether to wait is not a guess. The API sends the names of players it
        # has an approved trade with (`expected_traders`), so a window from
        # someone on that list is worth holding open while the leg arrives, and
        # a window from anyone else can be closed on sight. Nothing on screen
        # could ever say this, which is why it was a timer before.
        from screen_trader.trade_window import partner_on_screen, same_player

        partner = partner_on_screen(frame, reader) if reader is not None else ""
        # None is "the API has not said", which is NOT the same as "this player
        # has no trade". Measured live: treating the two alike declined a real
        # trade 1.3s before its leg arrived, because the agent accepts an
        # INCOMING request at `trade_request` and the window therefore opens
        # before any leg exists. Unknown falls back to waiting.
        awaited = expected_traders is None or (
            bool(partner)
            and any(same_player(partner, name) for name in expected_traders)
        )
        held = sm.held_for(now) if sm is not None else 0.0
        if not awaited or held >= EXPECTED_WINDOW_S:
            logger.info(
                "stale_window_closing partner=%r expected=%s held=%.1fs",
                partner,
                awaited,
                held,
            )
            step = leave_trade_window(driver, clock=clock, root=root, frame=frame)
            return _from_step(scene, step, from_scene=from_scene)

        logger.info(
            "tick_outcome action=trade_window detail=no_leg ok=True partner=%r"
            " expected=True held=%.1fs",
            partner,
            held,
        )
        return TickResult(
            ok=True,
            scene=scene,
            action="trade_window",
            detail="no_leg",
            from_scene=from_scene,
        )

    if scene == Scene.JOIN_PROMPT:
        step = dismiss_join_prompt(driver, clock=clock, root=root)
        return _from_step(scene, step, from_scene=from_scene)

    if scene == Scene.DEVICE_SELECT:
        step = tap_tablet_choice(driver, clock=clock, root=root)
        return _from_step(scene, step, from_scene=from_scene)

    if scene == Scene.CLAIM:
        # Reached with no live trade: a notification left over from one that
        # ended before this process did. The items are already in the inventory,
        # so nothing is at stake - but the modal covers the screen, so it is
        # cleared here too.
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
        # Never mid-trade: the menu draws over the window, and a respawn there
        # would be an input the trade FSM did not ask for.
        # None means never respawned, so the first idle tick resets the timer
        # rather than waiting a full interval to start counting.
        due = sm is not None and (
            sm.last_respawn_at is None
            or now - sm.last_respawn_at >= RESPAWN_INTERVAL_S
        )
        if trade is None and due:
            step = respawn(driver, clock=clock, root=root)
            # Stamped after, not before: respawn polls for the menu and can take
            # seconds, and the interval means "since the last input", not "since
            # we decided to make one".
            sm.last_respawn_at = clock.now()
            return _from_step(scene, step, from_scene=from_scene)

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

    if scene in (Scene.LOADING, Scene.ROBLOX_APP):
        # A stuck loading screen looks exactly like a slow one, and only
        # another join clears it. The Roblox app is the same problem wearing a
        # different face: the client is OUT of the game and nothing in the game
        # will bring it back.
        #
        # Both, and TOGETHER, because the two labels alternate while a join
        # limps along - and timing them separately meant the clock restarted on
        # every flip, so the stall never matured. MEASURED on the agent's own
        # captures: 814 consecutive frames of the app's home screen, 203
        # SECONDS, with no action taken and no rejoin fired, while a leg was
        # live on the backend.
        stalled = sm is not None and sm.out_of_game_for(now) >= LOADING_STALL_S
        if stalled and rejoin is not None:
            rejoin()
            sm.entered_at = now
            logger.info("tick_outcome action=rejoin detail=loading_stalled ok=True")
            return TickResult(
                ok=True,
                scene=scene,
                action="rejoin",
                detail="loading_stalled",
                from_scene=from_scene,
            )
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
