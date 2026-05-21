# BloxSwaps — Design Guidelines

## Register

product

## Design Context

### Users

Roblox **Murder Mystery 2 (MM2)** traders, primarily ages **10–20**. They're swapping in-game items (knives, guns, godlies, pets) through a bot-driven instant-trade flow — no peer-to-peer scams, no waiting in lobbies. They arrive on phone or desktop, often mid-session, wanting to convert items they have into items they want in under two minutes. Trust is the gating concern (it's a young, scam-saturated market) and speed is the conversion lever. Nine locales ship today (en, ar, de, es, fr, pl, pt, ru) with full RTL for Arabic — copy and layout must travel.

The job-to-be-done: *"I want to swap this MM2 item for that one without getting scammed, without negotiating, and without waiting."*

### Brand Personality

**Trustworthy · Fast · Premium**

- **Trustworthy** — calm confidence, not hype. The product has to look like somewhere you'd hand over a valuable item. Lean into clarity, transparency, and visible safety cues over loud claims.
- **Fast** — interfaces feel responsive, decisions feel obvious, paths are short. Reflect the product's actual speed in the visual rhythm.
- **Premium** — slick marketplace polish, not childish gaming flair. The audience is young but the craft signals "real product," which is what builds trust at this age range.

The intended emotional arc is **reassurance → momentum → satisfaction**, not hype → adrenaline → reward.

### Aesthetic Direction

**Reference:** [skinsmonkey.com](https://skinsmonkey.com/) — dark, slick, marketplace-grade gaming UI. Refined cards, generous spacing, restrained accents, fintech-adjacent polish. That's the target feel.

**Anti-references — actively move away from:**
- The current horned-demon mascot and "edgy gamer" iconography (legacy, not a brand pillar to preserve)
- Aggressive all-uppercase headlines used as the default voice
- Dramatic weapon imagery as primary hero content
- Carnival-red layering (overlapping red glows, gradient borders on every CTA, hot accents stacked on hot accents)
- Anything that reads as "hype trading bro" or kid-targeted gaming clipart

**Theme:** dark-first today (the app hardcodes `class="dark"`). Multi-theme is a future direction — likely dark + light variants with alternate color schemes — so build against design tokens, never raw hex. New components must work when `--accent`, `--background`, `--surface*` swap.

**Color usage discipline:**
- Brand red (`--accent`, `#ea384d → #d31027`) is the signature, but use it as *punctuation*, not wallpaper. Reserve for primary CTAs, key inflection points, focused states.
- Greys carry a **visible cool-blue cast** anchored to the legacy palette: oklch hue **263**, chroma **0.013–0.020**. The token ladder maps directly to the hardcoded hex values that the live site (and existing legacy components) already use:
  - `--background` ≈ `#06080d` (`--color-black`)
  - `--overlay` ≈ `#0c0f18` / `#0e111b` (legacy panel fill / `--color-darkBlue`)
  - `--surface` ≈ `#151824` (`--color-inputColor`)
  - `--default` ≈ `#23283a` (`--color-blueGrey`)
  - `--segment` ≈ `#323a51` (`--color-grey`)
- Things that did NOT work and shouldn't be retried: pure-neutral hue 0 (sterile, doesn't match the live aesthetic), purple-blue HeroUI default hue 285 (lavender cast clashes with brand red), low chroma (~0.005, looks washed out). Hue 263 + legacy chroma is the answer.
- Lean on the surface ladder (`--background` → `--overlay` → `--surface` → `--surface-secondary` → `--surface-tertiary` → `--default` → `--segment`) to build hierarchy before reaching for color.
- Status colors (`--success`, `--warning`, `--danger`) are for status — don't decorate with them.

**Typography:** Rubik, already wired (Latin + Arabic subsets). Prefer sentence-case for body and most headings; reserve uppercase for short labels (chips, micro-headers, system tags), not paragraph-length headlines.

**Motion:** purposeful, fast, and reduced-motion safe. Subtle entrance fades, slide-fade-in for cards, spring physics for interactive feedback. Avoid decorative looping animation. The codebase already honors `prefers-reduced-motion` — keep new motion behind tokens or short durations so it degrades cleanly.

### Design Principles

1. **Trust is the visual job.** Every screen should make a 12-year-old's parent comfortable. Choose the calmer, clearer composition over the louder one. Show real numbers, real items, real status — not flashy wrappers around them.
2. **Red is punctuation, not paint.** The brand color earns attention because it's rare on the page. If two reds are competing on a screen, one is wrong.
3. **Token-first, theme-ready.** Always reach for `--accent`, `--background`, `--surface*`, etc. Never hardcode `#ea384d`, `#06080d`, or any hex from the legacy palette. New components must survive a future light-theme swap.
4. **Premium through restraint.** Generous spacing, real type hierarchy, surfaces over borders, one accent per region. Skinsmonkey-grade polish, not gaming-site density.
5. **Fast feels designed.** Short copy, obvious primary action, visible state transitions, minimal modal/redirect detours. The interface should physically feel as fast as the bot is.
6. **Accessible by default — WCAG AA.** Contrast verified on the dark surface ladder, focus states never removed, RTL parity checked, motion respects `prefers-reduced-motion`. Translation strings must accommodate up to ~2.5× English length without breaking layout.
