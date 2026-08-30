"""Calibrate hashes across MuMu scene templates (cooldown vs ready, etc.)."""

from __future__ import annotations

import json
from pathlib import Path

from screen_trader.templates_registry import list_templates, resolve_template_root
from screen_trader.verify import calibrate_thresholds, hash_distances

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "tests" / "fixtures" / "phase0"

# Full-frame pairs that should be distinguishable (inter-class).
DISTINGUISH_PAIRS = [
    ("trade_window_filled_cooldown", "trade_window_filled_ready"),
    ("trade_window_empty", "trade_window_filled_ready"),
    ("trade_window_empty", "trade_window_confirm"),
    ("lobby", "trade_request"),
    ("lobby", "trade_window_empty"),
    ("loading_1", "loading_2"),
]


def main() -> None:
    root = resolve_template_root()
    specs = list_templates(root)
    present = {tid: s.path for tid, s in specs.items() if s.path.is_file()}

    # Pairwise on a curated set of full frames (not every crop — too many / tiny).
    calibrate_ids = [
        "lobby",
        "trade_request",
        "trade_window_empty",
        "trade_window_filled_cooldown",
        "trade_window_filled_ready",
        "trade_window_confirm",
        "loading_1",
        "loading_2",
        "disconnect",
        "lobby_after_trade",
    ]
    icon_paths = [present[i] for i in calibrate_ids if i in present]
    report = calibrate_thresholds(icon_paths, chroma_pairs=[])

    distinguish: list[dict] = []
    for a, b in DISTINGUISH_PAIRS:
        if a not in present or b not in present:
            distinguish.append({"a": a, "b": b, "error": "missing"})
            continue
        d = hash_distances(present[a], present[b])
        distinguish.append(
            {
                "a": a,
                "b": b,
                "phash": d.phash,
                "dhash": d.dhash,
                "colorhash": d.colorhash,
                "note": "higher distance = easier to tell apart",
            }
        )

    payload = {
        "template_root": str(root),
        "calibrated_ids": [p.stem for p in icon_paths],
        "default_thresholds": report["default_thresholds"],
        "pair_count": report["pair_count"],
        "pairs": report["pairs"],
        "distinguish_pairs": distinguish,
        "accept_cooldown_s": 5,
        "accept_cooldown_templates": {
            "with_cooldown": "trade_window_filled_cooldown",
            "after_cooldown": "trade_window_filled_ready",
        },
    }
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / "hash_calibration.json"
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"wrote {path} root={root} pairs={payload['pair_count']}")


if __name__ == "__main__":
    main()
