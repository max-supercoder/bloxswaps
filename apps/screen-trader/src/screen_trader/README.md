# MM2 Trade Agent (Python)

Phase 0+ autonomous MM2 trading agent for MuMu 12. Spec: repo-root `emu-screen-reader-bot.md` (living progress **§36**).

## Package layout

Flat package under `screen_trader/` (public imports stay `from screen_trader.<module> import …`):

| Module | Role |
|---|---|
| `state.py` | Minimal Scene FSM: `Scene`, `classify_scene`, `tick` (dispatches lobby/trade; soft unknown) |
| `main.py` | Entrypoint poll loop (`python -m agent.main --name …`); serial from Bot row |
| `lobby_flow.py` | Tablet choice + lobby-mode switch (`run_join_entry`) |
| `trade_flow.py` | Trade request / window / reconnect (`run_trade_step`, handlers) |
| `hit_targets.py` | Pinned XY taps @ 1600×900 — **only** tap source for flows |
| `vision.py` | Template match + `detect_accept_ready` |
| `cooldown.py` | `AcceptCooldown` (5s, resets on offer change) |
| `templates_registry.py` | Manifest IDs + `resolve_template_root` |
| `templates/` | Synced MuMu captures + `manifest.json` |
| `driver.py` / `driver_kotone.py` | Driver protocol + kotone/adb transport |
| `clock.py` | `SystemClock` / `FakeClock` (TR1) |
| `mumu_map.py` | ADB serial → MuMu instance id |
| `provision.py` | MuMuManager freeze helpers |
| `guard.py` | Boot-check helpers |
| `verify.py` | Perceptual hash distances (supplementary) |
| `unknown_scene.py` | Soft unknown-frame capture (`capture_unknown`) — save PNG + sidecar, log, continue |

Phase 0 spikes / live helpers: `scripts/phase0/` (see that folder’s README).  
Visual click fixtures: `tests/fixtures/phase0/click-results/` (do not delete).  
Unknown captures: `tests/fixtures/phase0/unknown-scenes/` (timestamped PNGs; see that folder’s README).

## Setup

Use **Python 3.12** (3.13 cannot install `kotonebot[android]` — `rapidocr_onnxruntime>=1.4` missing for cp313):

```powershell
cd <repo-root>
py -3.12 -m venv .venv312
.\.venv312\Scripts\Activate.ps1
python -m pip install -e ".[dev,android]"
```

Android / kotonebot extras:

```powershell
python -m pip install -e ".[dev,android]"
```

On Python 3.13, omit `[android]` — L0 harness still works; live Driver needs 3.12.

## Join entry (tablet + lobby mode)

As soon as the join flow reaches these UIs:

1. **Tablet choice** — match `tablet_button` / `device_select`, tap the left **Tablet** card.
2. **Lobby mode** — on first lobby detection (`server_setting_icon` / `lobby`), immediately:
   - tap **Server** gear → Server Settings
   - tap gray **Lobby** (`lobby_button_before_toggle`, color match)
   - verify blue **Lobby** (`lobby_button_after_toggle`)
   - tap red **X** (`server_setting_close`)

API: `agent.lobby_flow.run_join_entry(driver)`.

## Trade flow (request → window → cooldown → confirm)

1. **Trade request** — `detect_trade_request` → `handle_trade_request(..., policy="accept"|"decline")` taps `accept_request` / `decline_request`.
2. **Trade window** — `handle_trade_window(driver, AcceptCooldown)`:
   - on filled cooldown chrome → `note_offer_change`
   - poll until `detect_accept_ready` is True **and** `cooldown.can_accept()`
   - tap `accept_trade` → wait confirm (`are you sure` crop) → tap `confirm_trade`
3. **Disconnect** — `ensure_reconnect` taps `tap_reconnect` when disconnect modal is visible.

Thin orchestrator: `run_trade_step(driver)` classifies one frame (request / window / disconnect) and dispatches. Prefer `ScriptedDriver` for classify+handle in tests (frame held until tap); `FakeDriver` advances per screenshot (better for cooldown polling).

## Scene FSM (minimal)

`agent.state.classify_scene(frame)` priority: disconnect → trade_window → trade_request → device_select → loading → lobby → unknown.

`agent.state.tick(driver)` screenshots once, classifies, and dispatches the matching handler. Unknown → `capture_unknown` (soft — no abort). Class U/V confirmation is **not** implemented yet.

Poll loop (fleet serial from DB Bot row — no hardcoded port):

```powershell
.\.venv312\Scripts\python.exe -m agent.main --name opbloxbm --max-ticks 30 -v
```

## Templates

**Source of truth (operator captures):**  
`~/Documents/MuMuSharedFolder/Screenshots/emu frames` on the emulator host

Set `AGENT_TEMPLATE_ROOT` to that folder (default when present). A synced copy also lives under `screen_trader/templates/` with `manifest.json` IDs.

Naming notes:

- **your offer** = bot-side slots; **their offer** = partner-side slots.
- Accept has a **5s cooldown** after any add/remove on either side (`screen_trader/cooldown.py`);
  visual refs: `trade_window_filled_cooldown` vs `trade_window_filled_ready`.
- Confirm vs filled-ready full frames collide (~0.99); confirm detection uses the
  `trade_window_are_you_sure` button crop.

Do **not** use old Phase 0 synthetic icons (`fang` / `chroma_fang`) or `idle_lobby_mu_partial.png` — removed.

Frozen frame size for matching: **1600×900** (MuMu `tablet.1` landscape).

## Tests

```powershell
# L0+L1+L2 (no emulator)
python -m pytest -m "not live"

# Trade + lobby + cooldown + Scene FSM
python -m pytest tests/unit/test_trade_flow.py tests/unit/test_lobby_flow.py tests/unit/test_templates_cooldown.py tests/unit/test_state.py tests/unit/test_unknown_scene.py -q

# Recalibrate scene-template hashes
python scripts/phase0/calibrate_hashes.py

# Live suite (MuMu + Roblox) — Phase 0 spikes / L3
python -m pytest -m live
```

## Cookie inject (same as Nest `AdbService.injectCookie`)

Rewrites Roblox WebView SQLite on the MuMu guest (not MuMuManager):

```powershell
$env:ROBLOSECURITY = '<.ROBLOSECURITY value>'
$env:ADB_PATH = 'C:\Program Files\Netease\MuMuPlayer\nx_main\adb.exe'
.\.venv312\Scripts\python.exe scripts/phase0/inject_cookie.py --port 16416 --launch
# optional VIP:
# $env:ROBLOX_LINK_CODE = '<linkCode>'
# $env:ROBLOX_PLACE_ID = '142823291'
```

Use account **opbloxbm** cookie from DB. ADB serial on this host is typically `127.0.0.1:16416` (adb1).

### MuMu instance from ADB serial

Do not hardcode `instance_id`. Resolve from the serial:

```python
from screen_trader.mumu_map import resolve_instance_id
from screen_trader.driver_kotone import KotoneDriver, KotoneDriverConfig

serial = "127.0.0.1:16416"
# table / Manager map: 16416 → "1"
assert resolve_instance_id(serial) == "1"

# KotoneDriver auto-fills instance_id when serial is set
driver = KotoneDriver(KotoneDriverConfig(backend="nemu_ipc", serial=serial))
```

Print mapping for online devices:

```powershell
.\.venv312\Scripts\python.exe scripts/phase0/print_mumu_adb_map.py
```

Production path remains bot reconnect → `AdbService.injectCookie` from `bot_cookie` rows.
