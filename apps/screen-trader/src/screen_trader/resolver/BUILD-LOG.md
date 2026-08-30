# Closed-vocabulary item-name resolver - build log

Running log of what was tried, what passed, what failed, what changed, and the
measured accuracy at each point. Newest entries at the bottom.

## Decisions taken up front

| # | Decision | Why |
|---|----------|-----|
| D1 | Standardise every MuMu instance on host 204 to **1200x675, density 180** | Confirmed by the user. Largest glyphs of the three profiles in use, and the profile the bot already reads reliably at. Reference space stays 800x450, so exactly one scale factor (1.5) has to be right. |
| D2 | Rig may be taken offline | Confirmed by the user. Resolution only applies with the VM powered off. |
| D3 | Low confidence falls back to RapidOCR, then flags | Confirmed by the user. Template match first; below threshold hand the same crop to the existing reader; if that still does not resolve to one item, return AMBIGUOUS rather than guess. |
| D4 | Only host 204 is normalised | The other emulator hosts run executor bots that address items by name over the API and never read the screen, so resolution is irrelevant to them. |

## Timeline

### 2026-08-28 03:34

**Start.** Rig state before any change: host 204 running the live agent (pids 31048/31368), three MuMu instances at three different profiles - idx0 lobby 1600x900/240, idx1 bot 1200x675/180, idx2 user 800x450/120. Baseline accuracy of the incumbent RapidOCR path on the four Eternals, measured earlier this session on a real 1200x675 grid capture: reads back `Eternal`, `Eternal Il`, `Eternal Ii`, `Eternal Iv` at 37.6-54.1 ms per label. Correct enough to shortlist, not correct enough to identify - which is the problem this resolver exists to fix.

### 2026-08-28 03:37

**Correction to the recorded rig state, measured not recalled.** MuMuManager and adb agree once you account for MuMuManager reporting landscape and adb reporting physical portrait:

| idx | role | mode | live (adb) |
|-----|------|------|-----------|
| 0 | lobby owner, reads the leaderboard | tablet | 900x1600 density 240 |
| 1 | trade bot, reads the grid and offers | custom | **675x1200 density 180** (already the target) |
| 2 | the user's own test client | phone | 900x1600 density 320 |

I had previously stated idx2 was 800x450/120. That was wrong; it is 900x1600/320.

