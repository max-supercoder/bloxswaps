# Item Identification — MM2 Trade Agent

**Date:** 2026-08-22
**Branch:** `emu-screen-reader-bot`
**Spec:** repo-root `emu-screen-reader-bot.md` §11.4 / §11.5 / §11.6
**Supersedes:** the `HashVerifier` composite as written in §11.5.5

---

## 1. Where we are right now

### Landed and working

| Area | State |
|---|---|
| MuMu provisioning (non-resolution freeze) | Working — `agent/provision.py` |
| Transport | `nemu_ipc` via `agent/driver_kotone.py`; 16.7 ms mean vs 551 ms ADB |
| Screenshot contract | `(900, 1600, 3)` — tablet.1 landscape, **not** the spec's 1920×1080 |
| Scene templates | 25 captured under `agent/templates/`, manifest-driven |
| Fixed-XY tap targets | `agent/hit_targets.py` — 9 targets pinned at 1600×900, visually regression-tested |
| Join entry (tablet + lobby mode) | `agent/lobby_flow.py` |
| ADB port → MuMu instance map | `agent/mumu_map.py` |
| Accept cooldown (5 s) | `agent/cooldown.py` — helper exists, **not wired into the trade handler** |
| VIP launch fix | `apps/bot/.../adb.service.ts` — bare `&`, `-p com.roblox.client` |
| L0 test suite | 14 tests green under `.venv312`, `pytest -m "not live"` |

### Known-broken / not started

| Gap | Impact |
|---|---|
| **Handlers block the tick** — `handle_trade_window` loops up to 60 s ([trade_flow.py:218](../../../agent/trade_flow.py)) | Violates A3 (one tap per tick); kill switch and watchdog unreachable mid-trade; blocks everything in this plan |
| **Outcome inferred from absence** — returns `completed_no_confirm` when the window vanishes | Violates S3/S6; partner-cancel and completion are indistinguishable |
| **`UNKNOWN` is always a legal transition** ([state.py:107](../../../agent/state.py)) | One bad classify launders an illegal transition |
| **No `AWAITING_CONFIRM` / `TRADE_COMPLETE` scenes** | The most safety-critical transition is the one the FSM never guards |
| **Nothing is persisted** — no `TradeSession`, no `ActionRecord`, no event log | A live trade leaves zero durable record |
| **No kill switch, no watchdog** in `run_loop` | Ctrl-C is the only stop |
| **No template/manifest caching** | `cv2.imread` per match; §11.1's ≤50 ms budget unmeasured |
| **Item identification** | Does not exist — this plan |

### Environment facts that override the spec

- Python **3.12 only** (`.venv312`). kotonebot is NO-GO on 3.13.
- `kotonebot[android]==0.19.1`, `rapidocr_onnxruntime==1.4.4`, opencv 4.14.
- Resolution frozen at **1600×900**, not 1920×1080. §23.2's custom-resolution
  commands produce a portrait strip on MuMu v5 — do not run them.
- Roblox exposes no game UI via accessibility. OCR + templates only.

---

## 2. Why this work

The agent can execute a trade but cannot say *what was traded*. §14's ledger fields
`items_gained` / `items_lost` are therefore unpopulated, and an incident today is
un-investigable.

We measured the options on two real MuMu captures rather than assuming. Three results
reshaped the design.

**a. Chroma is a text problem, not a pixel problem.** The word `Chroma` is printed on
the icon. Rec-only OCR on a fixed crop reads it at **0.99 / 0.92 confidence in ~10 ms**.

**b. Year variants are the real pixel problem.** In `item-details-seed.json`:

| collision type | groups | items |
|---|---|---|
| base + chroma | 25 | 50 |
| **year / event variants** | **71** | **~202** |

Seven guns share the display name `Stickers` (2021, 2022, 2024, Summer 2023,
Xmas 2021…). Three knives share `Ghosts`. There is no badge and no text — **only the
artwork differs**. The live capture `user offer accepted.png` shows two `Stickers`
side by side in one offer. This is what image comparison is actually for, and it is a
far stronger case than chroma.

