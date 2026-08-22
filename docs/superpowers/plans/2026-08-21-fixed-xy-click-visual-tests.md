# Fixed XY Click Visual Tests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pin button (x,y) hit targets and generate annotated before/after PNGs under `tests/fixtures/phase0/click-results/` for device select, lobby settings, trade request, trade window, and reconnect.

**Architecture:** `agent/hit_targets.py` holds pinned coords + before→after transitions. A unit test matches button crops on before frames, asserts the point is inside the match bbox, draws overlays, and copies after frames. No live ADB. No `close_server` case.

**Tech Stack:** Python, OpenCV, pytest, existing `agent.vision` / `templates_registry`.

## Global Constraints

- Resolution 1600×900 MuMu tablet landscape
- Templates from `AGENT_TEMPLATE_ROOT` or MuMu `emu frames` / synced `agent/templates`
- Lobby toggle = gray→blue only; no close-server click case
- Always overwrite `click-results/` on test run
- TDD: failing test first

---

### Task 1: Seed coords + `hit_targets` module

**Files:**
- Create: `agent/hit_targets.py`
- Create: `scripts/phase0/seed_hit_targets.py` (print crop centers)

**Produces:** `HitTarget` dataclass, `HIT_TARGETS` list, `point(action_id)`, `targets_for_group(group)`

- [x] Seed centers from crop matches on before frames
- [x] Implement `hit_targets.py` with pinned ints + transitions from design table (no close_server)
- [x] Unit test import + required action_ids present

### Task 2: Visual click-results test

**Files:**
- Create: `tests/unit/test_hit_targets_visual.py`
- Create: `tests/fixtures/phase0/click-results/README.md`

**Produces:** annotated/after PNGs; pytest fails if point misses crop

- [x] Write test that iterates HIT_TARGETS, asserts bbox, writes PNGs
- [x] Run pytest; fix coords until green
- [ ] Commit results folder images (when user asks)

### Task 3: Status update

- [x] Mark design status approved/implemented
- [x] Summarize paths + how to regen (see design spec + `agent/README.md`; living matrix in `emu-screen-reader-bot.md` §36)
