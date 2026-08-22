# Fixed XY click visual tests (design)

Date: 2026-08-21  
Status: implemented (2026-08-21)  
Resolution: 1600×900 MuMu tablet landscape (`emu frames`)

## Implementation note

Shipped: `agent/hit_targets.py`, `tests/unit/test_hit_targets_visual.py`, artifacts under `tests/fixtures/phase0/click-results/`. Regen: `.\.venv312\Scripts\python.exe -m pytest tests/unit/test_hit_targets_visual.py`.

## Goal

Prove every important UI tap uses a **pinned (x, y)** on the provided template frames, and leave a **visual audit folder** so humans can see:

1. Where the tap lands (annotated overlay on the before frame)
2. What screen we expect after that tap (copy of the after template)

Covers: **trade window**, **trade request**, **lobby settings**, **reconnect**, plus **device-select tablet** (same mechanism).

## Non-goals

- Live MuMu / ADB replay (can be a later mode using the same coord table)
- Replacing scene detection entirely — detection still uses templates/hashes; **taps** use fixed coords
- Synthesizing real post-click pixels (static PNGs cannot animate); “after” is the paired template from the set

## Approach (approved)

**Coords table + pytest + PNG dump.**

- `agent/hit_targets.py` — single source of truth for tap points and before→after transitions
- Seed coords once from button-crop centers on full frames, then **pin** integers
- Offline pytest generates overlays and copies after-frames into a results folder

## Data model

### Hit target

```text
action_id: str
  x, y: int                 # screen coords @ 1600x900
  before_template_id: str   # full-frame (or known scene) to annotate
  after_template_id: str    # expected next frame from emu set
  button_crop_id: str | None  # crop used to assert tap is on the button
  case_group: trade_window | trade_request | lobby_setting | reconnect | device_select
```

### Initial transition cases

| case_group | action_id | before | after | crop (assert) |
|------------|-----------|--------|-------|---------------|
| device_select | tap_tablet | device_select | (loading or lobby if no strict after) | tablet_button |
| lobby_setting | open_server | lobby | server_setting_before_toggle | server_setting_icon |
| lobby_setting | toggle_lobby | server_setting_before_toggle | server_setting_after_toggle | lobby_button_before_toggle |
| trade_request | accept_request | trade_request | trade_window_empty | trade_request_accept |
| trade_request | decline_request | trade_request | lobby (or player_joined) | trade_request_decline |
| trade_window | accept_trade | trade_window_filled_ready | trade_window_confirm | trade_window_accept |
| trade_window | decline_trade | trade_window_empty (or filled) | lobby_after_trade / lobby | trade_window_decline |
| trade_window | confirm_trade | trade_window_confirm | lobby_after_trade | trade_window_are_you_sure |
| reconnect | tap_reconnect | disconnect | loading_1 (or lobby) | — (derive from disconnect UI; pin after visual check) |

Notes:

- **Lobby toggle only (no close_server):** `server_setting_before_toggle` / `server_setting_after_toggle` are the same Server Settings sheet with the Lobby mode button **gray → blue** after tapping it. There is no close-server click case in this suite (even if a red-X crop exists in templates).
- If a true after-frame is missing for an action, still emit the annotated before PNG and mark the transition `after_optional=True` so the test records a skip/warn rather than inventing pixels.
- Cooldown cases (`trade_window_filled_cooldown`) assert **no** accept tap / Accept not ready; optional annotated “would-be” accept point for docs only.

## Output layout

```text
tests/fixtures/phase0/click-results/
  README.md                 # how generated; do not hand-edit
  device_select/
    tap_tablet__before_annotated.png
    tap_tablet__after.png          # if after template exists
  lobby_setting/
    open_server__before_annotated.png
    open_server__after.png
    toggle_lobby__before_annotated.png
    ...
  trade_request/
    ...
  trade_window/
    ...
  reconnect/
    ...
```

Generation: pytest fixture or dedicated script `scripts/phase0/render_click_results.py` invoked by the test (or as a `--write` companion). Prefer **test writes results when `CLICK_RESULTS_WRITE=1`** or always writes under the fixtures folder (idempotent overwrite) so opening the folder is enough for review.

Recommendation: **always overwrite** `click-results/` on this test module run so the folder stays in sync with `hit_targets.py`.

## Assertions

For each hit target with a `button_crop_id`:

1. Load before full-frame BGR
2. Match crop on frame (threshold ≥ 0.8, color if lobby gray/blue)
3. Assert `(x, y)` lies inside the match bounding box (or within `radius_px` of crop center, default 24)
4. Draw circle + `action_id` label at `(x, y)`; write `*__before_annotated.png`
5. If `after_template_id` resolves to a file: copy/write as `*__after.png`
6. Fail if after is required and missing

No live taps in this suite.

## Integration with runtime

- `lobby_flow` / future trade flow should call `hit_targets.point(action_id)` instead of template-match centers for taps (detection stays template-based).
- Out of scope for the first PR unless trivial: wire `tap_tablet_choice` / `ensure_lobby_mode` to the table. Prefer table + visual tests first; wire runtime in a follow-up once overlays look correct.

## Files to add/change

| Path | Role |
|------|------|
| `agent/hit_targets.py` | Pinned coords + transition table |
| `tests/unit/test_hit_targets_visual.py` | Assertions + PNG dump |
| `tests/fixtures/phase0/click-results/**` | Generated audit images |
| `docs/superpowers/specs/2026-08-21-fixed-xy-click-visual-tests-design.md` | This design |

Optional: `scripts/phase0/seed_hit_targets.py` to print crop centers for initial pinning (dev aid).

## Success criteria

- All listed case groups produce annotated befores under `click-results/`
- Pytest fails if a pinned point misses its button crop
- Human can open the folder and verify tablet / lobby / trade request / trade window / reconnect taps at a glance
- No dependency on MuMu running

## Open points (defaults)

- Decline / reconnect after-frames: use best available pair from `emu frames`; else `after_optional`
- Results folder **is** committed so reviews don’t require re-running tests (regen when coords change)