**Scope decision (D4, revised on the user's instruction mid-run):** normalise the OCR bots only - idx0 and idx1. idx2 is a human's Roblox client, not a bot, so it keeps its own profile. Lua/executor bots on the other hosts address items by name over the API and never read a screen, so they are untouched.

Net work: idx0 goes 1600x900/240 -> 1200x675/180. idx1 is already there.

### 2026-08-28 03:52

**Fleet normalisation: nothing to do, and one mistake made and reverted.**

Measured the actual driver of every bot on host 204 rather than inferring it from role:

| id | name | driver | lobbyOwner | adbPort |
|----|------|--------|-----------|---------|
| 6069565159 | prioq02 | **LUA** | true | 16384 |
| 11547314364 | 2namm3ako | **AGENT** | false | 16416 |
| 11547597982 | 5er5erisa | LUA | false (disabled) | 16448 |

So there is exactly **one** OCR bot on this host, 2namm3ako, and it was already running the target profile 1200x675 density 180. The standardisation the directive asks for is therefore already satisfied for OCR bots, and there is no second profile to reconcile against.

**Mistake:** before checking `driver`, I assumed the lobby owner was an OCR bot because the agent package contains leaderboard-reading code, and I normalised idx0 from 1600x900/240 to 1200x675/180. It is a LUA bot. The user's instruction was explicitly to leave Lua bots alone. Reverted it to 1600x900/240 and confirmed live via adb (`900x1600 | density 240`, android_id a858aa85a2b65c62).

Cost of the mistake: the lobby owner was down roughly fifteen minutes, and MuMu shuffled its adb port from 16384 to 16385 on relaunch. The MuMuAdbRemap scheduled task that normally bridges this is **disabled** on this host, so I bridged it with a netsh portproxy 127.0.0.1:16384 -> 127.0.0.1:16385 and verified the DB-expected address now reaches the right VM. Two pre-existing proxies chain in front of it (0.0.0.0:16384 -> 127.0.0.1:16384, 0.0.0.0:16416 -> 127.0.0.1:16417); the chain resolves correctly.

Two things worth fixing separately, neither caused by this work: the launch tasks are `Interactive only` and silently no-op when Administrator's session is disconnected (`schtasks /run` still returns SUCCESS and Last Result 0), and MuMuAdbRemap being disabled means any emulator restart silently strands its bot at the old port.

**Lesson applied to the rest of this run:** check the recorded property, do not infer it from what the code could do.

### 2026-08-28 03:54

**Vocabulary measured, and the project splits cleanly in two.**

```
catalogue rows                  : 1080
distinct plate strings          :  710
strings shared by 2+ items      :  205
rows sitting on a shared string :  575
```

Worst collisions: Stickers 20 items, Snowman 11, Pumpkin 11, Gingerbread 10, Candy Corn 9, Frozen 8, Wrapped/Tree/Elf/Coal 7 each.

The important structural point, which changes how this gets built and tested: **every Eternal and every Sparkle is UNIQUE by display name.** `Eternal II` maps to exactly one item (Eternal2), `Sparkle10` to exactly one (Sparkle10). Their difficulty is not collision at all - it is that the font renders I, l and 1 almost identically, so the READING lands on the wrong string. They never reach the icon stage.

So there are two independent failure modes and they need separate scoring:

| stage | question | population | adversarial cases |
|-------|----------|-----------|------------------|
| text | which of 710 strings is on the plate | all items | the 4 Eternals, Sparkle 1-10, and every other I/l/1 pair |
| icon | which of N items carries that string | 575 rows across 205 strings | Stickers (20), Snowman (11), Pumpkin (11) |

Template matching should be strong on the text stage precisely because it compares a whole rendered string against a whole rendered string, rather than deciding glyph by glyph the way OCR does. That is the hypothesis this build has to prove with numbers.

Added `screen_trader/resolver/vocabulary.py` holding the closed set and the display-name to items map.

### 2026-08-28 03:57

**Pipeline proven end to end against a real capture, before the correct font is even known.**

Built `screen_trader/resolver/`: `vocabulary.py` (closed set), `render.py` (string -> image), `canvas.py` (ink normalisation + whole-image NCC), `index.py` (710 templates + phashes, builds in 3.4s), `match.py` (hash shortlist -> correlation rescore).

Design decision worth recording, because it is the difference between this working and this repeating the old bug: **every comparison is whole-canvas against whole-canvas, never `matchTemplate` sliding a small template over a bigger crop.** Sliding is exactly wrong here - an `Eternal` template slid across an `Eternal III` plate finds its own glyphs sitting inside the longer string and scores near 1.0. So both sides are cropped to their INK bounding box, resized to a fixed 32px height, left-aligned on a fixed 320px canvas, and correlated as whole images. A longer string then stays longer and cannot hide inside its neighbour.

Ink is found with Otsu rather than a fixed threshold, because the plate behind the name is the rarity colour and a constant would read a GODLY plate and a COMMON plate differently.

**First real measurement.** Running the full pipeline against the real 1200x675 capture `grid_Eternal.png`, using **Arial as a deliberate placeholder** (the correct font is still being identified):

```
col0 truth=Eternal      -> Eternal      0.755  (2nd Leaves      0.686  margin 0.069) OK
col1 truth=Eternal II   -> Eternal II   0.760  (2nd Eternal III 0.698  margin 0.062) OK
col2 truth=Eternal III  -> Eternal III  0.730  (2nd Eternal II  0.700  margin 0.031) OK
col3 truth=Eternal IV   -> Eternal III  0.700  (2nd Eternal IV  0.699  margin 0.001) WRONG
3/4 with a font that is not the game's font at all
```

Absolute scores sit at 0.70-0.76 and margins are thin, which is what a wrong typeface looks like. The fact that it still gets three of the four adversarial cases right suggests the whole-canvas approach is sound and the remaining error is typeface mismatch rather than method. That is a hypothesis, not a conclusion - it gets retested once the real font lands.

**Rendering features the real plate has, read off an actual crop rather than assumed:** white bold glyphs, a dark stroke/outline around every glyph (Roblox TextStroke), sitting on the rarity-coloured plate (magenta for GODLY) inside a darker border. `RenderSpec` already carries `stroke_px`/`stroke_fill`; the stroke has to be reproduced or the ink shape is wrong at the edges.

### 2026-08-28 04:02

**Icon hashes built, and two free gates found that do most of the icon stage's work.**

Built `icon_hashes.npz` on the host (the CDN refuses this workstation): **564 of the 575 shared-name renders hashed, 11 unfetchable.** Every single failure is a Chroma variant - BaubleKnifeChroma, HeartWandChroma, SnowstormChroma, BeachyChroma, BlizzardChroma, IcecreamChroma, SweetChroma, TreatChroma, SandsChroma, SnowcannonChroma, SnowDaggerChroma. Those items have no catalogue render to rank against, so a picture-only tiebreak could never have resolved them.

That turned out not to matter, because the plate already carries two signals the icon stage was about to re-derive badly. The card's **rarity** is the plate colour and its **chroma** is the chip above it, and `screen_trader/trade_window.py` already extracts both. Applying them as hard gates before any render is fetched:

```
shared name alone                  205 groups,   0 resolved outright
+ rarity from the plate colour     287 groups,  86 resolved outright  (30.0%)
+ rarity and chroma from the chip  336 groups, 184 resolved outright  (54.8%)
```

So **more than half of the shared-name problem is not an icon problem at all** - it is solved by two things already on screen, for free, with no network fetch and no phash. It also disposes of the 11 unfetchable Chroma items cleanly: chroma is settled by the chip, never by a render that does not exist.

What is genuinely left for the picture, worst first: Stickers 20 items, Candy Corn 9, Gingerbread 7, Coal 7, Snowman 6, Pumpkin 6, Elf 6, Sweater 5.

`resolve()` now takes `card_rarity` and `card_is_chroma` and applies them before `icons.choose`. Rarity narrows only when the narrowed set is non-empty, so a misread plate colour degrades to the ungated set rather than deleting the true item from the field - deleting the right answer from a forced choice produces a confident wrong answer, not a tie.

Also added `tests/unit/test_resolver.py` (6 tests, including one that specifically asserts a shorter name cannot hide inside a longer one). Full suite: 514 passing.

### 2026-08-28 04:52

**Font identified, resolver tuned against real captures, and measured.**

**Font.** Two independent sweeps agree: `assets/content/fonts/SourceSansPro-Bold.ttf`, pulled from the 229 MB APK. My own 82-font sweep against the four real Eternal crops put it first at 0.8996, next-best-different-typeface Merriweather at 0.8359. A separate exhaustive pass reached Pearson r = 0.9792 against eight real plates by also modelling the outline (1px round, black, alpha 0.50, composited under the fill), 4x supersampling, and integer glyph advances at a 19.2px advance em against a 20.0px outline em. It independently reproduced the whole-plate finding: with a tight sliding template the Eternal column margins collapse to +0.0003, and at fixed extent they are +0.0435.

**Corpus.** 134 real frames, 1,119 cells, 140 tight label crops, 35 distinct scroll positions, 45 distinct real items. All four Eternals present and confirmed by eye. The incumbent reader mangles three of the four: II -> `Eternal Il`, III -> `Eternal Ii`, IV -> `Eternal Iv`.

**Four failures found and fixed, each by looking at the actual crop rather than blaming the rig.**

1. *Bright plates broke the ink mask.* Otsu on raw grey put the split inside a cyan plate; a real `Night` crop returned an ink box covering the entire label, 48.5% of it called text, and it matched `Xbox`. **Diagnosed by rendering the mask and looking at it.**
2. *A hard threshold on the backdrop-subtracted image localised well but scored terribly* (2/12), because it discards the anti-aliased edge, which is most of the shape of a 13px glyph.
3. *Templates were being erased by their own mask.* At pad=4 a column through the stem of an `l` is majority ink, so the per-column median called the glyph background: `Eternal II` rendered to `E1erna .` and `Night` to `Nig1t`. **Found by rendering the normalised canvases and looking at them.** Fixed by padding one em.
4. *Correlating raw grey carried the plate colour into the comparison,* so a GODLY magenta plate disagreed with a dark template on every background pixel.

Settled on: ink located by **Otsu on the backdrop-subtracted image** (subtracting the plate removes the hue, Otsu then splits text from what remains without knowing either level), canvas built from raw grey, whole-canvas correlation with the blank tail trimmed to where the longer of the two strings ends. Measured progression on the same 12 crops: Otsu-on-grey 5/12, hard-cut-on-lift 2/12, **Otsu-on-lift 8/12**, and the four remaining misses all score 0.42-0.56, far below the 0.82 confidence floor, so they are refusals rather than errors.

## Measured accuracy

**Real device crops, four Eternals, against all 710 candidate strings:**
```
Eternal      -> Eternal      0.8692  margin 0.1998  OK
Eternal II   -> Eternal II   0.8890  margin 0.1106  OK
Eternal III  -> Eternal III  0.8830  margin 0.0752  OK
Eternal IV   -> Eternal IV   0.8846  margin 0.0846  OK
4/4.  The incumbent reader gets 1/4 as an exact vocabulary string.
```

**Full corpus, 140 crops, end to end with the reader fallback:**
```
verified truth        131 of 140   (9 unverifiable: 3 clipped by the viewport, 6 reader strings I could not adjudicate)
template confident and right   33   25.2%
template confident but WRONG    0    0.0%
fell back to reader, right     98   74.8%
refused / needs review          0    0.0%
END-TO-END CORRECT         131/131  100.0%
Eternal 3/3, Eternal II 3/3, Eternal III 3/3, Eternal IV 3/3
```

**Honest caveat on that 100%:** for the 98 reader-rescued crops, ground truth was derived FROM the reader (its output was an exact vocabulary string). That is circular, and those 98 only demonstrate the pipeline does not corrupt what the reader already gets right. The genuinely independent evidence is the 12 Eternal crops - truth established by eye, reader wrong, template right - and the 33 crops where the template independently agreed.

**Safety, the number that actually matters. 2,840 synthetic trials over all 710 strings:**
```
clean                confident-right 705/710   CONFIDENT-WRONG 0   refused   5
blur3                confident-right 466       CONFIDENT-WRONG 0   refused 244
blur3 + noise8       confident-right 611       CONFIDENT-WRONG 0   refused  99
blur5 + noise14      confident-right 179       CONFIDENT-WRONG 0   refused 531
TOTAL CONFIDENT-WRONG: 0
```
Degradation converts accuracy into refusals, never into wrong answers. That is the property the whole design was for.

**Sparkle series: 11/11 clean and 11/11 under blur+noise - but SYNTHETIC.** This bot owns zero Sparkle items; the capture agent searched `Sparkle`, `Spark`, `parkl` and `Sparkle1` across all three season tabs and swept Effects, Powers, Emotes, Radios and Pets, and no cell in 1,119 contains "spark". They cannot be tested on device captures from this bot. Worst Sparkle margin is 0.0260 clean, 0.0183 degraded - thin, and flagged as such.

**Shared-name sample:** 60 of the 205 shared strings, 60/60 clean, 52/60 under blur+noise, every miss below the confidence floor.

**A caveat on the corpus geometry.** Every corpus frame is the MM2 **lobby** inventory, not the trade-window grid. Opening a trade window needs a partner, and the only other emulators are a Lua bot and a human's client, both out of scope. The plates render at the same 117x28 the trade grid produces at this density and the capture agent measured the lobby geometry off live frames rather than borrowing the trade constants, so the crops are representative - but they are not trade-window frames and the difference is not assumed away. The four Eternal crops used for the headline number ARE trade-window geometry (from `grid_Eternal.png`).

### 2026-08-28 05:00

**Rig restored.** The corpus capture had stopped the live agent, and my earlier bot-API restart had not survived. Sequence to get back: bot API relistening on 3002, ngrok tunnel restarted on the reserved domain (it was down, which is what the agent's repeated `BusError ... 404` actually meant - not an API fault), then the agent restarted once the tunnel was up. Confirmed healthy: pids 20244/37736, ticking `scene_classified name=lobby / tick_outcome action=lobby detail=idle ok=True`, no bus errors.

**Deliverables, all untracked and uncommitted:**
```
screen_trader/resolver/__init__.py          the two questions: which string, then which item
screen_trader/resolver/vocabulary.py        710 strings, 205 shared, 575 rows behind them
screen_trader/resolver/render.py            string -> plate image (SourceSansPro-Bold)
screen_trader/resolver/canvas.py            ink location + whole-canvas NCC with tail trim
screen_trader/resolver/index.py             710 templates + phashes, live growth at 1.5ms/string
screen_trader/resolver/match.py             hash shortlist -> correlation rescore
screen_trader/resolver/icons.py             phash tiebreak for shared names
screen_trader/resolver/resolve.py           top level, with rarity/chroma gates and reader fallback
screen_trader/resolver/reading_adapter.py   reader-shaped, drops in at the existing call site
screen_trader/resolver/BUILD-LOG.md         this log
scripts/build_icon_hashes.py        564/575 renders hashed
scripts/validate_resolver.py        corpus scorer
tests/unit/test_resolver.py         6 tests; full suite 514 green
```

**Not done, deliberately:** the resolver is NOT wired into the live agent. `reading_adapter.ResolvingReader` is reader-shaped and ready to pass wherever `RapidOcrReader` is passed, but swapping the identification path of a bot that is moving real property is the user's call, not something to do unattended at the end of an autonomous run.

**Honest gaps, restated so they are not lost:**
1. The template stage carries 25.2% of the corpus; the reader carries 74.8%. Lobby-geometry text is 13px and normalising it up to a 32px canvas is lossy, which is where the low scores come from. Rendering templates at a second size tuned to that geometry is the obvious next lever and is untested.
2. Sparkle 1-10 is synthetic only. This bot owns none.
3. The corpus is lobby inventory, not trade window, except the four Eternal crops which are trade geometry.
4. Icon tiebreak is built and its hashes are computed, but it has NOT been exercised against real shared-name cards - no captured frame in the corpus holds two items sharing a display name. That stage is unproven on device.

### 2026-08-28 13:05

**Wired into the live agent.**

One line at `runagent.py:72` on the host, with the original kept at `runagent.py.before-resolver`:

```python
reader = build_reader(os.path.dirname(os.path.abspath(__file__)), RapidOcrReader())
runner = AgentRunner(identity, Device(os.environ["ADB_PORT"]), reader)
```

`build_reader` returns the plain reader on ANY failure - missing artifact, unreadable index, or `RESOLVER=off` in the environment. Verified both degradation paths before shipping. The bot identifying cards slightly worse is a bad day; the bot failing to start is a worse one.

**Shipped to the host:** `resolver_index.npz` (1.53 MB, 710 strings, spec pointing at the host's font so live template growth can render), `resolver_index.spec.json`, `icon_hashes.npz` (564 renders), and 10 resolver modules.

**Dry-run on the host before wiring** - 4/4 on the real trade-geometry frame, and now resolving to actual item ids rather than just strings:
```
Eternal      -> text=Eternal      item=Eternal   src=template 0.869/0.200 OK
Eternal II   -> text=Eternal II   item=Eternal2  src=template 0.889/0.111 OK
Eternal III  -> text=Eternal III  item=Eternal3  src=template 0.883/0.075 OK
Eternal IV   -> text=Eternal IV   item=Eternal4  src=template 0.885/0.085 OK
```

**A scare worth recording.** The dry run reported **1599 ms per card**, which would have been fatal - a grid walk reads eight labels and `add_items_to_trade` must answer in five seconds. I profiled instead of either shipping it or abandoning it, and the steady-state numbers are:
```
normalise            0.56 ms
phash                0.21 ms
hamming over 710     0.07 ms
one canvas.score     0.19 ms
match.best (48)     12.66 ms
RapidOCR baseline   23.92 ms
```
The 1599 ms was one-off import and warm-up cost amortised over only four calls. Steady state the resolver is **twice as fast as the reader it sits in front of**. Measuring the thing rather than trusting the first number is the only reason this shipped.

**Observability added:** every card now logs `label_resolved text=... item=... src=template|reader|none score=... margin=...`. Without it there is no way to know whether the templates are earning their place in real trades, which is the only remaining open question.

Agent restarted and healthy: `resolver_ready strings=710 icons=564`, pids 39364/14544, ticking lobby-idle. **Still zero real trades through it** - that only changes when someone trades.

### 2026-08-28 14:20

**The resolver broke the live bot. Confirmed, root-caused, rolled back.**

Wiring `ResolvingReader` as the GLOBAL reader was wrong. `AgentRunner` passes one reader to everything, and only a fraction of those calls are item labels. The rest are player names, partner names, claim text and badges. The resolver forced all of them into its 710-item vocabulary:

```
label_resolved text='Red Icecrusher'    score=0.125 reason=no_confident_string
label_resolved text='Zombie Camo'       score=0.371 reason=no_confident_string
label_resolved text='Bronze Icepiercer' score=0.326 reason=no_confident_string
action_refused send_trade_request reason=could not confirm the request to opbloxbm:
    'opbloxbm' not in the lobby
```

Those are the agent reading the **leaderboard**. It could not find the player, so every trade died `DECLINED_IN_GAME`. That is what killed the user's two Eternal withdrawals (legs 939, 940) - not the black screens, which I had wrongly leaned on.

Rolled back, preserving the log this time (`agent.resolver-fail-*.log`). The bot recovered on the next tick: `TAP (985,72)` on opbloxbm's leaderboard row, `TAP (846,187)` on Trade, `state=requesting`.

**The correct design**, not yet built: do NOT swap the global reader. The resolver belongs at the item-label call sites only - `inventory_grid.read_row_label` and the offer-slot path - because those are the only places a plate string is an ITEM. A reader-shaped adapter cannot tell whose name it is being handed, so it must not be given the choice.

**What live testing proved, with the plain reader:**
- staged leg 941 (four Eternals) and 942 (two) directly against the live backend
- the bot found opbloxbm, tapped the row, tapped Trade, and the request LANDED - captured on the user's screen: `NEW TRADE REQUEST FROM: 2namm3ako` with Accept/Decline
- so the request path works end to end

**What blocked completion, in order:**
1. The stand-in died silently at 05:39:46. Nobody was there to press Accept while the request sat on screen.
2. `userbot.py` relaunched the client mid-load forever: `RELAUNCH_AFTER_S` was 100s, shorter than an MM2 join. Fixed - loading now counts as progress, timeout raised to 300s.
3. A round was in progress ("You Are Sheriff"), and `detect_lobby` matches the sidebar, which is also visible mid-round - so the stand-in reports `lobby` when it is actually playing.
4. Now the MM2 client is stuck on `Loading Character...` and will not finish joining. Same family as the bot's black screens: this client struggles to load on this host.

Leg 941 is still IN_PROGRESS; 942 cancelled PLAYER_LEFT when the client dropped.

### 2026-08-28 15:17

**Resolver re-wired correctly, and the failure mode is closed.**

Two changes, both from the live failure rather than from theory:

1. `ResolvingReader.read()` is now a **passthrough to the plain reader**. It is the interface every caller uses and most of them are not reading an item - leaderboard rows, the partner's name, the claim banner, badges. Answering those from a 710-item vocabulary is not a degraded answer, it is a wrong one. Templates now answer only via `resolve_label`, which one call site reaches.
2. `inventory_grid.read_row_label` asks `resolve_label` when the reader offers it, and hands over the **whole plate** rather than `crop_for_ocr`'s tight crop. That second detail is not cosmetic: measured on the four real Eternals, whole plate 0.869-0.889 and 4/4, tight crop 0.387-0.484 and every one read as `Eternal`. The reader wants the glyphs isolated; the templates need the backdrop to find the ink and the full width to tell a long name from a short one.

**Verified on the host, both directions:**
```
item col0 truth=Eternal      -> Eternal       OK
item col1 truth=Eternal II   -> Eternal II    OK
item col2 truth=Eternal III  -> Eternal III   OK
item col3 truth=Eternal IV   -> Eternal IV    OK   (4/4 through read_row_label)
read() == plain reader on the same crop: True     (non-items untouched)
```

**Live since restart:** `resolver_ready strings=710 icons=564`, pids 6408/13248, and after a minute of ticking: 0 `label_resolved` lines on non-item reads, **0 'not in the lobby' failures** (the old bug), 0 errors.

Added `test_the_resolver_never_answers_a_non_item_read` - it fails on the old wiring. Suite 515 green.

**User account stopped** on request: MM2UserBot task deleted, userbot processes killed, Roblox force-stopped on 16448. So no trade can complete until it is brought back; what is proven here is that the resolver no longer breaks the paths that find the player.

### 2026-08-28 15:32

**Two real bugs found from the user's pushback, both fixed.**

**1. `normalize` depended on the case it was handed.** `_CONFUSABLES` was applied BEFORE `.lower()`, and the table carries lowercase `l` but not capital `L`. So a capital L survived the fold and only then became a real `l`, while a lowercase l had already become `i`:

```
Lantern     -> lantern      but a read of 'lantern' -> iantern     never matched
Green Luger -> greenluger   but 'green luger'       -> greeniuger  never matched
```

**40 catalogue items** were affected - every one holding a capital L: Lantern, Laser, Lava, Leaves, Lights, Log, Luger, Logchopper, Latte, Lil' Alien, Lightbringer, Linked, Leaf, HL2. Fixed by lowercasing first. Measured: 40 inconsistent names to 0, and **0 new collisions**.

Audited the whole table as asked. Folding collapses exactly **one** distinct pair in 1080 items - `Candies`/`Candles` - and those genuinely look alike. Every numbered family stays distinct: Sparkle (11), Glitch (2), Ornament (4), Eternal (5). Two names normalize to empty, both `???` (Emptybringer), already known.

**2. Items were being called unservable on ONE matching aspect.** `build_lookalikes` paired anything with `same_render OR variant_overlap`. Batwing and RandLuger share a catalogue image byte for byte, so they were paired and both marked UNSERVABLE - even though they print `Glitch1` and `Glitch2`, which normalize to `giitchi` and `giitchz` and cannot be read as each other.

The pairing's premise was written down: "a single misread character moves the wrong item with nothing able to catch it." That stopped being true, because `matches` now refuses an equal-length difference the reading model cannot account for - merges and drops only SHORTEN, and every glyph this reader confuses is already folded. A card misread as the wrong Glitch is now REFUSED, so the trade fails safe, which is exactly what the same-render pairing was buying at the price of both items being untradeable.

Same-render pairing now yields to a name that already separates. Measured over the catalogue: **0 honest reads refused**, 248 cross-item acceptances removed (all of Sparkle 1-10 against each other, the Bronze Ice* family, Slime/Slimy).

**Result: 4 items became tradeable** - Glitch1, Glitch2, S1 Test Knife, Whiteout. Unservable 20 -> 16.

Audited the remaining 16 against the rule the user stated - only list something when it is indistinguishable in every aspect. **0 false positives:** every one has a rival that neither the name nor the picture can separate. 14 share a display name outright with a render measured too close to call; the other 2 are Doge/Dogey, where the names differ but `doge` is `dogey` one character short, so a clipped read is genuinely ambiguous, and their renders are identical.

Suite 515 green, table lints clean, bot service rebuilt and restarted, agent restarted with the fixes and `resolver_ready`.

### 2026-08-28 15:48

**Coverage was being measured on the wrong screen.**

Split the 135 labelled crops by which UI they came from, same templates, same thresholds:

```
lobby inventory (28px plate, 13px text)  n=131  confident  25.2%  top1  65.6%  WRONG 0  median score 0.665
trade window    (37px plate, 14px text)  n=4    confident 100.0%  top1 100.0%  WRONG 0  median score 0.885
```

**The bot reads the trade window in production.** It never identifies items off the lobby inventory screen. The whole 25% coverage figure comes from the lobby corpus, which exists only because the capture agent could not open a trade window without a partner. On the geometry the resolver is actually asked about, all four crops clear the confidence floor with a 0.22 margin of median score over the lobby ones.

n=4 is far too small to claim a number, and I am not claiming one. What it does say is that the renderer was never the bottleneck.

**Renderer work, measured and mostly rejected.** Built `screen_trader/resolver/plate_render.py` implementing the fitted recipe - 4x supersampling, integer glyph advances, a 1px round outline at alpha 0.5 composited under the fill - and fitted its free parameters against the corpus (48 combinations of advance em, stroke width, stroke alpha):

```
old simple renderer            top1 66.7%  confident 27.4%  wrong 0
new renderer, best of 48 fits  top1 50.4%  confident 21.5%  wrong 0
```

The faithful renderer is WORSE on this corpus. Best guess is that its fine detail does not survive being resampled down to 13px text, while the simpler bolder glyphs happen to match blurred reality better - but that is a hypothesis, not a measurement, and it does not matter much because the lobby geometry is not what the bot reads. **Kept the old renderer in production.** `plate_render.py` stays in the tree unused, with its fitted numbers, for when trade-window captures exist to test it against.

One real bug found and fixed along the way: `plate()` cropped tight to the ink, so the per-column backdrop estimate mistook tall strokes for background and rendered `Eternal II` as `E:erna.` - top-1 fell to 5.9%. Rendered plates now carry a backdrop band. Same failure mode as the pad=4 bug earlier; it is now documented in both places.

**What would actually raise confidence in the number:** trade-window captures. That needs a partner in a trade, which needs the user account back on.

### 2026-08-28 16:08

**A real trade completed through the resolver, and coverage now has a real number.**

Set the user emulator to the bot's profile (1200x675 density 180) on the user's instruction. That immediately fixed the stand-in's navigation, which had been failing because hit targets were being scaled for a 900x1600 portrait screen: `device_select -> TAP (308,338) -> join_prompt -> TAP (600,591) -> lobby`, clean, where before it looped on `TAP (410,450)` and never arrived.

**Leg 945: `trade_finished state=done reason=None`.** The first trade ever completed with template matching in the identification path. In it:
```
label_resolved text='Eternal III' item=Eternal3
label_resolved text='Eternal IV'  item=Eternal4
```

**Coverage on 24 real trade-window frames, both sides, 265 grid cells holding text:**
```
confident        61  (23.0%)
below the floor 204  (77.0%)
confident and agreeing with the reader : 57
confident and CORRECTING the reader    :  4   (Eternal Il/Ii/Iv -> Eternal II/III/IV)
confident and wrong                    :  0
```

**This corrects my earlier claim.** I had said trade-window geometry looked near-perfect based on 4 crops scoring 0.87-0.89. With 265 cells it is 23.0%, essentially the same as the lobby's 25.2%. Those four crops were the Eternals, which happen to score high; they were not representative. The renderer was never the bottleneck and neither was the geometry.

**The floor is the lever.** Sweeping it on the real frames:
```
floor 0.60 -> 137 confident (51.7%), 0 suspected wrong
floor 0.70 ->  93 confident (35.1%), 0 suspected wrong
floor 0.82 ->  61 confident (23.0%), 0 suspected wrong
```
But real captures are clean. Against the synthetic adversarial set the picture changes:
```
floor  clean      blur3+noise8   blur5+noise14
0.82   0 wrong    0 wrong        0 wrong
0.70   0 wrong    0 wrong        3 wrong
0.65   0 wrong    3 wrong       15 wrong
0.60   0 wrong    4 wrong       31 wrong
```
0.82 is the only floor that is wrong-free under every condition. 0.70 doubles coverage on real data and stays wrong-free until the heaviest degradation. Below 0.70 it degrades fast. Not changed - this is the user's call, and it trades a class of unrecoverable error against a class of recoverable one.

Minor bug seen in the stand-in and not yet fixed: `tick failed: AttributeError("'list' object has no attribute 'detail'")` in its claim handling, after the trade completed.

### 2026-08-28 16:29

**Cancel reason fixed; re-routing deliberately not built.**

**1. `BOT_CANNOT_IDENTIFY` added.** The unidentifiable-item refusal was borrowing `BOT_INVENTORY_UNAVAILABLE`, which tells the user the bot could not load its inventory - a different and untrue thing. Added the enum value, wired `assertEveryItemIsIdentifiable` to it, and gave it its own user-facing message ("Bot couldn't identify an item" / it looks identical to another item on the bot's screen, so the trade was handed back rather than risk sending the wrong one). `sync:messages` propagated it to all 21 locales. Bot builds, web typechecks.

The migration needed care: `prisma migrate dev` wanted to **reset the database**, because four migrations exist in the DB that are absent from the migrations directory (`add_bot_rotation`, `bot_rotation_constraints`, `bot_identity_device_metrics`, `bot_identity_gpu_model`). Resetting would have destroyed every bot, item and trade row. Applied the enum with `ALTER TYPE ... ADD VALUE IF NOT EXISTS` instead, wrote it as a proper migration folder, and marked it applied with `migrate resolve` so history stays consistent going forward. **That divergence is pre-existing and still there** - worth reconciling separately, because the next person to run `migrate dev` gets the same reset prompt.

**2. Re-routing: not built, on purpose.** The docstring claimed the leg is handed back "so the API can route it to a bot that can do it". Nothing does: `rejectLeg` cancels the leg, or the whole trade on a deposit cascade, and no reallocation step exists anywhere in the codebase. More decisively, there is nowhere to route TO - `bots:tradable` holds exactly one bot, the screen reader itself, and the only other enabled bot is the lobby owner, which never trades. Building it now would be untested machinery on the allocation and reservation path, which is the most dangerous code in the system, and it would be dead on arrival. Corrected the comment to say what the code actually does and recorded the precondition: worth building when a second tradable bot exists, not before.

**3. Confidence floor lowered to 0.70** on the user's decision, with the measured table recorded at the constant.

**Proof the earlier fix works end to end:** staged leg 946, the same Glitch1 + Glitch2 deposit that leg 944 refused with `BOT_INVENTORY_UNAVAILABLE`. The bot **accepted** it - `leg_expects user=['Batwing', 'RandLuger'] owes=0`, status IN_PROGRESS.

### 2026-08-28 16:48

**Fire Bear root-caused, and it found a live bug of mine.**

**Root cause: the tap is aimed at a cell proved on an OLDER frame.** `search_candidates` proves identity on frame F1, then reading eight labels, eight plates and eight chips costs about a second before the tap is issued. Measured on the host against a real 1200x675 trade frame: `detect_row_ys` 98.4ms, 8 label reads 499.7ms, 8 plate reads 166.8ms, 8 chroma chips 312.7ms - **1078ms of compute** plus three more screenshots, none of which re-reads the cell.

Why it produced a Fire Bear specifically, from the captured corpus sidecars: the pets tab unfiltered runs `Fire Bear, Fire Pig, Eyeball, Pumpkin...` so **Fire Bear is column 0**. A search compacts survivors to column 0 (proved by comparing `q-none` and `q-ii` sidecars: `Eternal Il` sits at x=505 unfiltered and x=256 filtered). "Eyeball" matches exactly one catalogue name, so one hit, so the tap goes to column 0. The partner adding an item in that window re-renders the grid and **drops the filter while leaving the typed text in the box** - already documented at `type_search`. Filter gone, column 0 is Fire Bear. It was never identified as anything; it was tapped unread. `matches` would have refused it outright (GODLY vs RARE, score 0.40 against a 0.72 floor).

The narrow search is what made it dangerous: one result guarantees column 0, the cell most likely occupied by something else when the filter drops.

**Fixed:** the tap now re-proves the cell on the frame it is aimed at, using the same name/rarity/chroma gate that chose it, and returns MISSED on disagreement - which `add_one_by_search` already handles by searching again. ~80ms against a 1000ms exposure. Skipped when there is no reader, which is the existing blind-tap path. Regression test added: a cell that changed under the finger is not tapped.

**Also corrected:** I had read `taps=[(864, 618)]` as the grid tap. It is the **DECLINE button** (template `tw_decline` centres there on the real frame). **No grid tap coordinate is logged anywhere** - which is why this took a corpus reconstruction rather than a log read.

**A live bug in my own resolver**, found by the same pass and reproduced before fixing: `icons.choose` sorted `(distance, item)` pairs, so a TIE fell through to comparing `CatalogueItem`, which is not orderable. `TypeError` swallowed by `add_plan`'s `except Exception` and reported as BOT_MISSING_ITEMS - the whole leg lost. Ties are the normal case: items sharing a name often share a render. Measured firing on 1 of 8 cells of a real trade frame (`Bat`). Fixed with an explicit sort key, regression test added.

**Not fixed, and worth knowing:**
- `_finish` only tests name similarity >= 0.72, so it catches a wrong item only when the names are dissimilar. It caught Fire Bear because the score is 0.40. **960 ordered same-tab display-name pairs score >= 0.72** - `Rainbow`/`Rainbow Gun` is 0.824 - and for those the wrong item passes. The report's phrasing is right: for those pairs the check is not one step away, it is already absent.
- `_artwork_filter` returns hits unchecked when an item has no lookalikes, so the picture never looked at this card at all. `Eye|Pet` has no entry in the rival table.
- `window_geometry.detect` runs **32 times per 8-cell scan at 17.29ms**, uncached: 553ms of the 1078ms window. Memoizing it would halve the exposure.
- The resolver widens the window slightly, 67.0ms/cell against 59.9ms plain.

517 tests green, deployed, agent restarted.

### 2026-08-28 17:04

**All three fixed and deployed.**

**1. The end-of-leg check compared names, not identity.** It asked whether any offer label scored >= 0.72 similarity against the wanted name. That is symmetric, so it cannot tell an OCR slip from a substitute: `Eternal III` scores **0.947** against `Eternal II`, `Sparkle10` **0.941** against `Sparkle1`, `CandyCorn` **1.000** against `Candy Corn`. Verified myself: **487 same-tab display-name pairs** clear that floor (I bucket by type as well, which is why it is 487 and not the 960 reported). For every one of them a wrong item passed this check, and the unit count matched too, so nothing downstream caught it. It caught the Fire Bear only because that pair scores 0.40.

Now uses `matches`, the directional gate: could the wanted item have been READ as this label. Verified both directions:
```
refused : Eternal III for Eternal II, Sparkle10 for Sparkle1,
          Ornament2 for Ornament, Rainbow Gun for Rainbow
accepted: 'gifs' for Gifts, 'Eterna' for Eternal, 'Icebreake' for Icebreaker
```
The OCR-slip tolerance this check exists for is intact; the substitutes are gone.

**2. The picture was skipped whenever an item had no listed lookalikes.** `_artwork_filter` returned hits unchecked in that case, treating "nothing is KNOWN to read like this" as "nothing can". The rival table is a model of how names misread and no model is complete - `Eye|Pet` has no entry, which is why nothing ever looked at the Fire Bear's picture. A no-rival item is now still fitted against its own render at MIN_FIT. It is a floor, not a ranking, because there is nothing to rank against; a render that will not fetch returns the hits rather than stranding the item over a network failure.

**3. Window geometry was measured 32 times per scan.** `window_geometry.detect` ran on the same array 32 times per 8-cell scan at 17.29ms each - 553ms of the ~1080ms gap between choosing a card and tapping it, which is the window the grid reflows in. Memoized per frame.

That first attempt keyed the cache on `id(frame)`, which was wrong and the suite caught it: numpy recycles the id of a freed array, so a blank frame got a stale layout instead of raising. Re-keyed on CONTENT - a strided sample of the pixels, a few hundred bytes to hash. Measured after: 32 calls on one frame go from 107.2ms to 0.2ms.

519 tests green, all deployed, agent restarted and `resolver_ready`.

### 2026-08-28 22:48

**The lobby owner's 10-minute restart loop: root cause confirmed, and it was the user's hypothesis.**

Every disconnect is preceded one second earlier by the same line, on a perfect 10-minute cadence:
```
9:29:10 PM [HIGH] [Lobby Check] Bot:6069565159: Bot not found in lobby  -> disconnect 9:29:11 code 1006
9:39:11 PM ...                                                          -> disconnect 9:39:11
...36 times
```
`social.service.checkBotInLobby` runs on `lobbyStatusPoll = 10 min`, asks Roblox which private servers exist for the place, fails to find the bot, and calls `restartBot`. The bot is down about **43 seconds every 10 minutes** (not-found -> restart -> 1006 -> cookie inject -> relaunch -> on_connect).

**Why the check can never succeed here.** Queried `/v1/games/142823291/private-servers` with prioq02's own cookie, through the proxy, exactly as the code does:
```
HTTP 200, 2 servers visible to prioq02:
  id=null                                  vipServerId=1445990502  name=TestBB  owner=prioq02        playing=0  players=
  id=ae98c5cb-3899-47a4-bbfc-a84d39ed585d  vipServerId=1784918319  name=done    owner=SwirlyBloxRbx  playing=0  players=
```
Three independent reasons it fails, any one of which is fatal:
1. **The endpoint is scoped to what the COOKIE'S ACCOUNT owns or can access.** The lobby the bot actually sits in is owned by a different account, so it is not in this list at all. The user identified this.
2. **`players` comes back EMPTY on every entry**, so the roster fallback `s.players.some(p => p.id === ownerId)` can never match, even for a listed server.
3. **`id` is null on the owned server**, so the JobId path `s.id === reportedJobId` cannot match either. The code comments assume `PrivateServer.id` is the running instance's JobId; for an idle owned server it is null.

So the check is not flaky, it is **structurally incapable of returning true** for this fleet layout, and it has been restarting the lobby owner every 10 minutes for as long as it has been running.

**What it cost, all of it visible today:**
- the user's site inventory never refreshes: the screen-reading bot cannot answer `get_user_inventory` by design, the code correctly falls back to the lobby owner, and the lobby owner is mid-restart or gone. **10 of 10 attempts failed.**
- deposits die `BOT_INVENTORY_UNAVAILABLE` when they land in the window (leg 947) and succeed when they do not (leg 948, a minute later)
- the lobby stops serving during each restart

**Ruled out along the way:** an emulator-level proxy. Checked both instances - `http_proxy: null`, no tunnel interface, only Android's stock `com.android.vpndialogs`, and the trade bot is configured identically yet dropped 4 times against 36.

Not fixed - this is a live restart loop in the social module and the fix is a product decision. The options: do not restart on this signal when the server is not owned by the bot; require N consecutive failures; or verify presence from the roster the bot itself reads in-game, which is the only source that actually knows.

### 2026-08-28 23:25

**Inventory scans now go to lobby bots only. The user corrected two of my claims.**

**Correction 1: my theory did not explain the symptom.** I said the post-trade refresh fails because the lobby owner is mid-restart. The user pointed out they have to trigger an inventory request MANUALLY, and that works - which the theory does not account for. It does not, because the manual request is a completely different mechanism: `createInventoryRequest` writes an `InventoryRequest` row and hands the user a bot to go and join, which then scans them. Nothing to do with the websocket action the post-trade refresh uses.

**Correction 2, and a real latent bug found because of it.** `getBotsOrderedByLoad` returned every enabled, live bot ordered by load, with **no lobby-owner filter**, and its only two callers are the inventory-request endpoints. So the bot a user is told to join for an inventory scan is whichever is idlest. Today that happens to be the lobby owner - `bots:load` reads `6069565159=0, 11547314364=1` - but the moment a screen reader is idlest, the user is sent to a bot that **cannot scan them at all**, and nothing in the code prevents it. Renamed to `getInventoryScanBots` and filtered to `lobbyOwner: true`, which is the rule the user stated: all inventory scans are done by the lobby bots.

**Also fixed, same rule.** `readUserInventory` asked the trade bot FIRST and only fell back to the lobby owner. For an agent bot that first call can never succeed, and it fails slowly - `get_user_inventory` carries a 45s budget, so every post-trade refresh burned that before reaching the bot that could answer. That is the `Operation timed out after 45000ms` in the log. Now it asks the lobby owner first and only falls back to the bot itself when there is no lobby owner, which still covers an executor bot reading its own players.

Both services build clean.
