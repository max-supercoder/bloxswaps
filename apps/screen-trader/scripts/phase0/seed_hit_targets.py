"""Print crop-match centers to seed screen_trader/hit_targets.py (dev aid)."""

from __future__ import annotations

import cv2

from screen_trader.templates_registry import list_templates, resolve_template_root
from screen_trader.vision import match_named

PAIRS = [
    ("device_select", "tablet_button", False),
    ("lobby", "server_setting_icon", False),
    ("server_setting_before_toggle", "lobby_button_before_toggle", True),
    ("trade_request", "trade_request_accept", False),
    ("trade_request", "trade_request_decline", False),
    ("trade_window_filled_ready", "trade_window_accept", False),
    ("trade_window_empty", "trade_window_decline", False),
    ("trade_window_confirm", "trade_window_are_you_sure", False),
]


def main() -> None:
    specs = list_templates(resolve_template_root())
    for before_id, crop_id, color in PAIRS:
        frame = cv2.imread(str(specs[before_id].path), cv2.IMREAD_COLOR)
        hit = match_named(frame, specs[crop_id], threshold=0.70, color=color)
        if hit is None:
            print(f"{before_id} + {crop_id}: NO MATCH")
        else:
            print(
                f"{before_id} + {crop_id}: center={hit.center} "
                f"loc={hit.loc_xy} size={hit.size_wh} score={hit.score:.3f}"
            )


if __name__ == "__main__":
    main()
