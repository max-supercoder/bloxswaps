# Phase 0 scripts

Ad-hoc spikes and live helpers for MuMu / Roblox join path. Not production agent
entrypoints — the durable APIs live under `screen_trader/` (`lobby_flow`, `trade_flow`,
`driver_kotone`, …). Spec progress: repo-root `emu-screen-reader-bot.md` §36.

## Roles

| Script | Role |
|---|---|
| `resolve_bot_from_db.js` / `bot_identity.py` | Bot row → `{ip, adbPort, placeId, linkCode, serial}`; live scripts take `--name` / `--bot-id` |
| `inject_cookie.py` | Rewrite Roblox WebView cookie + optional VIP `linkCode` launch |
| `inject_from_db.js` | Pull bot cookie from DB (default name `opbloxbm`) then inject at Bot.ip:adbPort |
| `select_account_launch_mm2.py` | Account picker → launch MM2 on a serial |
| `live_fsm_poll.py` | Live join + short trade poll (ADB serial from Bot row) |
| `live_join_entry.py` | Live run of `lobby_flow.run_join_entry` |
| `adb_lobby_after_vip.py` | ADB-side lobby mode after VIP join |
| `print_mumu_adb_map.py` | Print ADB serial → MuMu instance map |
| `print_opbloxbm_linkcode.js` | Print VIP linkCode for opbloxbm (no secrets dump) |
| `list_bots_no_secrets.js` | List bots without printing cookies |
| `seed_hit_targets.py` | Recompute / sanity-check crop centers vs `hit_targets` |
| `calibrate_hashes.py` | Recalibrate perceptual-hash thresholds for templates |
| `kotone_bench.py` | KotoneDriver screenshot/tap latency bench |
| `adb_spike.py` / `a11y_spike.py` / `parse_a11y.py` | Early ADB / a11y probes |
| `poll_mm2.py` | Poll foreground package / simple liveness |
| `live_fsm_poll.py` | Live join + short trade poll; structured logs; unknown-scene soft capture |

## Unknown scenes

When the classifier cannot map a frame (`unknown`), `live_fsm_poll.py` calls
`agent.unknown_scene.capture_unknown` — writes a timestamped PNG (+ `.txt`
sidecar) under `tests/fixtures/phase0/unknown-scenes/`, logs the path, and
**continues** the poll (no abort). Intentional idle (`trade=none` while still
in lobby) is not treated as unknown.

## Layout note

Keep spikes here under `scripts/phase0/`. Durable detection and taps belong in
`screen_trader/` (templates stay in `screen_trader/templates/` or `AGENT_TEMPLATE_ROOT`). Do not
delete `tests/fixtures/phase0/click-results/` or MuMu template PNGs when cleaning
up scripts.
