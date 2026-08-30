"""Pinned UI tap coordinates, stored against a 1600x900 reference frame.

Seeded from button-crop centers on ``emu frames`` full frames, then pinned.
Scene detection stays template-based; taps should use ``point(action_id)``.

MM2 scales its UI with the render size, so a target resolves to any resolution
by ratio. Verified live at 800x450: ``tap_tablet`` (410,450) halved to (205,225)
landed inside the Tablet button, 2x6 px off its measured centre.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

# The frame size the coordinates below were measured against.
REFERENCE_WIDTH = 1600
REFERENCE_HEIGHT = 900


@dataclass(frozen=True)
class HitTarget:
    action_id: str
    case_group: str
    x: int
    y: int
    before_template_id: str
    after_template_id: str | None
    button_crop_id: str | None = None
    after_optional: bool = False
    color_match: bool = False
    note: str = ""


# Centers matched 2026-08-21 against MuMu ``emu frames`` (threshold ≥ 0.70).
HIT_TARGETS: tuple[HitTarget, ...] = (
    HitTarget(
        action_id="tap_tablet",
        case_group="device_select",
        x=410,
        y=450,
        before_template_id="device_select",
        after_template_id="loading_1",
        button_crop_id="tablet_button",
        after_optional=True,
        note="Left Tablet card on Choose Your Device",
    ),
    HitTarget(
        action_id="join_prompt_play",
        case_group="join_prompt",
        x=800,
        y=788,
        before_template_id="join_prompt",
        after_template_id="loading_1",
        button_crop_id="join_prompt_play",
        after_optional=True,
        note="Play on Joining a friend?",
    ),
    HitTarget(
        action_id="open_server",
        case_group="lobby_setting",
        x=187,
        y=855,
        before_template_id="lobby",
        after_template_id="server_setting_before_toggle",
        button_crop_id="server_setting_icon",
        note="Bottom-bar Server gear",
    ),
    HitTarget(
        action_id="toggle_lobby",
        case_group="lobby_setting",
        x=583,
        y=559,
        before_template_id="server_setting_before_toggle",
        after_template_id="server_setting_after_toggle",
        button_crop_id="lobby_button_before_toggle",
        color_match=True,
        note="Lobby mode gray → blue (no close_server case)",
    ),
    HitTarget(
        action_id="accept_request",
        case_group="trade_request",
        x=1343,
        y=288,
        before_template_id="trade_request",
        after_template_id="trade_window_empty",
        button_crop_id="trade_request_accept",
    ),
    HitTarget(
        action_id="decline_request",
        case_group="trade_request",
        x=1511,
        y=289,
        before_template_id="trade_request",
        after_template_id="lobby",
        button_crop_id="trade_request_decline",
        after_optional=True,
    ),
    HitTarget(
        action_id="accept_trade",
        case_group="trade_window",
        x=1154,
        y=708,
        before_template_id="trade_window_filled_ready",
        after_template_id="trade_window_confirm",
        button_crop_id="trade_window_accept",
    ),
    HitTarget(
        action_id="decline_trade",
        case_group="trade_window",
        x=1152,
        y=827,
        before_template_id="trade_window_empty",
        after_template_id="lobby",
        button_crop_id="trade_window_decline",
        after_optional=True,
    ),
    HitTarget(
        action_id="confirm_trade",
        case_group="trade_window",
        x=1154,
        y=711,
        before_template_id="trade_window_confirm",
        after_template_id="lobby_after_trade",
        button_crop_id="trade_window_are_you_sure",
    ),
    # Idle keepalive. MM2 drops a player after 20 minutes idle (error 278), so an
    # otherwise-inactive bot respawns periodically. Measured at 800x450 and stored
    # doubled, like every other target here.
    HitTarget(
        action_id="open_roblox_menu",
        case_group="roblox_menu",
        x=46,
        y=40,
        before_template_id="lobby",
        after_template_id="roblox_menu",
        button_crop_id="roblox_logo",
        note="Leftmost of six top-left icons; chat is the third, not this one",
    ),
    HitTarget(
        action_id="menu_respawn",
        case_group="roblox_menu",
        x=800,
        y=790,
        before_template_id="roblox_menu",
        after_template_id="respawn_confirm",
        button_crop_id="menu_respawn",
    ),
    HitTarget(
        action_id="menu_resume",
        case_group="roblox_menu",
        x=1120,
        y=792,
        before_template_id="roblox_menu",
        after_template_id="lobby",
        button_crop_id="menu_resume",
        after_optional=True,
        note="Closes the menu without respawning",
    ),
    HitTarget(
        action_id="confirm_respawn",
        case_group="roblox_menu",
        x=668,
        y=438,
        before_template_id="respawn_confirm",
        after_template_id="lobby",
        button_crop_id="confirm_respawn_button",
        after_optional=True,
        note="Left button, so a miss lands on Don't Respawn",
    ),
    HitTarget(
        action_id="tap_reconnect",
        case_group="reconnect",
        x=939,
        y=581,
        before_template_id="disconnect",
        after_template_id="loading_1",
        button_crop_id="reconnect_button",
        after_optional=True,
        note="Reconnect on Disconnected modal; button measured at (808,554)-(1070,608)",
    ),
)


def point(
    action_id: str, screen: tuple[int, int] | None = None
) -> tuple[int, int]:
    """Tap coordinate for ``action_id``, scaled to ``screen`` (width, height).

    ``screen`` defaults to the reference frame, so existing callers are
    unchanged. Pass the live frame size when the emulator renders at anything
    other than 1600x900.
    """
    target = get_target(action_id)
    if screen is None:
        return (target.x, target.y)

    width, height = screen
    if width <= 0 or height <= 0:
        raise ValueError(f"screen must be positive, got {screen}")
    return (
        round(target.x * width / REFERENCE_WIDTH),
        round(target.y * height / REFERENCE_HEIGHT),
    )


def point_for(action_id: str, frame: np.ndarray) -> tuple[int, int]:
    """Tap coordinate for ``action_id``, scaled to the frame it was decided from.

    Flow handlers already hold the frame they classified, so this keeps the tap
    in the same coordinate space as the observation. Calling ``point`` without a
    screen emits reference coordinates, which land in the wrong place on any
    render other than 1600x900.
    """
    return point(action_id, screen=(frame.shape[1], frame.shape[0]))


def get_target(action_id: str) -> HitTarget:
    for t in HIT_TARGETS:
        if t.action_id == action_id:
            return t
    raise KeyError(f"unknown hit target action_id: {action_id!r}")


def targets_for_group(case_group: str) -> list[HitTarget]:
    return [t for t in HIT_TARGETS if t.case_group == case_group]
