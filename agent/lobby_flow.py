"""Join-flow steps: tablet device choice + immediate lobby-mode switch."""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Protocol

import numpy as np

from agent.clock import Clock, SystemClock
from agent.hit_targets import point
from agent.templates_registry import list_templates, resolve_template_root
from agent.vision import TemplateMatch, match_named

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
    # Prefer the Tablet card crop; fall back to full-frame.
    return _hit(frame, specs, "tablet_button", threshold=0.75) or _hit(
        frame, specs, "device_select", threshold=0.75
    )


def detect_lobby(frame: np.ndarray, *, root: Path | None = None) -> bool:
    """Lobby chrome present (idle lobby or settings-over-lobby)."""
    specs = _specs(root)
    if _hit(frame, specs, "server_setting_icon", threshold=0.85):
        return True
    if _hit(frame, specs, "lobby", threshold=0.70):
        return True
    if _hit(frame, specs, "player_joined", threshold=0.70):
        return True
    return False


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
    x, y = point("tap_tablet")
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
        gx, gy = point("open_server")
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
        lx, ly = point("toggle_lobby")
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