**c. `colorhash` is actively harmful.** Ranking a Chroma Sweet icon against 8 inventory
icons, it placed the correct answer **last of eight** with a first-place margin of zero.
§11.5.5 requires all composite members to agree, so `colorhash` would veto correct
matches. It must be removed. Relatedly, §28.8's `test_colorhash_differentiates_chroma`
asserts `distance > 4` and the synthetic pair measures exactly 4 — that test fails on
the data it was written for.

---

## 3. Measurements

Per 128×128 icon, `.venv312`, opencv 4.14, on `filled trade window after cooldown.png`.

### Speed

| operation | ms | note |
|---|---|---|
| RapidOCR **det+rec**, one region | **400–573** | never do this |
| RapidOCR **rec-only**, fixed crop | **~10** | 14× faster; requires known geometry |
| foreground mask | 0.54 | |
| resize to 128² | 0.15 | |
| band-histogram build | 0.039 | once per icon |
| **hist compare, precomputed** | **0.003** | vs a 500-item library = 1.5 ms |
| dhash compute / compare | 0.072 / 0.002 | |
| TM_CCOEFF_NORMED | 0.291 | |

**Budget.** §11.1 caps `detect()` at ≤50 ms and explicitly excludes OCR, so extraction
does not share that budget — but a tick must stay responsive. Full extraction is
**~100 ms** (8 label crops ≈ 80 ms + 8 icons ≈ 20 ms), so it runs on a worker, never
in-tick.

Two consequences:

- **Never enable text detection.** Fixed crops + `use_det=False, use_cls=False` only.
  This is possible solely because resolution is frozen — the same assumption
  `agent/hit_targets.py` already makes.
- **No hash shortlist stage.** A precomputed-histogram compare (0.003 ms) is as cheap
  as a hash XOR (0.002 ms). Rank the candidate set directly; a dhash pre-filter would
  add code and buy nothing.

### Accuracy

Query = the Chroma Sweet icon (OCR reads `Sweet`). Library = the 8 visible inventory
icons. Correct answer = `Sweet`. Margin = (1st − 2nd) as a share of the score range.

| method | picks | Sweet rank | margin |
|---|---|---|---|
| **`hist_match` + mask** | Sweet | **1st** | **38.3%** |
| dhash (raw) | Sweet | 1st | 24.1% |
| TM_CCOEFF_NORMED (raw) | Sweet | 1st | 16.9% |
| phash + mask | Sweet | 1st | 16.7% |
| TM_CCOEFF + mask | Sweet | 1st | 14.0% |
| `hist_match` (raw) | Sweet | 1st | 1.4% |
| phash (raw) | **Snowstorm** | 2nd | — |
| `colorhash` | **Rainbow** | **8th** | 0.0% |

**Masking the flat slot background matters more than the choice of metric.** It flips
phash from wrong to right, and takes `hist_match` from a 1.4% margin (correct by luck)
to 38%. The background is ~two-thirds of every crop and identical across all items, so
unmasked methods spend most of their capacity describing it.

Ranking with a margin replaces §11.5.6's absolute thresholds, which cannot work when
true-pair and false-pair distances overlap.

---

## 4. Architecture

### 4.1 When to extract

Offers mutate freely until acceptance — `YOUR OFFER` differs between our two captures.
Extraction must fire at a moment the offer is provably frozen.

That moment is the **`OTHER PLAYER HAS ACCEPTED.` banner**: MM2 revokes an accept if
either side alters their offer, so while the banner is up their offer cannot change.

**Complication.** The banner is a dark-green plate at **y≈500–545 spanning all four
slots**, while their icons span y≈428–590. It occludes the middle ~28% of every icon —
precisely the band that carried the discrimination (Sweet 0.697 vs Snowstorm −0.347).

**Resolution — rolling clean snapshot.** Label bars (y≈594–630) are *not* occluded, so
names always read from the live frame. Only icon pixels need a pre-banner frame:

```
each tick in TRADE_WINDOW (~0.1 ms):
    fp = dhash(their_offer_icon_row)
    if fp != last_fp:
        clean_snapshot = (frame, fp); last_fp = fp

on banner appearing:
    names = rec_ocr(label bars, live frame)      # never occluded
    guard: names match clean_snapshot's names
           AND snapshot's un-occluded top band still matches live
    icons = crops from clean_snapshot             # unoccluded
    submit(worker, names, icons)
```

Guard fails → record `UNVERIFIED`. Never a guess. Fail-closed per §14.

### 4.2 Per-slot pipeline

```
1. name    rec-only OCR, label-bar crop           ~10 ms
2. rarity  mean colour of label bar -> enum       ~0.01 ms
3. chroma  rec-only OCR, badge crop               ~10 ms, gated by saturation test
4. qty     rec-only OCR, corner crop              ~10 ms, gated by brightness test
5. icon    crop -> resize 128 -> foreground mask  ~0.7 ms

6. candidates = ItemDetails WHERE
       displayName ≈ name        (prefix/fuzzy — labels truncate)
       AND type   == type
       AND chroma == chroma
       AND rarity == rarity

7. len == 1 -> identified; hist_match runs as confirmation only
   len >  1 -> rank by masked hist_match vs library; require margin >= MARGIN_MIN
               else -> AMBIGUOUS
   len == 0 -> UNIDENTIFIED, log raw OCR text
```

**The name join is `displayName`, and the resolved identity is `inGameName`.** The label
bar renders `ItemDetails.displayName` (`Gingerbread`), never the variant key
(`Gingerbread_K_2019`). So OCR matches on `displayName`, and what the ledger records is
the `inGameName` that hist_match selected from the candidate set. For the seven
`Stickers` guns, all seven share one `displayName` and differ only by `inGameName` —
which is exactly why step 7 exists.

Steps 3 and 4 are gated because most slots carry neither badge nor count (2 badges and
3 counts across 8 slots in our captures), so typical cost lands near 100 ms.

`rarity` from label-bar mean colour is effectively free and does real work — it splits
candidate groups before hist_match is consulted.

**Truncation.** The window shows `Sweet`; the seed has only `Sweetheart`. Name matching
must be prefix/fuzzy (`rapidfuzz`), never exact.

### 4.3 Icon library

Source: `packages/database/scripts/data/item-details-prod-snapshot-2026-04-14.csv`,
which already holds resolved CDN URLs
(`https://tr.rbxcdn.com/…/250/250/Model/Png/noFilter`) for all 843 items alongside
`in_game_name`, `display_name`, `type`, `rarity`, `chroma`. No Roblox API needed.

Built offline into `agent/templates/icons/` (git-ignored, rebuildable): fetch →
resize 128² → foreground mask → precompute the three band histograms + dhash →
`manifest.json` + one `.npz`.

> **Main risk.** Those are Roblox *catalogue* renders; the trade window shows MM2's
> in-game *viewport* render. They may not match. **Step 1 settles this before anything
> else is built.**

---

## 5. Files

New, under `agent/`:

| file | contents |
|---|---|
| `items.py` | `ItemExtractor`, `SlotObservation`, `TradeItems` (§11.4 shape) |
| `icons.py` | `ItemIconLibrary` — manifest load, masked hist compare, ranked lookup |
| `slots.py` | Slot geometry pinned at 1600×900, mirroring `hit_targets.py` |
| `ocr.py` | `rec_only(crop) -> (text, conf)`; one lazily-built RapidOCR engine |
| `extract_worker.py` | Single-thread queue; tick submits, worker attaches to the record |

Changed:

- `agent/verify.py` — keep `hash_distances`; **drop `colorhash` from the composite**;
  add `hist_score()` returning the float. kotonebot's `hist_match`
  (`kotonebot/backend/image.py:291`) returns `bool` and discards the number, and raises
  `ValueError` on any size mismatch — we need the score for ranking.
- `agent/state.py` — add `TRADE_PARTNER_ACCEPTED`; wire legal transitions.
- `agent/trade_flow.py` — emit the trigger (**depends on step 0**).
- `agent/templates/manifest.json` — add the `their_offer_accepted` banner template.

New scripts:

- `scripts/phase0/icon_library_spike.py` — the go/no-go gate in step 1.
- `scripts/phase0/build_icon_library.py` — fetch + mask + precompute.
- `scripts/phase0/calibrate_item_match.py` — extends `calibrate_hashes.py`; emits
  `MARGIN_MIN` and per-method separation.

Reuse rather than rebuild: `agent/templates_registry.py` (manifest loading),
`agent/hit_targets.py` (the fixed-XY-at-1600×900 pattern `slots.py` copies),
`agent/driver.py` (`assert_screenshot_contract`).

---

## 6. Ordering

**Step 0 — de-block the handlers. Prerequisite, not a preference.**
`handle_trade_window` blocks up to 60 s in its own loop. A per-tick snapshot and a
background worker cannot exist underneath it. Handlers become single-observation,
≤1-tap steps; `tick()` owns all waiting.

1. **Icon-library spike (hard gate).** Fetch CDN images for ~10 items visible in the two
   captures (`Rainbow Gun`, `Corrupt`, `Gingerscope`, `Stickers`, `Harvester`,
   `Icebreaker`, `Bauble`, `Sweet`). Masked-hist them against the real crops.
   **Gate: ≥8/10 rank #1.** On failure, switch to self-bootstrap — OCR inventory labels
   and store those crops — and the library grows from live play instead.
2. `slots.py` + `ocr.py` — pin geometry; prove rec-only reads all 8 labels and badges.
3. `icons.py` + full library build.
4. `calibrate_item_match.py` → set `MARGIN_MIN` from data, not by guess.
5. `items.py` — assemble the per-slot pipeline.
6. Banner template + `TRADE_PARTNER_ACCEPTED` scene + rolling snapshot.
7. `extract_worker.py` — wire to the tick.
8. Spec edits: drop `colorhash` from §11.5's composite; fix §28.8's
   `test_colorhash_differentiates_chroma`; record `hist_match` + masking in §11.5.

Steps 1–4 are offline and risk-free. Nothing touches the live loop before step 6.

---

## 7. Verification

- `pytest -m "not live"` green throughout. Step 0 rewrites the `trade_flow` suite.
- **Step 0:** `ScriptedDriver` test asserting **at most one tap per `tick()`** across a
  full accept→confirm sequence — the A3 regression test that does not exist today.
- **Step 1:** the 10-item gate above. A hard stop; do not proceed on failure.
- **Step 2:** assert rec-only OCR returns all 8 names from
  `filled trade window after cooldown.png`, and both `Chroma` badges from
  `user offer accepted.png`, each ≥0.9 confidence.
- **Step 4:** assert masked hist_match ranks the true item #1 for every colliding group
  present in the captures — including the two `Stickers`.
- **Step 5:** golden test — feed `user offer accepted.png`, assert `TradeItems`
  displayNames are `[Rainbow Gun, Sweet(chroma), Stickers, Stickers]` **and that the two
  `Stickers` resolve to different `inGameName` values**.
- **Step 6:** assert the occlusion guard — a banner frame with no clean snapshot yields
  `UNVERIFIED`, not a guess.
- **Step 7:** assert tick duration stays under budget while a worker job is in flight,
  and that a kill flag set mid-extraction still exits at the next tick boundary.
- **INV13:** identical accept/decline decisions with the extractor enabled and disabled,
  over a replayed session.

---

## 8. Open risks

1. **CDN renders may not match in-game viewport renders.** Step 1 settles it; fallback
   is self-bootstrap from inventory captures.
2. **Truncated labels** — `Sweet` vs `Sweetheart`. Fuzzy matching required; a truncation
   mapping to two different real items falls through to hist_match.
3. **The foreground mask is a heuristic** (modal colour, distance > 40). Production
   should store alpha at library-build time; the heuristic is for live crops only.
4. **Single-frame calibration.** `MARGIN_MIN` from step 4 is provisional until a real
   session's worth of slots has been measured.
5. **Banner geometry measured from one capture.** Confirm y≈500–545 holds across
   resolutions/accounts before relying on the occlusion mask.
