# MM2 Trade Bot — Production Specification

**Version:** 1.9
**Status:** In progress — scenes/flows + minimal legal-transition FSM landed; Class U/V confirmation and backend/extractor delivery **deferred** (see §36)
**Scope:** Autonomous MM2 trading agent on MuMu 12; fleet-ready backend communication; screen-verified interaction; optional observational item extraction with supplementary image-hash verification; deterministic state management; crash recovery; full event observability; four-level test architecture.

**Living progress:** §36 (gap matrix, plan divergences, deferred delivery, next coding slice). Phase 0 findings: `docs/superpowers/specs/2026-08-21-phase0-findings.md`. Fixed-XY design: `docs/superpowers/specs/2026-08-21-fixed-xy-click-visual-tests-design.md`.

---

## 1. Overview

### 1.1 Objective

An autonomous trading system for Roblox *Murder Mystery 2* running on MuMu 12 Android emulators. Each emulator is controlled by exactly one Agent process which: captures frames; detects UI state; identifies players; initiates and receives trade requests; applies a configured acceptance policy; issues emulator input; verifies every consequential action against subsequent screen evidence; optionally extracts item names for observational logging with supplementary image-hash verification; persists state; recovers from transport, emulator, process, and UI failures; and reports events to a Backend when reachable.

The Backend provides fleet-level observability, configuration, commands, event storage, and alerting. It is never critical to agent safety.

### 1.2 Item extraction & verification (optional module)

Item extraction is observational: for logging, auditing, and forensics only. The system MUST NOT assign item values, evaluate trade quality, calculate profit, or let item names override the acceptance policy.

Item identification uses a **primary method** (OCR on item-name text, or template matching on item icons) and an optional **supplementary verification layer** using perceptual image hashing (§11.5). Image hashing MUST NOT be the sole identifier for any item. Extraction is disabled by default and enabled only if Phase 0 establishes that item names are readable or item icons are reliably matchable. Extraction failure MUST NOT alter any accept/decline/confirm decision, and extraction test gates never block a phase.

### 1.3 What this system is not

Not a screen reader; not a TTS system; not a Lua injector or exploit; not a trade valuation engine; not a web/API-based MM2 trader. All interaction is external, via emulator input. MM2 trading has no public API — screen capture and input injection are the only stable interface, as an architectural constraint.

### 1.4 Normative language

**MUST / MUST NOT / SHOULD / SHOULD NOT / MAY** are normative (RFC 2119).

---

## 2. Definitions

| Term | Definition |
|---|---|
| **Agent** | One Python process controlling one emulator instance. |
| **Backend** | NestJS service: fleet communication, event storage, configuration, commands. |
| **Driver** | Agent-local abstraction around kotonebot and the selected transport; the only module that touches emulator transport. |
| **Scene** | A screen-verifiable UI condition (`IDLE_LOBBY`, `TRADE_WINDOW`, …). |
| **DetectionResult** | Structured vision output: ranked candidates, evidence, recognition status. |
| **Evidence** | A concrete observation: template name, match score, coordinates, OCR text, or accessibility node. |
| **Transition** | Scene change, valid only if legal (§8) and supported by evidence per its confirmation class (§10). |
| **Confirmation Class U** | Temporal confirmation for *unsolicited* screen changes: 2 consecutive supporting observations. |
| **Confirmation Class V** | Verification for *agent-issued actions*: 1 supporting observation within the action timeout. |
| **TradeSession** | Persisted object representing one trade lifecycle (§15). |
| **TradeOutcome** | Terminal classification of a TradeSession (§14). |
| **ActionRecord** | Persisted record of one issued input and its verification state (§12). |
| **UsernameProvider** | Abstraction reading usernames (OCR or accessibility). |
| **ItemExtractor** | Optional observational item-name reader (§11.4). |
| **HashVerifier** | Supplementary image-hash verification component (§11.5). |
| **ItemIconLibrary** | Reference set of item icon images with name mappings (§11.6). |
| **AcceptancePolicy** | Configured accept/decline rule. Data, not logic. |
| **Provisioner** | Script applying frozen emulator settings via MuMuManager (§23). |
| **Boot Check** | Startup validation: resolution, colorspace, foreground app, templates, version (§21). |
| **Unknown Frame** | Frame with no sufficiently strong, legal scene interpretation. |
| **Safe Boundary** | Point where a config change may apply without altering an active trade's semantics. |
| **Golden Output** | Expected detection/OCR/state result for a fixture frame, versioned against the detection configuration. |
| **Replay Session** | Recorded frame sequence + manifest of expected scenes, actions, events, and outcome, replayed through the full agent via FakeDriver/ScriptedDriver. |
| **Primary Identifier** | The main method for determining an item's identity (OCR text or template match). |
| **Supplementary Verification** | A secondary signal that corroborates or contradicts the primary identifier without being solely responsible for the identification decision. |

---

## 3. System Architecture

### 3.1 Topology

```
                         ┌──────────────────────────┐
                         │      NestJS Backend      │
                         │  WS gateway · events ·   │
                         │  commands · config ·     │
                         │  alerts · history        │
                         └────────────▲─────────────┘
                                      │ socket.io (agents connect outbound)
              ┌───────────────────────┼───────────────────────┐
              │                       │                       │
       ┌──────┴───────┐       ┌───────┴──────┐       ┌───────┴──────┐
       │  Agent #1    │       │  Agent #2    │       │  Agent #N    │
       │  state machine, vision, policy, actions, recovery      │  │
       │  + hash verify (supplementary)                          │  │
       └──────┬───────┘       └──────┬───────┘       └──────┬───────┘
              │ Driver (kotonebot → adbutils / nemu_ipc)     │
              ▼                      ▼                      ▼
        MuMu #0 :16384        MuMu #1 :16385        MuMu #N :1638(4+N)
              ▲
              │ MuMuManager (provisioning, lifecycle — §23)
```

The Backend MUST never interact with an emulator.

### 3.2 Role boundaries

| Component | Owns | MUST NOT |
|---|---|---|
| Agent | State, vision, policy execution, input, recovery, persistence | Control other agents; make fleet decisions; appraise trades |
| Driver | Emulator transport, screenshots, input, OCR, hierarchy reads | Own application state |
| Vision/Detection | Candidates and evidence | Issue taps; make policy decisions |
| UsernameProvider | Username observation | Change state |
| ItemExtractor | Item observation (optional) | Make policy decisions |
| HashVerifier | Supplementary icon verification (optional) | Be the sole item identifier; make policy decisions; issue taps |
| Policy | Accept/decline decision only | Touch vision, input, or emulator |
| Backend | Events, commands, config, history, alerting | Capture screenshots; issue emulator input; gate agent safety |
| MuMuManager | Emulator lifecycle/settings/apps | Make game decisions |

### 3.3 Communication channels (exactly three)

| # | Channel | Transport | Payload |
|---|---|---|---|
| 1 | Agent ↔ Emulator | Driver (kotonebot → adbutils or nemu_ipc) | pixels up; taps/swipes down |
| 2 | Screen-trader ↔ Backend | socket.io, outbound from the screen-trader | events up; commands down |
| 3 | Operator → Agent | OS keyboard hook (F12) | kill signal |

