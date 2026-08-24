# Item Verification Upgrade — Execution Plan

## Context

The MM2 screen-reading agent verifies trade offers by **OCR name + quantity only**
([_verify_against_leg](agent/trade_flow.py) → [offer_mismatch](agent/trade_validation.py)).
Two exploitable gaps, both confirmed against the live DB (1080 items):

- **Rarity gap (open today, trivial to exploit):** 575 items share a display name.
  A partner offering Bat GODLY against a leg for Bat LEGENDARY passes verification.
- **Artwork gap (needs a same-rarity twin):** **150 collision groups (388 items)** share
  name + rarity + chroma and differ only in artwork — e.g. Stockings COMMON knife vs
  Stockings COMMON gun. No text or colour read can separate them. (Measured on the seed
  CSV with the screen-observable key — name+rarity+chroma, *without* type; group sizes:
  120×2, 11×3, 7×4, 5×5, 3×6, 2×7, 1×10, Stickers-COMMON at 20.)
- **Year variants are distinct designs, not year-stamped** (verified on the Stockings
  group renders): no year text appears in the artwork, the models simply differ.
  Good news — distinct designs are phash's strong case (cross-domain gap 0.812 vs
  0.656 even for two same-name guns). No artwork-OCR tier is planned.

Measurements backing every method choice (see the published "The Stockings Test" artifact):

