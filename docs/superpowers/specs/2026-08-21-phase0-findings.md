# Phase 0 Findings — MM2 MuMu Trade Agent

**Date:** 2026-08-21  
**Host:** Windows, MuMuPlayer at `C:\Program Files\Netease\MuMuPlayer\`  
**Instance:** `-v 0` (`twisted`), ADB `127.0.0.1:16384`  
**Python agent runtime:** 3.12.10 (`.venv312`); system also has 3.13 (kotonebot NO-GO there)

## Gate status (honest)

| Gate item | Status | Evidence |
|-----------|--------|----------|
| Assumptions answered (Q1–Q7, Q13) | **Mostly** | Q1–Q3/Q5/Q6 answered; Q4/Q7 partial; Q13 synthetic only |
| Provision reproducible | **Pass** | Non-resolution freeze; resolution left to MuMu UI (`tablet.1`) |
| Boot check passes | **Partial** | Live lobby frames exist; §21 still fails strict 1920×1080 D1 under tablet.1 |
| Hash thresholds + chroma distances | **Partial** | Synthetic only |
| L0 green | **Pass** | `.venv312` `pytest -m "not live"` → 14 passed |

**Overall Phase 0:** environment + OCR feasibility **largely done**. Remaining: trade-window capture, real icon hash cal, D1 resolution strategy, boot check green, Delta overlay handling.

---

## Open questions

### Q1 — Does Roblox expose in-game text via accessibility?

**No (for game UI).** `dump_hierarchy` nonempty `text=` ≈ status clock only; no MM2 usernames/items.

Evidence: live `dump_hierarchy` spike (fixture removed; re-run `scripts/phase0/a11y_spike.py`).

**Go/no-go:** UsernameProvider accessibility = **NO-GO**. Use OCR + templates.

### Q2 — Exact stable kotonebot API?

**Resolved on Python 3.12.10.** Pin: `kotonebot[android]==0.19.1`.

MuMu v5 (`nx_main`) → `Mumu12V5Host` + `create_device("nemu_ipc"|"adb"|…)`.

Wrapped in `agent/driver_kotone.py`. Hierarchy via uiautomator2 on same ADB serial.

### Q3 — nemu_ipc vs ADB latency?

Evidence: live `kotone_bench` (fixture removed; re-run `scripts/phase0/kotone_bench.py`) — typical:

| Backend | mean ms | p50 ms | p95 ms |
|---------|---------|--------|--------|
| adb | 551.6 | 216.6 | 2071 |
| **nemu_ipc** | **16.7** | **15.9** | **21.6** |

**Decision:** default backend = **`nemu_ipc`**.

### Q4 — Sidebar auto-collapse?

**Partial.** Tablet/mobile lobby chrome: left stack `INVENTORY` / `SHOP` / spectate (live lobby frames). No desktop-style sidebar collapse observed.

### Q5 — Exact MuMuManager keys?

**Yes**, with quirks: nested JSON echo; float strings like `1920.000000`.

**Critical:** §23 `custom` 1920×1080 on this MuMu v5 produced Android **1080×1920 portrait** and crushed the window into a thin strip. **Resolution keys removed from `FROZEN_SETTINGS`**; reverted to `tablet.1`.

### Q6 — Item names readable without per-slot taps?

**Yes (inventory).** After cookie inject + MM2 + Tablet pick, inventory OCR returned names without slot taps: `Default Knife`, `Default Gun`, `Rainbow Gun`, `FlowerwoodGun`, `Sakura`, `Ocean`, `Pearl`, … (OCR typos: `lcecream`, `Flowe`, `Chrom`).

**Decision:** observational ItemExtractor **GO** with **OCR primary**; templates + hash supplementary; never gates policy. Trade-window recall still needs a live trade.

**Delta overlay** covers ~right third on this bot image — mask/dismiss before clean templates.

### Q7 — Trade completion visual evidence?

**Partially answered (2026-08-22).** Captured `user offer accepted.png` — the partner-accept
state renders a green **`OTHER PLAYER HAS ACCEPTED.`** banner over the *their offer* row.
This is the offer-lock signal: MM2 revokes an accept if either side alters their offer, so
the banner marks the only moment an offer is provably frozen.

**Caveat:** the banner is a dark-green plate at **y≈500–545 spanning all four slots**, and
their icons span y≈428–590 — it occludes the middle ~28% of every icon. Label bars
(y≈594–630) stay clear. See the rolling-snapshot design in
`docs/superpowers/plans/2026-08-22-item-identification.md` §4.1.

Post-completion evidence (the `TRADE_COMPLETE` frame) is still **unanswered**.

### Q13 — Chroma/base Hamming distances?

**Answered on real icons (2026-08-22).** The earlier synthetic result (chroma_fang vs fang →
phash=2, dhash=1, colorhash=4) did not survive contact with real MuMu crops.

Method: query with the Chroma Sweet icon from `filled trade window after cooldown.png`,
rank against the 8 visible inventory icons, correct answer `Sweet`. Margin = (1st − 2nd) as
a share of the score range.

| method | picks | Sweet rank | margin |
|---|---|---|---|
| **`hist_match` + background mask** | Sweet | **1st** | **38.3%** |
| dhash (raw) | Sweet | 1st | 24.1% |
| TM_CCOEFF_NORMED (raw) | Sweet | 1st | 16.9% |
| phash + mask | Sweet | 1st | 16.7% |
| `hist_match` (raw) | Sweet | 1st | 1.4% |
| phash (raw) | **Snowstorm** | 2nd | — |
| `colorhash` | **Rainbow** | **8th** | 0.0% |

Three conclusions:

1. **Masking the flat slot background matters more than the choice of metric.** The
   background is ~⅔ of every crop and identical across items; unmasked methods spend most
   of their capacity describing it. Masking flips phash from wrong to right and takes
   `hist_match` from 1.4% (correct by luck) to 38%.
2. **`colorhash` must leave the §11.5.5 composite** — it ranks the correct answer last of
   eight. Since the composite requires all members to agree, it would veto correct matches.
   §28.8's `test_colorhash_differentiates_chroma` (`assert distance > 4`) also fails on its
   own synthetic pair, which measures exactly 4.
3. **Rank with a margin, not absolute thresholds.** §11.5.6's fixed cutoffs cannot work
   when true-pair and false-pair distances overlap.

**Chroma is not the main case.** OCR reads the `Chroma` ribbon at 0.99/0.92 confidence in
~10 ms, so chroma is a text problem. The real pixel problem is **year/event variants**: the
seed has 96 colliding `(display_name, type)` groups covering ~252 items, of which only 25
are base+chroma — the other **71 groups (~202 items)** are year variants (seven guns named
`Stickers`, three knives named `Ghosts`) with no badge and no text. Only artwork differs.

---

## Cookie inject path

Same as Nest `AdbService.injectCookie`: force-stop → `adb root` → sqlite rewrite of  
`/data/data/com.roblox.client/app_webview/Default/Cookies`  
Scripts: `scripts/phase0/inject_cookie.py`, `inject_from_db.js` (prefer bot **opbloxbm**).

---

## Transport / screenshot contract

- Live nemu_ipc under tablet.1: **`(900, 1600, 3)`** (`enforce_d1_shape=False`).
- Spec D1 `(1080, 1920, 3)` not enforced until a safe landscape preset exists.
- Scene templates: MuMu shared-folder `emu frames` + `agent/templates/` (not desktop-ref fixtures).

---

## Delivered code

- `agent/` — clock, driver protocol, KotoneDriver, provision, guard, verify
- `tests/harness/` — FakeDriver, ScriptedDriver; L0 14 tests
- `scripts/phase0/` — spikes + cookie + MM2 helpers
- Findings: this file

---

## Progress since findings (2026-08-21 later)

Canonical living matrix: repo-root `emu-screen-reader-bot.md` **§36**.

| Item | Status |
|------|--------|
| Join entry (tablet + lobby mode) | **Landed** — `agent/lobby_flow.py` |
| Fixed XY hit_targets + click-results | **Landed** — `agent/hit_targets.py`, visual tests |
| Accept cooldown 5s helper | **Landed** — `agent/cooldown.py` (not wired to trade handler) |
| VIP bare `&` + `-p com.roblox.client` | **Landed** — Python scripts + Nest `launchRoblox` |
| ADB port → MuMu instance map | **Landed** — `agent/mumu_map.py` |
| Kotone Android-ready ADB fallback | **Landed** — `instance_android_ready` / `adb_sys_boot_completed` |
| Trade request→window→confirm flow | **Not started** — next slice (§36.3) |
| Full Scene FSM | **Not started** |
| Phase 0 complete | **NO** |

## Progress since findings (2026-08-22)

| Item | Status |
|------|--------|
| L0 suite | **81 passed** (`pytest -m "not live"`), up from 14 |
| Partner-accept frame captured | **Landed** — `user offer accepted.png`; banner geometry measured |
| Real chroma/variant hash calibration (Q13) | **Landed** — see Q13 above; supersedes the synthetic run |
| OCR speed characterised | **Landed** — det+rec 400–573 ms vs **rec-only ~10 ms** on fixed crops |
| Item identification design | **Landed** — `docs/superpowers/plans/2026-08-22-item-identification.md` |
| `ItemExtractor` / `ItemIconLibrary` code | **Not started** — plan steps 1–7 |
| Trade request→window→confirm flow | **Not started** |
| Handler de-blocking (A3 / kill switch) | **Not started** — prerequisite for the above |

### OCR timings (RapidOCR PP-OCRv3 en, `.venv312`)

| call | ms | note |
|---|---|---|
| det+rec over one region | 400–573 | **never use in the loop** |
| rec-only on a fixed crop | ~10 | 14× faster; requires frozen geometry |
| 8 label crops, rec-only, sequential | 72.5 | reads all 8 names correctly |

Rec-only is viable only because resolution is frozen at 1600×900 — the same assumption
`agent/hit_targets.py` already relies on. Batching was not available on this RapidOCR
build (`text_recognizer` is not exposed); sequential is fast enough.

### Template inventory

29 templates under `agent/templates/`, manifest-tagged across 6 scenes: `BOOTING` (4),
`IDLE_LOBBY` (14), `TRADE_WINDOW` (7), `AWAITING_CONFIRM` (2), `TRADE_COMPLETE` (1),
`DISCONNECTED` (1).

**Note:** the manifest's `scene` tags use the *spec* vocabulary (§7) while `agent/state.py`
uses its own `Scene` enum (`LOBBY`, `TRADE_REQUEST`, `DEVICE_SELECT`, `LOADING`, …). The
tags are metadata only — `classify_scene` hardcodes template IDs in its `detect_*`
functions and never reads `TemplateSpec.scene`. The two vocabularies should be reconciled.

Missing: a `their_offer_accepted` template for the partner-accept banner.

## Remaining to close Phase 0

1. Safe landscape dims for D1 (or amend D1 to tablet.1) — **amended to 1600×900** in agent driver / spec §36.2.
2. MuMu trade-window + completion evidence (Q7) — templates captured; **runtime trade_flow still missing**.
3. Real ItemIconLibrary + hash recalibration (Q13) — scene-template calibration replaces synthetic fang/chroma.
4. Join entry: tablet choice + immediate lobby-mode switch — **done** (`agent/lobby_flow.py`).
5. Delta dismiss/mask; boot check with lobby anchors.
6. §24 corpus volume still short.

## Go / no-go summary

| Capability | Decision |
|------------|----------|
| MuMu freeze (non-resolution) | **GO** |
| Spec §23 custom 1920×1080 here | **NO-GO** |
| nemu_ipc screenshots | **GO** |
| Accessibility text | **NO-GO** |
| Username OCR | **GO** |
| Item OCR (inventory) | **GO** (observational) |
| Desktop PNGs as MuMu templates | **NO-GO** |
| HashVerifier — `colorhash` in composite | **NO-GO** (ranks truth last of 8) |
| HashVerifier — masked `hist_match`, ranked | **GO** (38.3% margin on real icons) |
| Roblox CDN icons as reference library | **UNVERIFIED** — gated by `icon_library_spike.py` |
| Phase 0 complete | **NO** |