**C1.** Agent modules MUST NOT import `adbutils` or `uiautomator2` directly. All emulator transport — including read-only accessibility hierarchy dumps — is routed through the Driver, which normalizes transport exceptions. (Test code MAY construct transport-library exception objects to exercise the Driver's normalization matrix.)
**C2.** The Backend receives a projection of Agent state via events. The state machine is never serialized across Channel 2.
**C3.** The local kill switch MUST function with the Backend disconnected and Channel 1 failing.
**C4.** Accessibility/UI-tree data MAY be used exclusively as a read-only observation source through provider interfaces. It MUST NOT be used to inject actions, change game state, or bypass normal game interaction.

---

## 4. Agent Process Model

- **One Agent process per emulator.** One agent MUST NOT control multiple emulators.
- **Single-threaded deterministic core loop.** Commands and async events queue and are consumed at tick boundaries.
- Agent identity: `agent_id` = `agent-<n>`, from config.

---

## 5. Module Layout

```
screen_trader/
├── main.py        # entrypoint, main loop
├── config.py      # typed config (pydantic), versioned hot-reload subset
├── driver.py      # ONLY emulator-transport caller (kotonebot, hierarchy passthrough)
├── vision.py      # preprocessing, template matching, OCR, ROI ops
├── detect.py      # candidate generation, evidence aggregation, ranking
├── username.py    # UsernameProvider implementations
├── items.py       # ItemExtractor (optional, default disabled)
├── verify.py      # HashVerifier (optional, supplementary — §11.5)
├── icons.py       # ItemIconLibrary management (optional — §11.6)
├── state.py       # Scene, StateMachine, TradeSession, TradeOutcome
├── policy.py      # should_accept() only
├── actions.py     # ActionRecord lifecycle, timeouts, retry accounting
├── bus.py         # LogBus / DiscordBus / SocketIoBus behind one interface
├── guard.py       # kill switch, watchdog, boot check
├── persist.py     # atomic state persistence, forensic frames
├── clock.py       # injectable Clock/sleep (TR1)
├── provision.py   # MuMuManager invocation (settings, lifecycle)
├── recorder.py    # fixture/session capture mode (§28.5)
└── templates/     # frozen-capture PNGs (§24)
    └── icons/     # item icon reference images (optional — §11.6)

tests/             # §28.2 — lives beside screen_trader/ in the same repo
```

---

## 6. Driver Layer

```python
class KotoneDriver:
    """The only module that touches emulator transport.
    Backend (adb / nemu_ipc / scrcpy) is a config switch resolved at init.
    Constructible against any object implementing this protocol —
    production uses kotonebot; tests use FakeDriver/ScriptedDriver (TR2)."""

    def screenshot(self) -> np.ndarray: ...
    def tap(self, x: int, y: int) -> None: ...
    def swipe(self, x1, y1, x2, y2, duration_ms: int) -> None: ...
    def key_back(self) -> None: ...
    def ocr(self, frame, region: Rect) -> list[OcrResult]: ...
    def dump_hierarchy(self) -> str | None: ...
    def current_package(self) -> str | None: ...
    def app_info(self, package: str) -> dict | None: ...
    def screen_size(self) -> tuple[int, int]: ...
```

**D1 — Screenshot contract:** Target shape is a BGR `np.ndarray` of shape exactly `(H, W, 3)`, dtype `uint8`, frozen per environment. Original target was `(1080, 1920, 3)`; **current MuMu tablet.1 freeze is `(900, 1600, 3)` / 1600×900** (see §36.2). Any deviation from the *active* freeze is a fatal environment error. Templates and live frames share one channel order.
**D2 — Exception normalization:** the Driver MUST translate all transport exceptions into `DriverConnectionError`, `DriverTimeoutError`, `DriverInputError`, `DriverScreenshotError`. No raw transport exception may cross the Driver boundary.

### 6.3 Accessibility passthrough

kotonebot's uiautomator2 implementation exposes only seven primitives — no `dump_hierarchy`. If the Phase 0 accessibility spike succeeds, the Driver implements `dump_hierarchy()` by calling uiautomator2 on the same connection, wrapped in the same exception normalization. Providers consume the Driver's normalized output and never import transport libraries themselves.

---

## 7. Scene Model

```python
class Scene(Enum):
    # Visual scenes
    BOOTING
    IDLE_LOBBY
    PLAYER_MENU
    TRADE_WINDOW
    AWAITING_CONFIRM
    TRADE_COMPLETE
    # Machine states
    DISCONNECTED
    CRASHED
```

---

## 8. Legal Transitions

| From | To | Requirement |
|---|---|---|
| BOOTING | IDLE_LOBBY | Boot check passed (§21) |
| BOOTING | CRASHED | Boot timeout or boot check failed |
| IDLE_LOBBY | PLAYER_MENU | Player row tapped; menu evidence next frame (Class V) |
| IDLE_LOBBY | TRADE_WINDOW | Request accepted; trade window evidence next frame (Class V) |
| PLAYER_MENU | TRADE_WINDOW | Trade option tapped; window evidence next frame (Class V) |
| PLAYER_MENU | IDLE_LOBBY | Menu dismissal verified |
| TRADE_WINDOW | AWAITING_CONFIRM | Accept tapped; confirm UI evidence next frame (Class V) |
| TRADE_WINDOW | IDLE_LOBBY | (a) Decline tapped; lobby evidence; or (b) **window closed without completion evidence** — lobby evidence, Class U |
| AWAITING_CONFIRM | TRADE_COMPLETE | Completion evidence verified (§14) |
| AWAITING_CONFIRM | TRADE_WINDOW | Confirm unavailable; trade window evidence persists |
| AWAITING_CONFIRM | IDLE_LOBBY | **Window closed without completion evidence** — Class U |
| TRADE_COMPLETE | IDLE_LOBBY | Lobby state verified |
| Any | DISCONNECTED | DriverConnectionError / DriverTimeoutError |
| DISCONNECTED | BOOTING | Transport recovered |
| DISCONNECTED | CRASHED | Recovery exhausted |
| Any | CRASHED | Kill switch; watchdog; fatal safety condition; unknown-threshold exceeded (§16) |

Rows (b) — unsolicited window-close paths — exist because the partner cancelling is a *normal* event: the state machine may return to `IDLE_LOBBY` (input-safe), but the session outcome is recorded per §14, never as completed.

**No transition is valid merely because an input call succeeded.**

---

## 9. Screen as Source of Truth

- **S1.** A tap is an input request, never a state change.
- **S2.** Every consequential action MUST be followed by a new observation.
- **S3.** The Agent MUST NOT infer a scene solely because another scene is no longer detected.
- **S4.** When internal state conflicts with sufficient positive screen evidence, the screen wins — subject to the legal-transition guard and the applicable confirmation class.
- **S5.** Dangerous or ambiguous states fail closed: no Confirm, no Accept, no Decline while uncertain.
- **S6.** Fail-open/fail-closed split on unsolicited window close: the *state machine* may return to `IDLE_LOBBY`, but the *ledger* MUST NOT record a completed trade without completion evidence.

---

## 10. Confirmation Semantics

**Class U — unsolicited changes** (incoming trade request, partner readiness change, completion, partner cancel). The candidate MUST be supported by **2 consecutive observations** before the transition fires.

**Class V — action verification** (verifying the effect of an agent-issued tap). The expected evidence MUST appear in **1 observation within the action's timeout** (`action_timeout_ms`, default 5000). If the evidence does not appear within the timeout, the action enters `ActionUnknown` → observation/reconciliation per §12 — never an immediate re-tap.

Selection rule: if an active ActionRecord is awaiting verification and the observed candidate matches its expected post-action scene, Class V applies; otherwise Class U.

---

## 11. Observation Layer

### 11.1 Detection pipeline (deterministic)

1. Match all templates; keep matches ≥ `template_threshold` (default 0.85).
2. Group into candidates by **anchor** template.
3. Filter candidates to those **legal from the current scene** (§8).
4. If ≥ 1 legal candidate meets its accept threshold:
   - If the top two legal candidates imply *different handler actions* and their scores are within `ambiguity_epsilon` → `ambiguous = True`; no action this tick.
   - Otherwise `recommended` = top legal candidate; ties prefer continuity.
5. If 0 legal candidates but ≥ 1 illegal candidate → emit `illegal_transition` evidence; increment unknown counter.
6. Otherwise `unrecognized = True`; increment unknown counter.

Detection is **template-only**. OCR and accessibility reads are NOT part of `detect()`. Budget: ≤ 50 ms per frame at 1920×1080 grayscale (≤ 12 templates).

### 11.2 Evidence combinations

| Scene | Anchor | Corroborators |
|---|---|---|
| IDLE_LOBBY | `sidebar_header` | lobby background region |
| PLAYER_MENU | `player_dropdown` | `sidebar_header` |
| TRADE_WINDOW | `trade_window_frame` | partner_name region OCR-able; item slots present |
| AWAITING_CONFIRM | `btn_confirm` | `trade_window_frame` |
| TRADE_COMPLETE | `trade_completion` | window absence |
| (transient) | `loading_screen`, `reconnecting` | — reset unknown counter |

### 11.3 UsernameProvider

```python
class UsernameProvider(Protocol):
    def read_sidebar_usernames(self, frame) -> list[str]: ...
    def read_partner_username(self, frame) -> str | None: ...
```

Identity uses the **`@username` line only**; display names MUST NOT be used for policy matching.

### 11.4 ItemExtractor (optional, default disabled)

```python
@dataclass
class TradeItems:
    partner_items: list[str]
    our_items: list[str]
    extraction_complete: bool
    confidence: float
    errors: list[str]
    verification_results: list[dict] | None  # optional hash verification results
```

Pipeline: locate slots → determine ownership → read names (OCR/accessibility) → **supplementary hash verification (§11.5, optional)** → normalize → temporal stabilization → return. Extraction failure or disablement MUST NOT change any trade decision.

### 11.5 HashVerifier — Supplementary Image-Hash Verification

#### 11.5.1 Purpose and scope

The HashVerifier provides a **supplementary** signal that corroborates or contradicts the primary item identifier (OCR or template match). It MUST NOT be the sole basis for item identification. Its outputs are advisory signals attached to extraction results for logging, auditing, and forensic analysis.

#### 11.5.2 Library

Uses the [`imagehash`](https://github.com/JohannesBuchner/imagehash) library (PyPI: `imagehash`, 3.9k stars, actively maintained, BSD-3-Clause license)【turn1fetch0】.

```python
import imagehash
from PIL import Image
```

#### 11.5.3 ⚠️ Chroma Collision Warning (Normative)

> **CRITICAL: Luminance-based hashes (pHash, dHash, aHash, wHash) CANNOT distinguish chroma items from their base weapons.** The imagehash library's own documentation states that "the image hash algorithms (average, perceptual, difference, wavelet) analyse the image structure on luminance (without color information)"【turn3fetch0】. MM2's item economy includes 26 chroma weapons that are color variants of base godlies【turn0search7】 — same silhouette, different color. A pHash of "Chroma Fang" will be nearly identical to a pHash of "Fang" because both compute on grayscale structure. **For chroma-containing items, luminance hashes are useless for differentiation.** The `colorhash` function (which analyzes HSV color distribution) MAY provide partial differentiation, but it operates "without position information"【turn3fetch0】 — it cannot distinguish items with similar color distributions but different shapes. Therefore: **no single hash function is sufficient for chroma-safe item verification.**

#### 11.5.4 Available hash algorithms (from imagehash)

| Algorithm | Type | Chroma-safe? | Use |
|---|---|---|---|
| `average_hash` | Luminance | ❌ No | General near-duplicate |
| `phash` | Luminance (DCT) | ❌ No | Structural similarity |
| `dhash` | Luminance (gradient) | ❌ No | Edge/gradient similarity |
| `whash` | Luminance (wavelet) | ❌ No | Multi-scale structure |
| `colorhash` | HSV color distribution | ⚠️ Partial | Color distribution (no position) |
| `crop_resistant_hash` | Segmented multi-hash | ❌ No | Crop tolerance (irrelevant in frozen env) |

#### 11.5.5 Multi-hash composite approach

To mitigate the chroma collision, the HashVerifier uses a **composite** of multiple hash functions and requires *all* to agree for a positive verification:

```python
import imagehash
from PIL import Image

class HashVerifier:
    """Supplementary image-hash verification using imagehash library.
    NEVER the sole item identifier. Composite approach required for chroma safety."""

    def __init__(self, icon_library: 'ItemIconLibrary',
                 hash_funcs: list[str] = None):
        # Default: multiple hash functions for composite verification
        self.hash_funcs = hash_funcs or ['phash', 'dhash', 'colorhash']
        self.library = icon_library
        self._hashers = {
            'phash': imagehash.phash,
            'dhash': imagehash.dhash,
            'ahash': imagehash.average_hash,
            'whash': imagehash.whash,
            'colorhash': imagehash.colorhash,
        }

    def _compute_hashes(self, image: Image.Image) -> dict[str, imagehash.ImageHash]:
        """Compute all configured hashes for an image."""
        return {name: self._hashers[name](image)
                for name in self.hash_funcs}

    def _hamming_distance(self, h1: imagehash.ImageHash,
                          h2: imagehash.ImageHash) -> int:
        """Hamming distance between two hashes of the same algorithm."""
        return h1 - h2

    def verify_item(self, icon_image: Image.Image,
                    claimed_name: str) -> dict:
        """
        Supplementary verification: does this icon match the reference
        icon for the claimed item name?

        Returns advisory result — NEVER a sole basis for identification.
        """
        ref_hashes = self.library.get_hashes(claimed_name)
        if ref_hashes is None:
            return {"verified": False, "reason": "no_reference",
                    "method": "hash"}

        obs_hashes = self._compute_hashes(icon_image)

        results = {}
        all_pass = True
        for func_name in self.hash_funcs:
            if func_name not in ref_hashes:
                continue
            dist = self._hamming_distance(
                obs_hashes[func_name], ref_hashes[func_name]
            )
            threshold = self._thresholds.get(func_name, 10)
            passed = dist <= threshold
            results[func_name] = {
                "distance": dist,
                "threshold": threshold,
                "passed": passed,
            }
            if not passed:
                all_pass = False

        return {
            "verified": all_pass,
            "method": "hash_composite",
            "per_hash": results,
            "warning": "chroma_collision_risk" if "colorhash" not in self.hash_funcs else None,
        }
```

#### 11.5.6 Thresholds (initial, tuned in Phase 0)

| Hash function | Default threshold | Notes |
|---|---|---|
| `phash` (hash_size=8, 64-bit) | ≤ 10 | Grayscale structure; chroma-blind |
| `dhash` (hash_size=8, 64-bit) | ≤ 10 | Gradient; chroma-blind |
| `colorhash` (binbits=3) | ≤ 6 | HSV distribution; position-blind; partial chroma sensitivity |

Thresholds MUST be empirically calibrated in Phase 0 by computing pairwise Hamming distances across the ItemIconLibrary and finding the minimum inter-class distance vs. maximum intra-class distance. If any chroma/base pair falls within threshold, the corresponding hash function is **excluded from the composite** for chroma-containing items.

#### 11.5.7 Integration point

The HashVerifier is called by the ItemExtractor **after** the primary identifier (OCR or template match) has produced a candidate name:

```
Primary identifier produces: "Nik's Scythe"
         ↓
HashVerifier.verify_item(icon_crop, "Nik's Scythe")
         ↓
Result attached to TradeItems.verification_results
         ↓
Logged in trade_outcome event (advisory only)
```

If the primary identifier is OCR and the hash disagrees, the extraction result records a `verification_mismatch` — this is a **signal for forensic review**, not a decision-changing event. If the primary identifier is template matching and the hash disagrees, the template match remains authoritative (it is the stronger signal in the frozen environment).

#### 11.5.8 What HashVerifier MUST NOT do

- MUST NOT be the sole identifier for any item under any circumstance
- MUST NOT change any accept/decline/confirm decision
- MUST NOT be used for chroma differentiation without the `colorhash` component active
- MUST NOT be trusted when the icon crop includes background contamination (selection highlight, slot border, rarity glow) — the extractor MUST provide a tightly cropped icon region

#### 11.5.9 Additional operational uses (non-item-identification)

The imagehash library also serves three operational purposes independent of item verification:

| Use case | Hash function | Where in spec |
|---|---|---|
| Unknown-state clustering (triage) | `dhash` | §16 — cluster unknown_frames/ for operator review |
| Forensic frame deduplication | `dhash` | §22 — reduce disk usage of frames/ archive |
| Static-scene change gating | `dhash` (frame-level) | Optional: skip detection when frame hash unchanged |

These uses are enabled independently of item verification and do not require the ItemIconLibrary.

### 11.6 ItemIconLibrary (optional)

A reference set of item icon images and their pre-computed hashes.

```
templates/icons/
├── manifest.json
├── chroma_fang.png
├── fang.png
├── nik_scythe.png
├── ...
```

**manifest.json:**
```json
{
  "version": 1,
  "environment": {
    "resolution": "1920x1080",
    "roblox_version": "<recorded>",
    "captured_at": "<timestamp>"
  },
  "items": {
    "chroma_fang": {
      "display_name": "Chroma Fang",
      "is_chroma": true,
      "base_weapon": "fang",
      "hashes": {
        "phash": "ffd7918181c9ffff",
        "dhash": "...",
        "colorhash": "..."
      }
    }
  }
}
```

The library is built during Phase 0 by capturing each item's icon from the trade window. The `is_chroma` and `base_weapon` fields allow the HashVerifier to apply chroma-aware logic (e.g., excluding luminance hashes from the composite for chroma items).

---

## 12. Action System

```python
@dataclass
class ActionRecord:
    name: str
    target: Point
    issued_at: float
    timeout_ms: int
    state: str    # "issued" | "verified" | "unknown" | "failed"
    retries: int
```

**Rules:**
- **A1.** A successful tap call proves nothing about game state.
- **A2 — Non-blind-retry:** an action MAY be re-issued only when its **pre-action evidence** — the UI element it targets — is re-verified present in a fresh frame.
- **A3.** Maximum one tap per tick.
- **A4.** An action left `unknown` after its timeout enters reconciliation.

---

## 13. Acceptance Policy

| Mode | Behavior |
|---|---|
| `accept_all` | Every inbound request accepted. |
| `target_list` | Only configured `@username`s accepted. |

```python
def should_accept(partner: str | None) -> bool: ...
```

**P1** — matching uses `@username` only, case-insensitive.
**P2 — pre-confirm re-read:** before tapping Confirm, re-read the partner username and re-evaluate policy under the session's pinned `policy_version`.

---

## 14. Trade Outcomes & Completion Evidence

```python
class TradeOutcome(Enum):
    PENDING
    COMPLETED_VERIFIED
    CLEARED_UNVERIFIED
    TIMED_OUT
    DECLINED_BY_US
    CANCELLED_PARTNER
    FAILED_UNKNOWN
```

**Ledger rule (fail-closed):** `items_gained` and `items_lost` are derived ONLY from `COMPLETED_VERIFIED`. All other outcomes emit observations with the outcome label and no ledger derivation.

---

## 15. TradeSession

```python
@dataclass
class TradeSession:
    session_id: str
    partner_username: str | None
    initiated_by: str                # "agent" | "inbound"
    policy_decision: str             # "pending" | "accept" | "decline"
    policy_version: int
    started_at: float
    current_scene: Scene
    accept_attempted: bool
    confirm_attempted: bool
    outcome: TradeOutcome
    partner_items: list[str]
    our_items: list[str]
    extraction_complete: bool
    verification_results: list[dict] | None   # supplementary hash results
    actions: list[ActionRecord]
    failure_reason: str | None
```

---

## 16. Unknown-State Handling (context-sensitive)

| Scene | Threshold | Behavior at threshold |
|---|---|---|
| BOOTING | *(time-budgeted, 180 s)* | Splash frames expected; only timeout fails |
| IDLE_LOBBY | 10 frames | Reconciliation |
| PLAYER_MENU | 5 frames | Safe dismissal → re-detect |
| TRADE_WINDOW | 5 frames | Stop input; re-detect all evidence |
| AWAITING_CONFIRM | 3 frames | Stop input; re-detect; never infer from absence |
| TRADE_COMPLETE | 3 frames | Verify lobby; close session |

Known-transient templates reset the counter. Exceeding threshold → `CRASHED`, frames saved, `state_unknown` event.

**Unknown-state clustering (optional, uses imagehash `dhash`):** accumulated unknown frames are dHash-clustered for triage so the operator reviews "N distinct unknown screens" rather than hundreds of individual PNGs.

---

## 17. Adaptive Polling

- `base_ms` = 1000, `fast_ms` = 500.
- Fast mode while: trade request active; trade window open; confirm pending; action awaiting verification; unknown-state investigation active.
- MUST benchmark sustainability (Phase 1 deliverable).

---

## 18. Main Loop

```python
while not kill.is_set():
    t0 = clock.now()
    frame = driver.screenshot()

    result = detect(frame)
    if result.unrecognized or result.ambiguous:
        handle_uncertain(result)
    else:
        reconcile(result)

    if agent.input_allowed():
        SCENE_HANDLERS[sm.scene](agent, frame, result)

    process_commands_at_tick_boundary()
    if tick_count % HEARTBEAT_TICKS == 0:
        bus.emit(heartbeat(agent))
    persist_checkpoint_if_dirty()
    interval = current_poll_interval()
    clock.sleep(max(0, interval - (clock.now() - t0)))
    tick_count += 1
    if max_ticks is not None and tick_count >= max_ticks:
        break
```

---

## 19. Persistence

**Atomicity:** `state.json.tmp` → flush → fsync → atomic rename.

**Restart reconciliation:** load state → connect emulator → capture frame → detect actual scene → reconcile → resume only if safe. Persisted state is a hint, never authority.

---

## 20. Configuration

```jsonc
{
  "agent_id": "agent-1",
  "emulator": { "transport": "adb", "adb_port": 16384,
                "mumu_index": 0, "mumumanager_path": "..." },
  "polling": { "base_ms": 1000, "fast_ms": 500 },
  "vision": { "template_threshold": 0.85, "max_detect_ms": 50,
              "ambiguity_epsilon": 0.05 },
  "username": { "provider": "ocr" },
  "policy": { "mode": "target_list", "usernames": ["@target1"] },
  "item_extraction": {
    "enabled": false,
    "ocr_confidence_min": 0.6,
    "stabilize_frames": 3,
    "hash_verification": {
      "enabled": false,
      "functions": ["phash", "dhash", "colorhash"],
      "thresholds": { "phash": 10, "dhash": 10, "colorhash": 6 },
      "require_all_pass": true
    }
  },
  "actions": { "timeout_ms": 5000, "max_retries": 2 },
  "recovery": { "max_attempts": 5, "backoff_base_s": 2 },
  "boot": { "timeout_s": 180 },
  "backend": { "url": "https://..." },
  "discord_webhook_env": "DISCORD_WEBHOOK",
  "kill_hotkey": "f12",
  "neutral_tap_point": [960, 1040]
}
```

Hot-reloadable: `policy`, `polling.*`, `item_extraction.enabled`, `item_extraction.hash_verification.enabled`. Restart required: transport, emulator identity, resolution, template set, backend URL, driver implementation.

---

## 21. Boot Check (enumerated)

1. `screen_size() == (1920, 1080)`
2. Screenshot channel order verified
3. `current_package() == "com.roblox.client"`
4. `sidebar_header` template matches
5. `app_info("com.roblox.client")` version recorded
6. MuMuManager settings read-back: resolution keys correct

---

## 22. Guardrails

| Guard | Trigger | Behavior |
|---|---|---|
| Local kill | F12 or `kill_flag.set()` | Kill flag; exit at tick boundary |
| Remote kill | `kill` command | Same |
| Graceful stop | `stop` command | Finish active trade if safe; else exit |
| Watchdog | No tick for 60 s | Kill flag; `watchdog_fired` |
| Unknown state | Context threshold | Input disabled; recovery |
| Illegal transition | Repeated | Counts toward unknown threshold |
| Ambiguous confirm | Insufficient evidence | No Confirm — fail closed |
| Driver failure | Connection/timeout | `DISCONNECTED` → retry/backoff |
| Boot failure | Any §21 check fails | `CRASHED`, zero input |
| Disk cap | Frame storage > 5 GB | Delete oldest (dHash dedup optional) |
| Supervisor | Agent process exit | NSSM/pm2 restart → reconciliation |

---

## 23. Environment Freeze & Provisioning (MuMuManager)

### 23.1 Frozen settings

| Setting | Value |
|---|---|
| Resolution | 1920×1080 locked |
| Frame rate | 30 |
| CPU / RAM | 4 cores / 4 GB |
| Background keep-alive | ON |
| Notifications/promos | OFF |
| FPS overlay | OFF |
| System sound | OFF |
| Anti-aliasing | Default |
| Fixed window size | ON |
| Windows sleep | Disabled |

### 23.2 Provisioner commands

```
MuMuManager.exe setting -v 0 -k resolution_mode -val custom
MuMuManager.exe setting -v 0 -k resolution_width.custom -val 1920
MuMuManager.exe setting -v 0 -k resolution_height.custom -val 1080
MuMuManager.exe setting -v 0 -k performance_cpu.custom -val 4
MuMuManager.exe setting -v 0 -k performance_mem.custom -val 4
MuMuManager.exe setting -v 0 -k max_frame_rate -val 30
MuMuManager.exe setting -v 0 -k show_frame_rate -val false
MuMuManager.exe setting -v 0 -k system_volume_close -val true
MuMuManager.exe setting -v 0 -k window_size_fixed -val true
MuMuManager.exe setting -v 0 -p provision.json
```

---

## 24. Assets

**Scene templates:** `trade_request`, `btn_accept`, `btn_decline`, `trade_window_frame`, `btn_confirm`, `sidebar_header`, `sidebar_toggle`, `player_dropdown`, `trade_completion`, `loading_screen`, `reconnecting`, `login_screen`.

**Item icon library (optional):** see §11.6. Captured after environment freeze; includes `is_chroma` and `base_weapon` metadata.

**OCR corpora:** 20 sidebar + 20 trade-window screenshots minimum.

---

## 25. Events

Every event carries: `event_id` (uuid4), `agent_id`, `sequence` (monotonic), `timestamp`, `scene`, `type`.

```jsonc
{ "type": "trade_outcome", "session_id": "...", "partner": "@username",
  "outcome": "COMPLETED_VERIFIED",
  "partner_items": ["Nik's Scythe"], "our_items": ["Chroma Fang"],
  "items_gained": ["Nik's Scythe"], "items_lost": ["Chroma Fang"],
  "verification_results": [
    { "item": "Nik's Scythe", "verified": true, "method": "hash_composite",
      "per_hash": { "phash": {"distance": 3, "threshold": 10, "passed": true},
                     "dhash": {"distance": 2, "threshold": 10, "passed": true},
                     "colorhash": {"distance": 4, "threshold": 6, "passed": true} } }
  ] }
```

---

## 26. Backend (NestJS)

Socket.io gateway, per-agent token auth, command dispatch, Postgres event store, Discord push. Liveness: heartbeat absence > 90 s = presumed dead. Agent fully functional with Backend disconnected.

---

## 27. Failure Matrix

| Failure | Detection | Recovery |
|---|---|---|
| ADB drop | Driver exception | `DISCONNECTED` → retry → `BOOTING` |
| Emulator crash | Transport failure / heartbeat gap | MuMuManager restart; reconcile |
| Roblox update | Template failure; version diff | `CRASHED`; re-harvest; re-capture fixtures |
| Settings drift | Boot check + read-back | `CRASHED`; re-provision |
| Sidebar collapse | Toggle evidence | Tap toggle; re-verify |
| Request expired | No window; popup gone | `TIMED_OUT`; no re-tap (A2) |
| Partner cancels | Window gone, no completion | `CLEARED_UNVERIFIED` |
| Hash verification mismatch | Verification result | Log advisory; extraction decision unchanged |
| Agent crash | Heartbeat gap > 90 s | Supervisor restart; reconcile |
| Backend unreachable | Socket backoff | Autonomous; buffered events |

---

## 28. Test Architecture

### 28.1 Test levels

| Level | Environment | Frequency |
|---|---|---|
| **L0** | None (pure Python) | Every commit |
| **L1** | Recorded frames (fixtures) | Every commit |
| **L2** | FakeDriver/ScriptedDriver + replay | Every commit |
| **L3** | Real MuMu + Roblox + kotonebot | Pre-release |

### 28.2 Directory layout

```
tests/
├── unit/          # L0
├── vision/        # L1 — includes test_hash_verifier.py
├── replay/        # L2
├── integration/   # L2
├── live/          # L3
├── harness/       # FakeDriver, ScriptedDriver, MockSocketIOServer
├── fixtures/      # screenshots, ocr, sessions, configs
└── golden/        # expected outputs, versioned
```

### 28.3 Testability requirements

- **TR1** — Injectable `Clock`
- **TR2** — Headless constructibility (no keyboard hook required)
- **TR3** — Swappable seams (Driver, Bus injectable)
- **TR4** — Bounded execution (`max_ticks`)
- **TR5** — Determinism (seeded randomness, pinned vision versions)

### 28.4 Harnesses

**FakeDriver** — open-loop replay with `ReplayExhausted` sentinel (never raises DriverConnectionError on exhaustion).

**ScriptedDriver** — closed-loop replay: frame advancement gated on tap occurrence; enables "UI did not respond" scenarios.

**StateMachineHarness** — feeds synthetic DetectionResults directly to the state machine.

**MockSocketIOServer** — records received events; can drop connection, delay flush, replay duplicate commands.

### 28.5 Fixtures and goldens

Fixture manifest records environment + detection config hashes. Goldens regenerate only deliberately. Hash verification fixtures include chroma/base pairs for threshold calibration.

### 28.6 Replay session catalog (normative minimum)

| # | Session | Asserts |
|---|---|---|
| 1 | `happy_path` | Accept → confirm → `COMPLETED_VERIFIED` |
| 2 | `decline_target_list` | Non-target → decline → lobby |
| 3 | `partner_cancel_mid_trade` | `CLEARED_UNVERIFIED`; no ledger derivation |
| 4 | `request_expiry` | No re-tap (A2); `TIMED_OUT` |
| 5 | `unknown_burst` | Zero taps; loading resets counter |
| 6 | `backend_disconnect_mid_trade` | Completes offline; events flush in order |
| 7 | `agent_restart_mid_trade` | Screen wins over persisted state |
| 8 | `single_frame_confirm` | No transition (Class U) |
| 9 | `post_tap_single_frame` | Transition fires (Class V) |
| 10 | `ambiguity_overlap` | Zero taps |
| 11 | `boot_splash` | No crash within budget |
| 12 | `config_hot_reload_mid_trade` | Active session keeps pinned policy |
| 13 | `sidebar_scroll` | Bounded swipes; `target_not_found` |

### 28.7 Safety invariant tests

**INV1–INV12** as per v1.5, plus:

- **INV13:** HashVerifier disagreement produces an advisory signal ONLY; it MUST NOT block or alter any trade decision.
- **INV14:** The composite hash check MUST include `colorhash` when verifying any item marked `is_chroma: true` in the icon library; luminance-only verification of chroma items is a spec violation.

### 28.8 Hash verification specific tests

```python
# test_hash_verifier.py (L1)

def test_chroma_vs_base_weapon_collision():
    """pHash of Chroma Fang should NOT match Fang's reference hash.
    If it does, the chroma warning is empirically confirmed."""
    chroma_fang_hash = imagehash.phash(load_fixture_icon("chroma_fang.png"))
    fang_hash = imagehash.phash(load_fixture_icon("fang.png"))
    distance = chroma_fang_hash - fang_hash
    # Document the actual distance; if < threshold, pHash alone is useless
    # for chroma differentiation (expected: it will be)
    assert distance < 15  # near-collision expected — this IS the warning

def test_colorhash_differentiates_chroma():
    """colorhash SHOULD provide some chroma/base separation."""
    chroma_colorhash = imagehash.colorhash(load_fixture_icon("chroma_fang.png"))
    fang_colorhash = imagehash.colorhash(load_fixture_icon("fang.png"))
    distance = chroma_colorhash - fang_colorhash
    assert distance > 4  # colorhash captures hue distribution difference

def test_composite_verification_passes_matching_item():
    """Composite (phash+dhash+colorhash) all pass for a correct match."""
    verifier = HashVerifier(icon_library, hash_funcs=['phash', 'dhash', 'colorhash'])
    result = verifier.verify_item(load_fixture_icon("nik_scythe.png"), "Nik's Scythe")
    assert result["verified"] is True

def test_composite_verification_flags_chroma_mismatch():
    """When icon is Chroma Fang but claimed as Fang, luminance hashes
    pass (collision) but colorhash may flag. Composite result records
    the discrepancy as advisory."""
    verifier = HashVerifier(icon_library, hash_funcs=['phash', 'dhash', 'colorhash'])
    result = verifier.verify_item(load_fixture_icon("chroma_fang.png"), "Fang")
    # phash/dhash will pass (collision!) but colorhash should fail
    assert result["per_hash"]["phash"]["passed"] is True   # collision confirmed
    assert result["per_hash"]["colorhash"]["passed"] is False  # colorhash catches it
    # Composite: NOT verified (colorhash failed)
    assert result["verified"] is False

def test_verification_mismatch_does_not_block_trade():
    """INV13: hash disagreement is advisory only."""
    # ... replay test where verification fails but trade proceeds normally
```

### 28.9 CI policy

Default run: `pytest -m "not live"` → L0+L1+L2 on every push. Live suite pre-release. Coverage: 100% safety-critical modules.

### 28.10 Incident regression loop

Every production bug → preserved frames + state + events → new replay fixture → test that reproduces → fix → permanent catalog member.

### 28.11 Live test requirements

Boot check, screenshot shape, input roundtrip (toggle-anchored), ADB recovery.

---

## 29. Phases & Gates

### Phase 0 — Environment & feasibility
Tasks: install MuMu; Provisioner; verify settings; kotonebot spike; adb vs nemu_ipc benchmark; accessibility spike; username OCR; item-name visibility; **hash threshold calibration** (compute pairwise Hamming distances across icon library including chroma pairs; set thresholds per §11.5.6); capture templates + fixtures; implement harness tier + L0 suite.
**Gate:** every assumption answered; provision reproducible; boot check passes; **hash thresholds calibrated with chroma collision distance documented**; L0 green.

### Phase 1 — Detection only
**Gates:** ≥ 95% detection; 0 FP over 10 min; ≥ 90% username recall; ≤ 50 ms detection; **L1 hash verifier tests green including chroma collision documentation**.

### Phase 2 — Dry run
**Gates:** every transition explainable; completion evidence characterized; replay catalog ≥ 8 sessions.

### Phase 3 — Autonomous operation
**Gates:** ≥ 8 h clean; zero unexplained taps; full replay catalog green; chaos tests pass.

---

## 30. Multi-Instance Scaling

One agent per emulator; ADB ports sequential; provisioning scales via clone+bundle+install. Bottleneck: OCR CPU. Fleet density empirical.

---

## 31. Security & Safety

Credentials out of source control; agent + command auth; fail closed on ambiguity; never Confirm without evidence; never resume from persisted state alone; never re-issue action without re-verified pre-action evidence; **hash verification is advisory only and never gates a trade decision**.

---

## 32. Account Risk

Throwaway accounts only. Optional hardening: tap jitter, poll jitter, downtime windows.

---

## 33. Open Questions

| # | Question | Phase |
|---|---|---|
| Q1 | Does Roblox expose in-game text via accessibility? | Phase 0 |
| Q2 | Exact stable kotonebot API? | Phase 0 |
| Q3 | `nemu_ipc` vs ADB latency? | Phase 0 |
| Q4 | Sidebar auto-collapse? | Phase 0/2 |
| Q5 | Exact MuMuManager keys? | Phase 0 |
| Q6 | Are item names readable without per-slot taps? | Phase 0 |
| Q7 | What visual evidence proves trade completion? | Phase 0/2 |
| Q8 | Sustainable fast-poll interval? | Phase 1 |
| Q9 | Anchor/corroborator weights per scene? | Phase 1 |
| Q10 | Safest recovery per unknown UI state? | Phase 2 |
| Q11 | Cancellation/cooldown marker? | Phase 2 |
| Q12 | CI runtime for full-fidelity replays? | Phase 1 |
| Q13 | **What is the empirical Hamming distance between chroma/base pairs for each hash function? (Calibrates thresholds per §11.5.6)** | Phase 0 |

---

## 34. Dependencies

```
kotonebot[android]==<pinned>       # brings adbutils, uiautomator2, opencv, rapidocr
python-socketio==<pinned>
pydantic==<pinned>
keyboard==<pinned>
requests==<pinned>
imagehash==<pinned>                # brings Pillow, numpy, scipy (pHash DCT), PyWavelets (wHash)
pytest==<pinned>
```

---

## 35. Final Architecture

```
MuMu → Driver → Observation (detect / username / items / hash-verify)
     → Evidence → State Machine (legality + Class U/V)
     → Policy → Action → Verify → TradeSession (outcome)
     → Persist (atomic) → Events → Backend

Hash verification: supplementary signal only —
  Primary identifier → HashVerifier.verify() → advisory result
  NEVER the sole basis; NEVER a decision gate; chroma-aware composite required.
```

**The central invariant remains:** the Agent never treats an input call as proof that the game changed state, never infers a scene from absence, and never records a completed trade without positive completion evidence.

**The hash verification invariant (new):** image hashing is a supplementary verification signal, never a primary identifier, and luminance-only hashes MUST NOT be trusted for chroma differentiation.

Implementation begins with Phase 0 — provisioning, the spikes, the harness tier, the L0 suite, and hash threshold calibration — not with the Backend.

---

## 36. Implementation Progress & Gap Matrix (living)

**Last audited:** 2026-08-21 (v1.9)  
**Overall goal:** parenthetical scenes/flows + minimal legal-transition FSM are evidenced; **Class U/V confirmation**, Nest↔Python bus, ItemExtractor, UsernameProvider, replay catalog, and D1 1920×1080 enforcement are **explicitly deferred** (not delivered this slice — see §36.4).

This section overrides outdated normative details above where they conflict with shipped MuMu reality (see §36.2). Spec sections §1–§35 remain the target architecture.

### 36.1 Gap matrix

| Plan item | Status | Evidence |
|---|---|---|
| VIP join + `linkCode` (bare `&`, `-p com.roblox.client`) | **done** | `scripts/phase0/inject_cookie.py` (`launch_vip`), `select_account_launch_mm2.py`; Nest `apps/bot/.../adb.service.ts` `launchRoblox` |
| Cookie inject opbloxbm from DB | **done** | `scripts/phase0/inject_from_db.js` (default `--name opbloxbm`); Nest `AdbService.injectCookie`; `screen_trader/README.md` |
| Tablet → lobby → lobby mode | **done** | `screen_trader/lobby_flow.py` (`run_join_entry`, `ensure_lobby_mode`); live `scripts/phase0/live_join_entry.py`, `adb_lobby_after_vip.py`; `tests/unit/test_lobby_flow.py` |
| Fixed XY `hit_targets` + click-results visual tests | **done** | `screen_trader/hit_targets.py`; `tests/unit/test_hit_targets_visual.py`; `tests/fixtures/phase0/click-results/`; design/plan under `docs/superpowers/` |
| Accept cooldown 5s | **done** | `screen_trader/cooldown.py`; `vision.detect_accept_ready`; wired in `trade_flow.handle_trade_window`; `tests/unit/test_templates_cooldown.py` + `test_trade_flow.py` |
| Trade request / window / confirm templates + hit points | **done** (assets) | `screen_trader/templates/` + manifest scene tags; hit ids `accept_request`…`confirm_trade` |
| Trade request → window → cooldown → accept/confirm flow | **done** | `screen_trader/trade_flow.py` (`detect_*`, `handle_trade_request`, `handle_trade_window`, `run_trade_step`); `tests/unit/test_trade_flow.py` |
| Reconnect scene handler | **done** | `trade_flow.ensure_reconnect` + `tap_reconnect`; unit + prior visual click-results |
| Kotone gate / `is_android_started` + ADB port→instance map | **done** | `screen_trader/mumu_map.py`; `driver_kotone.resolve_kotone_instance_id`, `instance_android_ready` + `adb_sys_boot_completed` fallback; tests `test_mumu_map.py`, `test_driver_kotone_resolve.py` |
| Minimal Scene FSM (`classify_scene` + `tick` + `main` poll) | **done** | `screen_trader/state.py` (`Scene`, `classify_scene`, `tick`, `SCENE_HANDLERS`); `screen_trader/main.py` (`run_loop` + `StateMachine`); `tests/unit/test_state.py` |
| Legal-transition StateMachine (allowed next + reject illegal) | **done** (minimal) | `screen_trader/state.py` (`ALLOWED_NEXT`, `is_legal_transition`, `StateMachine.consider`); `tick(..., sm=)` rejects illegal (soft-capture, no handler); `main.run_loop` wires SM; `tests/unit/test_state.py` |
| Class U/V confirmation (2-obs / post-action) | **deferred** | Not implemented — single-frame classify + legal guard only; see §36.4 |
| Scene tags on templates | **done** (metadata only) | `screen_trader/templates/manifest.json` `scene` fields — classifier uses `detect_*` helpers, not manifest `scene` strings |
| Driver + harness (Fake/Scripted) + Clock | **done** | `screen_trader/driver.py`, `driver_kotone.py`, `clock.py`; `tests/harness/` |
| Provisioner (non-resolution freeze) | **done** | `screen_trader/provision.py`; Phase 0: custom 1920×1080 **NO-GO** on this MuMu v5 |
| Boot check §21 / D1 enforcement | **deferred** | Live frames at tablet.1 **1600×900**; strict D1 1920×1080 **not** enforced (`enforce_d1_shape=False`); see §36.4 |
| Vision template match | **partial** | `screen_trader/vision.py` match helpers; no ranked `detect()` pipeline §11.1 |
| HashVerifier | **partial** | `screen_trader/verify.py` + synthetic cal; live ItemIconLibrary / chroma cal **missing** |
| Unknown-scene capture (save + continue) | **done** (test mode) | `screen_trader/unknown_scene.py`; wired in `state.tick` + `scripts/phase0/live_fsm_poll.py`; soft event — **no poll abort**; illegal jumps also soft-capture |
| UsernameProvider / ItemExtractor / policy OCR / persist | **deferred** | Not in `screen_trader/` layout; out of current delivery — see §36.4 |
| Backend socket.io agent channel | **deferred** | Nest bot exists for fleet ADB / Bot identity; **no Python agent bus** yet — see §36.4 |
| Fleet identity from Bot row | **done** | `scripts/phase0/bot_identity.py` + `resolve_bot_from_db.js`; `screen_trader/main.py` and live Phase 0 scripts take `--name` / `--bot-id` (no hardcoded `16416` in agent entry / FSM live path) |
| Replay catalog §28.6 / full L2 | **deferred** | Harness present; catalog sessions not authored — see §36.4 |

### 36.2 Crucial divergences from original plan (keep these)

| Original plan | Current reality |
|---|---|
| D1 screenshot `(1080, 1920, 3)` | MuMu `tablet.1` landscape **`(900, 1600, 3)`** / logical **1600×900**; `enforce_d1_shape=False` until a safe landscape preset exists (**deferred** — §36.4) |
| §23 custom 1920×1080 via MuMuManager | **NO-GO** here (portrait strip); resolution left to MuMu UI `tablet.1` |
| Template-match centers for taps | **Fixed XY** via `hit_targets.point(action_id)`; detection stays template-based |
| Lobby settings include close-server click case | **No `close_server` case** — lobby toggle is gray→blue only; close X is a separate step in `ensure_lobby_mode` |
| VIP deep link with escaped `\&` | **Bare `&` inside quoted `-d`**; literal `\&` breaks `linkCode` parsing |
| Kotone Manager `is_android_started` / `running()` sole gate | **ADB fallback:** `getprop sys.boot_completed == 1` when Manager desyncs |
| Full Scene FSM + Class U/V | **Minimal FSM + legal-transition guard landed**; **Class U/V confirmation deferred** (§36.4). Manifest `scene` tags remain metadata |
| Spec module layout (`detect.py`, `state.py`, …) | Flat `screen_trader/` package: `state`, `main`, `lobby_flow`, `trade_flow`, `hit_targets`, `cooldown`, `mumu_map`, `templates_registry`, `unknown_scene`; Phase 0 spikes in `scripts/phase0/README.md` |
| Confirm via full-frame `trade_window_confirm` alone | Confirm **collides** with `filled_ready` (~0.99); `detect_trade_window` gates confirm on `trade_window_are_you_sure` crop |
| `run_trade_step` / `tick` re-screenshots after classify | **Reuses classify frame** for trade handlers (+ miss tolerance) — live double-grab caused `not_in_window` after request accept |
| Unknown / unmapped frame | **Save screenshot + sidecar, log, continue** — do **not** crash or abort the poll loop. Default dir: `tests/fixtures/phase0/unknown-scenes/` (`agent.unknown_scene.capture_unknown`; also from `state.tick`) |
| Hardcoded local ADB serial in Phase 0 live scripts | **Fleet identity from Bot row:** `name`/`id` → `{ip, adbPort}` → serial `f"{ip}:{adbPort}"`; optional MuMu index via `mumu_map` / Kotone; `cookie` + `linkCode` + `placeId` from same row. Nest does not create MuMu on reconnect — it dials stored `ip`+`adbPort` (provision is a separate SSH host job). Phase 0: `scripts/phase0/resolve_bot_from_db.js` + `bot_identity.py`; `screen_trader/main.py` + live scripts take `--name` / `--bot-id` |
| Nest backend owns agent command bus | Nest bot = fleet ADB + Bot rows only; **Python agent socket.io bus deferred** (§36.4) |

### 36.3 Next implementation slice (do not mark goal complete)

**Scenes/flows checklist (parenthetical objective) — done:** trade request, trade window, accept cooldown, reconnect, VIP join, Kotone readiness/ADB map, unknown soft-capture, Bot-row identity, minimal FSM + legal transitions.

**Primary next coding task (when un-deferred):** Class U/V confirmation on top of `StateMachine` / `tick`; then Nest↔Python socket.io agent bus (if still desired).

### 36.4 Deferred / out of current delivery (explicit)

These requirements remain in §1–§35 as target architecture but are **not** part of the current scenes/flows delivery. Do not treat them as done.

| Deferred item | Rationale |
|---|---|
| **Class U/V confirmation** | Legal-transition guard is enough to stop illegal handler jumps; 2-observation Class U and post-action Class V need ActionRecord wiring and more live timing evidence before locking semantics. |
| **Nest↔Python socket.io bus** | Nest already owns fleet ADB + Bot rows; agent safety does not depend on Backend (§1.1). Bus is fleet observability/commands — separate delivery after local FSM is stable. |
| **ItemExtractor** | Observational only (§1.2); Phase 0 did not prove reliable item-name OCR/icon match as a gate. Must not block accept/decline. |
| **UsernameProvider** | Same: policy/identity OCR not required for fixed-XY accept/decline flows already shipped. |
| **Replay catalog §28.6 / full L2** | Fake/Scripted harness exists; authoring multi-frame replay sessions is follow-on QA work, not a scene-handler gap. |
| **D1 1920×1080 enforcement** | MuMu v5 custom 1920×1080 is **NO-GO** (portrait strip). Active freeze is tablet.1 **1600×900**; enforcing the original D1 shape would false-fail boot on every host. |

**Out of scope still (same list):** Backend bus, ItemExtractor, UsernameProvider, replay catalog, boot-check D1 1920×1080, Class U/V.