| Fact | Number |
|---|---|
| OCR labels, live | 8/8 at 0.96–1.00 confidence |
| phash native↔native genuine | 0.969–1.000 (byte-identical when the slot doesn't move) |
| phash CDN↔native genuine | 0.812 (n=1, wiki-sourced) vs impostor ceiling 0.781 |
| hist+mask CDN↔native | **picked the wrong item** (same-rarity knife) — shape-blind |
| phash grid-card ↔ offer-slot (cross-context) | 0.844 |
| Speed: phash vs hist+mask per query | 0.23 ms vs 0.98 ms (both trivial in the ~350 ms tap budget) |
| rbxcdn reachability from bot host & emulator guest | **blocked** (TLS reset) — but `ROBLOX_PROXY_URL` proxy pattern exists in the codebase |

## Decisions and why

| Decision | Why |
|---|---|
| **OCR stays the primary check; hash is a tiebreak only** | OCR is the proven tier (8/8 live, failure modes fixed across five live commits). A hash tier fronting it would be either a miss or an untrustworthy hit for most items (CDN margin 0.031 over the impostor ceiling), so OCR would run anyway. Hash runs only where OCR is *provably blind*: inside a collision group. |
| **Rarity + chroma wired first, before any image tech** | Closes the exploitable-today gap with zero new infrastructure — `rarity_from_plate` already works on offer-slot plates; only the wiring is missing. |
| **phash, not hist+mask, for artwork** | hist+mask handed the forced choice to the same-rarity knife (0.718 vs 0.704) — colour histograms are shape-blind, which is exactly the failure the tiebreak must prevent. phash ranked correctly (margin +0.156) and is 4.3× faster. hist+mask kept as a *corroborating* vote where overlay noise hurts phash (cursor case: hist 0.971 vs phash 0.781). |
| **Native captures preferred; CDN renders as fallback only** | Same-domain matching scores 0.969–1.000 with a ~0.19 clearance over the impostor ceiling; cross-domain scores 0.812 with 0.031 clearance. CDN refs are therefore restricted to *forced choice inside a collision group* (relative ranking), never open-set identification; native refs may identify open-set at ≥0.95. Native evicts CDN per item as coverage grows. |
| **Leg carries `item_details_id` + rarity + chroma** | A collision group is *defined* by identical name+rarity+chroma, so those fields cannot say which item the leg means; only the id can. The backend already loads full `ItemDetails` on every leg (`tradeInclude`) and currently discards it — sending the id costs nothing. |
| **Collision map = DB query, delivered per leg** | Derivable data must never be hand-maintained: `GROUP BY (normalized name, rarity, chroma)` cannot go stale when new items are seeded. Not the `ItemGroup` table (curated, hand-managed → a missed membership row = a silently unguarded item). Per-leg delivery (≤8 items × group members = bytes) has no cache-invalidation problem. |
| **New `ItemReference` table, not a column on `ItemDetails`** | One item needs several hashes: per context (offer slot / grid card / claim modal render differently) × per source (CDN vs native) × per game version (invalidation without history loss). Crop bytes ride along for the hist fallback and re-hashing. Eviction is an insert, not an update. |
| **Postgres = truth; agent holds a RAM dict; no Redis store** | Data is <100 KB — fits anywhere, so choose by semantics: FK integrity, durability, `gameVersion` versioning → Postgres. Runtime lookups → in-process dict (ns). Redis's failure mode (eviction/flush) *silently* downgrades verification; a missing Postgres row is a loud refusal — in a refuse-don't-guess system, never add a silent failure mode. Existing pubsub broadcasts "resync". |
| **Mirror job runs server-side through the existing Roblox proxy** | rbxcdn is TLS-blocked from the bot host and emulator. The codebase already routes Roblox calls via `ROBLOX_PROXY_URL` + `proxykey` (web avatar routes, `user.service.ts`); `packages/roblox` `getAssetThumbnails` already fetches thumbnail URLs. The mirror job composes the two and stores bytes in `ItemReference`. |
| **Capture is a side-job of normal operation, not a crawl** | The bot already screenshots its own offer slots every trade (exact-context refs, free), the claim modal on every receive (196×176, clean), and the grid during adds. Ownership auto-labels: a bot holding exactly one member of a group knows which item its capture is. |

---

## Phase 0 — Calibration measurements (blockers for Phase 2/5 thresholds)

Scripts in the `scripts/phase0/` style; no production code.

1. **Measure the 3 unmeasured plate hues** (VINTAGE, HALLOWEEN, CHRISTMAS) from live
   captures; add to `RARITY_PLATE_HUE` in [agent/trade_window.py](agent/trade_window.py).
   Until measured, those rarities are *exempt* from the hard gate (treat as unknown →
   refuse only if the leg demands them).
2. **Chroma chip on offer slots at 800×450**: chips are confirmed present on slots
   (1600×900 fixtures); measure the chip box geometry relative to `slot_box` and
   calibrate `chroma_hue_bands` on slot-sized chips.
3. **Re-run the phash/hist protocol at production size** (78×78 crops from live
   800×450 frames): re-derive genuine floor, impostor ceiling, margins. All published
   numbers are 1600×900 and are carried as *protocol*, not constants ("measure, do
   not rescale").

## Phase 1 — Leg identity plumbing

**TS (two files + one bugfix):**
- [apps/bot/src/modules/websocket/schemas/base.ts](apps/bot/src/modules/websocket/schemas/base.ts)
  `TradeItemSchema` → add `itemDetailsId`, `rarity`, `chroma` (data already in memory
  via `tradeInclude`; `bot_action.data` is an untyped `z.record`, so the wire needs no
  other change).
- [apps/bot/src/modules/websocket/handlers/base.handler.ts](apps/bot/src/modules/websocket/handlers/base.handler.ts)
  `toTradeItems` → map the new fields from `item.itemDetails`.
- **Bugfix while there:** `trade-accept-requested.handler.ts` matches items by *name
  only* (`findMissingItems`, `hasBotItemsMismatch`) while `trade-started.handler.ts`
  matches name+type — align both to `itemDetailsId` once it exists.

**Python:**
- [agent/trade_session.py](agent/trade_session.py) `ExpectedItem` → add
  `item_details_id`, `rarity`, `chroma` (keep name for OCR matching).
- [agent/trade_driver.py](agent/trade_driver.py) — delete the name-keyed `rarities`
  dict (cannot represent same-named items); build `PlanItem`s from the identity fields.

## Phase 2 — Per-slot verify with rarity + chroma (closes the live hole)

- Port the chip test: `slot_chroma_chip_box(side, index)` + reuse `chroma_hue_bands`
  in [agent/inventory_grid.py](agent/inventory_grid.py) / [agent/trade_window.py](agent/trade_window.py).
- Extend `read_offer` to return per-slot `(label, quantity, rarity, chroma)` using
  `rarity_from_plate(frame, label_box(side, i))`.
- Replace `offer_mismatch` in `_verify_against_leg` / `_offers_match_leg` with the
  per-slot [validate_offer](agent/trade_validation.py) shape (already built, unwired) —
  name-dict aggregation cannot see two same-name items in one offer.
- **Occlusion rule:** full read at verify #1 (pre-accept, clean frame). At verify #2,
  if "OTHER PLAYER HAS ACCEPTED." may overlay the partner row, re-check text+plates and
  require the slot fingerprint unchanged via [TradeWatcher](agent/watch.py) (built,
  unwired) instead of re-reading occluded artwork; changed-while-occluded → refuse.
- Unreadable plate where the leg's rarity is needed → refuse (None means "don't
  know", never a default).

## Phase 3 — Collision map

- **Normalizer in `@bloxswaps/common`** (next to `slugifyName`): `normalizeItemName` —
  casefold, fold confusable glyphs (`l/1/|/! → i`, `0 → o`, `5 → s`, `8 → b`, `2 → z`),
  strip non-alphanumerics. Must mirror `agent/item_match.py normalize()` exactly, which
  is why the grouping is done in TS with the shared util, not in SQL.
- API-side: fetch `{id, displayName, rarity, chroma}` (1056 rows, already cached in
  [item.service.ts](apps/api/src/modules/item/item.service.ts)) and group in memory by
  `` `${normalizeItemName(displayName)}|${rarity}|${chroma}` ``; keep groups with >1
  member; index as `Map<ItemDetails["id"], CollisionSibling[]>` (each id → its siblings).
  Raw-SQL equivalent for inspection / a materialized view:

  ```sql
  WITH normalized AS (
    SELECT id, display_name, rarity, chroma,
           regexp_replace(lower(display_name), '[^a-z0-9]', '', 'g') AS norm
    FROM item_details
  )
  SELECT norm, rarity, chroma, count(*) AS member_count, array_agg(id) AS item_ids
  FROM normalized
  GROUP BY norm, rarity, chroma
  HAVING count(*) > 1
  ORDER BY member_count DESC;
  ```
- Delivered **per leg**: each dispatched item carries its group siblings
  (`{itemDetailsId, rarity, chroma}` each) inside the extended `TradeItemSchema`
  payload. No agent-side sync needed for the trade path.
- Grid path (bot's own adds) gets the full map at startup via a small authenticated
  fetch or bus message — needed because `add_plan` meets arbitrary owned items.

## Phase 4 — `ItemReference` table + mirror job

- **Migration** (`packages/database`): `ItemReference` —
  `itemDetailsId FK · context (OFFER_SLOT|GRID_CARD|CLAIM_MODAL) · source (CDN|NATIVE) ·
  gameVersion · phash Bytes · crop Bytes · capturedByBotId? · createdAt`,
  `@@unique([itemDetailsId, context, source, gameVersion])`.
- **Mirror job** (`apps/api`, modeled on
  [item-stock-snapshot.service.ts](apps/api/src/modules/stat/item-stock-snapshot.service.ts)'s
  `@Cron` + Redis tick-lock): for items in collision groups (388 needed; all
  1056 optional), resolve fresh thumbnail URLs via `packages/roblox`
  `getAssetThumbnails` and download bytes **through `ROBLOX_PROXY_URL`** (same
  proxy-header pattern as `apps/api/src/modules/user/user.service.ts:49`), upsert
  `source=CDN` rows. Daily cron + on-demand admin trigger (mirror the existing
  `refreshItemImages` admin path).
- **Preprocess+hash build step** (Python script, since preprocessing must match the
  agent): composite on slot-grey, resize to live crop size per context, blank badge +
  chip zones, phash → write back to the row. Rationale: the stored hash is "hash of
  the render *made to look like a slot*", not of the raw PNG.
- New pubsub channel `item:references` (3-edit pattern in `packages/pubsub`) to
  broadcast "resync" to agents.

## Phase 5 — Hash tiebreak in the agent

- Agent loads `{itemDetailsId → {context → {source, phash}}}` into a RAM dict at
  startup (via leg payload for trade items; sync for the grid).
- In per-slot resolution: when name+rarity+chroma leaves >1 candidate →
  forced-choice phash against the group members' refs at the slot's context.
  - `NATIVE` refs: accept the winner at ≥ native threshold (from Phase 0 calibration).
  - `CDN` refs: winner must clear the calibrated margin; below margin → **refuse**
    (`BOT_ITEMS_MISMATCHED`-class reason; consider a dedicated `AMBIGUOUS_ITEM`).
  - No refs for the group → refuse (map marks the group non-separable → backend
    should not have listed it; Phase 3 gives the listing-time guard).
- Preprocessing shared with Phase 4's build step (one module, imported by both).

### Bot-side grid gate (decided: pre-tap card gate in `add_plan`)

The bot-offering side has the same blindness, at a different spot: **several cards can
satisfy one plan line** (bot owns Stockings-knife *and* Stockings-gun; the walk taps the
first match; the post-add audit passes because the *names* match). This is not
`best_match`'s tie refusal — that guards one card against several plan lines, the
inverse case.

**Mechanism** — in `add_plan`'s per-card loop
([agent/inventory_grid.py](agent/inventory_grid.py)), after `best_match` picks a
candidate:

```
if candidate.collision and candidate.owned_members > 1:
    crop  = row_card_box(row_y, column) → blank badge + chip → phash
    winner, margin = forced_choice(crop, sibling GRID_CARD refs)
    if winner != candidate.item_details_id or margin < threshold:
        continue          # SKIP this card and keep walking — do NOT refuse
```

- **Skip, don't refuse:** the wanted variant sorts adjacent (same name + rarity), so
  the right card is usually the next one. Refusal stays where it already lives — walk
  exhausted with `outstanding` non-empty → `GridReadError` → `BOT_MISSING_ITEMS`.
- **Ownership shortcut (adjunct):** plan payload carries `owned_members` per collision
  item; when it is 1, the hash gate is skipped entirely — a card matching
  name+rarity+chroma can only be the owned item. Allocation policy (route legs away
  from multi-member holders) makes the gated case rare.
- **Offer-slot confirm (adjunct):** extend the post-add audit
  ([inventory_grid.py:544](agent/inventory_grid.py)) — for collision items, phash the
  bot's own offer slot against the wanted item's `OFFER_SLOT` refs, catching a reflow
  that slid the sibling under the tap between read and tap. Checked where failure is
  still recoverable, before anything is armed.
- Refs: `GRID_CARD` context (native from the sweep; CDN preprocessed to card size is
  acceptable as forced-choice — cross-context measured 0.844).
- **Telemetry:** log every hash decision (slot, candidates, scores, margin, source,
  verdict) as JSONL — this dataset later justifies (or kills) flipping to hash-first,
  and flags degrading refs after game updates.

## Phase 6 — Native capture side-job

- **Offer-slot hook:** after `add_plan`'s post-add audit passes, crop the bot's own
  occupied slots — identity known from the plan → exact-context `OFFER_SLOT` refs.
- **Claim hook:** in `claim_all`, crop the 196×176 icon; label from the leg's expected
  receive; provenance-tag rows (`ledger-claimed`) vs operator-verified.
- **Grid sweep:** one pass per bot over its inventory; auto-label where the bot owns
  exactly one member of a group (ownership collapse); multi-member holdings queue for
  a one-time operator confirmation.
- Persistence path (bus not yet wired): captures land in a local dir
  (`tests/fixtures/refcaptures/` style, gitignored) + an import script pushes to
  `ItemReference` with `source=NATIVE`; later replaced by a bus message.
- Read-time preference `NATIVE > CDN` makes eviction automatic; `gameVersion` from
  `dumpsys package` (driver `app_info`) tags every capture.

## Not in scope (explicitly)

- Wiring the Nest↔Python bus / `TradeDriver` into `main.py` — separate track; this
  plan's Python changes live in the verify/session layer both paths share.
- Hash-first-for-all-items — revisit only when Phase 5 telemetry shows native
  coverage + margins that beat the OCR tier.
- Redis as a reference store — rejected (silent-failure semantics).

## Verification

- **Unit:** extend `tests/unit/test_trade_flow.py` / `test_trade_driver.py` /
  `test_trade_window.py` with per-slot rarity/chroma fixtures (same-name
  different-rarity offer must refuse; same-name same-rarity without refs must refuse;
  with refs must resolve). New `test_item_reference.py` for preprocessing determinism
  (hash(preprocess(x)) stable across runs).
- **Fixture replay:** the 1600×900 and live800 fixtures already contain collision
  items (Stockings gun, chroma items) — assert the new verify's verdicts on them.
- **Live:** one supervised trade against a partner offering (a) wrong-rarity same-name
  item → abort pre-accept; (b) the correct collision item with CDN refs present →
  completes; (c) collision item with refs removed → refuses.
- **TS:** `pnpm test` in `apps/bot` (vitest) for `toTradeItems` field mapping and the
  accept-requested matching fix; `pnpm migrate` + `pnpm generate` for the schema.
- **Mirror job:** run once via the admin trigger against the ~255 collision items;
  verify row counts and that hashes are non-null; then let the cron take over.

## Order & dependencies

```
Phase 0 (calibration)  ──┐
Phase 1 (leg identity) ──┼─→ Phase 2 (rarity+chroma verify)  ← ships alone, closes the live hole
Phase 3 (collision map) ─┘         │
Phase 4 (table + mirror) ──────────┼─→ Phase 5 (hash tiebreak) → Phase 6 (captures) → telemetry review
```

Phases 0–2 are the urgent tranche (no image tech, closes today's gap).
Phases 3–5 add the artwork tier. Phase 6 runs opportunistically forever.
