"""Pinned UI tap coordinates @ 1600x900 (MuMu tablet landscape).

Seeded from button-crop centers on ``emu frames`` full frames, then pinned.
Scene detection stays template-based; taps should use ``point(action_id)``.
"""

from __future__ import annotations

from dataclasses import dataclass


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
    HitTarget(
        action_id="tap_reconnect",
        case_group="reconnect",
        x=893,
        y=581,
        before_template_id="disconnect",
        after_template_id="loading_1",
        button_crop_id=None,
        after_optional=True,
        note="Reconnect on Disconnected modal (no crop; pinned from bright button band)",
    ),
)

# Manual bbox for reconnect (no crop template): left, top, right, bottom.
RECONNECT_BUTTON_BBOX = (808, 555, 979, 607)


def point(action_id: str) -> tuple[int, int]:
    for t in HIT_TARGETS:
        if t.action_id == action_id:
            return (t.x, t.y)
    raise KeyError(f"unknown hit target action_id: {action_id!r}")


def get_target(action_id: str) -> HitTarget:
    for t in HIT_TARGETS:
        if t.action_id == action_id:
            return t
    raise KeyError(f"unknown hit target action_id: {action_id!r}")


def targets_for_group(case_group: str) -> list[HitTarget]:
    return [t for t in HIT_TARGETS if t.case_group == case_group]
