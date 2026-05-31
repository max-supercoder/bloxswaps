---
name: BloxSwaps
description: Dark, marketplace-grade trading UI for Roblox MM2 traders. Cool-blue greys, Signal Red as punctuation, hairline-precise surfaces.
colors:
  pitch: "oklch(13.40% 0.013 263)"
  pitch-recessed: "oklch(16.80% 0.014 263)"
  slate: "oklch(20.70% 0.014 263)"
  slate-raised: "oklch(23.50% 0.015 263)"
  slate-lifted: "oklch(26.00% 0.017 263)"
  granite: "oklch(27.00% 0.018 263)"
  pewter: "oklch(35.80% 0.020 263)"
  frost: "oklch(70.50% 0.014 263)"
  snow: "oklch(99.11% 0.003 263)"
  signal-red: "oklch(61.94% 0.2122 20.10)"
  signal-red-soft: "oklch(32.00% 0.1000 20.10)"
  confirm-green: "oklch(73.29% 0.1972 150.81)"
  alert-amber: "oklch(82.03% 0.1414 76.34)"
  halt-red: "oklch(59.40% 0.1967 24.63)"
  border-edge: "oklch(21.00% 0.014 263)"
  separator: "oklch(23.50% 0.015 263)"
typography:
  display:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2rem, 5vw, 3.5rem)"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: "Rubik, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.04em"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.signal-red}"
    textColor: "{colors.snow}"
    rounded: "{rounded.lg}"
    padding: "10px 20px"
    typography: "{typography.body}"
  button-primary-hover:
    backgroundColor: "{colors.signal-red}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.snow}"
    rounded: "{rounded.lg}"
    padding: "10px 20px"
    typography: "{typography.body}"
  button-default:
    backgroundColor: "{colors.granite}"
    textColor: "{colors.snow}"
    rounded: "{rounded.lg}"
    padding: "10px 20px"
    typography: "{typography.body}"
  card:
    backgroundColor: "{colors.slate}"
    textColor: "{colors.snow}"
    rounded: "{rounded.lg}"
    padding: "16px"
  input:
    backgroundColor: "{colors.slate}"
    textColor: "{colors.snow}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
    typography: "{typography.body}"
  modal-dialog:
    backgroundColor: "{colors.pitch-recessed}"
    textColor: "{colors.snow}"
    rounded: "{rounded.lg}"
  chip:
    backgroundColor: "{colors.slate-raised}"
    textColor: "{colors.snow}"
    rounded: "{rounded.md}"
    padding: "4px 10px"
    typography: "{typography.label}"
---

# Design System: BloxSwaps

## 1. Overview

**Creative North Star: "The Skinsmonkey Cousin"**

Marketplace-grade gaming UI for a young, scam-saturated audience. The visual job is *trust*, not hype: a 12-year-old's parent should feel comfortable handing over a Lightbringer through this interface. The aesthetic borrows from skins-trading sites like Skinsmonkey and Skinport: dark, dense, signal-rich, with refined cards and generous spacing. Brand red is the lock indicator, not the wallpaper. Greys carry a deliberate cool-blue cast that anchors every neutral to a single hue (oklch 263), so the system never reads as either sterile-grey or generic-SaaS-purple.

This is **product** register: design serves the trade. Every screen prioritizes the next obvious action. The accent earns its rare appearances by being absent everywhere else. Surfaces stack via a five-step ladder (pitch → pitch-recessed → slate → slate-raised → slate-lifted, with granite + pewter for controls), so hierarchy comes from depth, not from borders or color.

The interface explicitly rejects: edgy-gamer iconography (no horned mascots, no dramatic weaponry), all-uppercase headline voice, carnival-red layering (overlapping glows, gradient borders on every CTA, hot accents stacked on hot accents), and anything that reads as "hype trading bro" or kid-targeted gaming clipart.

**Key Characteristics:**
- Dark-first, token-driven (no raw hex outside `globals.css`).
- One signature accent (Signal Red), used as punctuation on ≤10% of any screen.
- Cool-blue grey ladder, hue 263, chroma 0.013–0.020.
- Flat by default. Depth via tonal layering, never drop shadows.
- Restrained motion: 200ms fades, 400ms slide-fade, periodic glare-sweep on premium CTAs only.
- Rubik throughout, sentence-case body, uppercase reserved for labels.
- WCAG AA contrast on every surface; reduced-motion respected.

## 2. Colors: The Vault Palette

Cool-blue dark neutrals carrying a single hue (oklch 263), plus one signature red. Status hues are tuned to land outside the brand red so success/warning/danger never read as a louder version of the accent.

### Primary
- **Signal Red** (`oklch(61.94% 0.2122 20.10)` ≈ `#ea384d`): the brand. Reserved for primary CTAs, focused states, status that demands attention, and inflection points in a flow. Never decorative. Never two of them on the same region.
- **Signal Red Soft** (`oklch(32.00% 0.1000 20.10)`): the desaturated wash. Used for accent-tinted surfaces (subtle red-cast cards, danger-muted backgrounds, accent gradients) where the full red would shout.

### Neutral (the Midnight Slate ladder)
- **Pitch** (`oklch(13.40% 0.013 263)` ≈ `#06080d`): the room itself. Page background. Ground level.
- **Pitch Recessed** (`oklch(16.80% 0.014 263)` ≈ `#0c0f18`): recessed panels, modal dialogs, inset trade panels. One step deeper than the surface, perceptually.
- **Slate** (`oklch(20.70% 0.014 263)` ≈ `#151824`): the default elevated surface. Cards, accordions, form fields. The "main" layer.
- **Slate Raised** (`oklch(23.50% 0.015 263)`): the second elevated step, used when slate already supports content underneath (nested cards, hover-elevated rows). Also doubles as the separator color.
- **Slate Lifted** (`oklch(26.00% 0.017 263)`): third step, used sparingly. Tooltip surfaces, popovers floating over slate, the pickable item resting state.
- **Granite** (`oklch(27.00% 0.018 263)` ≈ `#23283a`): control fill for default-variant buttons (Reset Filters, close buttons, ghost-secondary actions). Reads as "available action, not the primary one."
- **Pewter** (`oklch(35.80% 0.020 263)` ≈ `#323a51`): segment-control background, kbd hint background, the inset shadow line on legacy inputs. The brightest cool grey before the system reaches frost.
- **Frost** (`oklch(70.50% 0.014 263)`): muted body text, placeholders, scrollbar fill. The lowest-emphasis text tier.
- **Snow** (`oklch(99.11% 0.003 263)`): primary foreground. Body text, headlines, button labels. Tinted just enough toward 263 to never read as raw `#fff`.

### Status
- **Confirm Green** (`oklch(73.29% 0.1972 150.81)`): success. Trade completed, item received, action confirmed. Never decorative.
- **Alert Amber** (`oklch(82.03% 0.1414 76.34)`): warning. Reversible-but-attention conditions: pending state, soft cap reached, advisory.
- **Halt Red** (`oklch(59.40% 0.1967 24.63)`): danger. Distinct from Signal Red by hue (24.63 vs 20.10) and lightness — slightly hotter and slightly darker, so danger reads as alarm, not as a louder version of the brand. Used for irreversible warnings, destructive confirms, blocking errors.

### Edges
- **Border Edge** (`oklch(21.00% 0.014 263)`): the default 1px hairline between sections. Sits one step beneath slate so it reads as "edge of surface", not "outline".
- **Separator** (`oklch(23.50% 0.015 263)`): horizontal/vertical dividers inside dense layouts. Slightly brighter than border-edge to register at thin widths.

### Named Rules

**The Punctuation Rule.** Signal Red appears on ≤10% of any rendered region. If two Signal Red elements are competing on a screen, one is wrong. Decorative reds, gradient borders, "hot accent on hot accent" stacking: forbidden. The brand earns attention by being rare.

**The Single-Hue Rule.** Every neutral on the page must trace back to oklch hue 263. Pure-neutral hue 0 (sterile, doesn't match the live aesthetic), HeroUI's default purple-blue hue 285 (lavender clash with Signal Red), and washed-out chroma below 0.010 are all forbidden. Hue 263 with chroma 0.013–0.020 is the only valid neutral lane.

**The Status-Stays-Status Rule.** Confirm Green, Alert Amber, and Halt Red are reserved for status. Don't decorate with them. A green chip that just means "tag" is wrong; a green chip that means "trade completed" is right.

## 3. Typography

**Display Font:** Rubik (Google Fonts, Latin + Arabic subsets, weights 300–700)
**Body Font:** Rubik (same family carries the entire system)
**Label Font:** Rubik

**Character:** One family, modulated by weight and case. Rubik is geometric without being cold; round bowls keep it from reading as terminal/technical, but the verticals are firm enough to feel marketplace-precise. The Arabic subset ships in the same file, so RTL locales render in the same voice without falling back to a system serif.

### Hierarchy
- **Display** (600 weight, `clamp(2rem, 5vw, 3.5rem)`, line-height 1.05, letter-spacing -0.02em): hero pages, marketing headlines, the "land here" first impression on a route. Sentence case.
- **Headline** (600, 1.75rem, line-height 1.15, letter-spacing -0.01em): page titles inside the app, section headers on dense pages, primary modal titles. Sentence case.
- **Title** (600, 1.125rem, line-height 1.4): card titles, dialog section titles, subsection headers. Sentence case.
- **Body** (500, 0.875rem, line-height 1.5): the workhorse. Card content, descriptions, table cells, button labels. Body line length capped at 65–75ch in any prose context. Sentence case.
- **Label** (600, 0.75rem, line-height 1.3, letter-spacing 0.04em): chips, micro-headers, system tags, table column heads, status pills. UPPERCASE allowed *only* at this size and only when the label is ≤2 words.

### Named Rules

**The Sentence Case Rule.** Body and headlines are sentence case. Uppercase is reserved for the Label tier (≤0.75rem). Paragraph-length uppercase headlines are forbidden — they're the legacy aggressive voice the brand explicitly moved away from.

**The Single-Family Rule.** Don't introduce a second font. The system carries Rubik because Rubik carries Arabic correctly without a fallback. A "display serif for hero sections" cannot ship without breaking the RTL parity that the locale system depends on.

**The Translation Headroom Rule.** Layouts must accommodate up to 2.5× English string length without breaking. German and Russian routinely overflow English by ~1.6–2×; Arabic flips the entire row. Never assume button width tracks English content.

## 4. Elevation

**Flat by default. Depth comes from the surface ladder, not from drop shadows.**

The dark-mode rule is explicit in `globals.css`: `--surface-shadow: 0 0 0 0 transparent inset` and `--field-shadow: 0 0 0 0 transparent inset`. Dropping a shadow on a dark surface either disappears (matching the page) or muddies the surface (over-darkening already-dark fill). Instead, hierarchy is communicated by stepping up the surface ladder — pitch → pitch-recessed → slate → slate-raised → slate-lifted → granite → pewter — each step ~3% lightness brighter than the last.

Two exceptions exist:

1. **Overlay inner edge** (`--overlay-shadow: 0 0 1px 0 rgba(255,255,255,0.3) inset`): a single-pixel inner highlight on overlay panels (modal dialogs, recessed panels). It's not elevation, it's *edge definition* — the modal needs to register against the page even when the page is also dark.
2. **Legacy decorative shadows** (`--shadow-custom`, `--shadow-input`): defined for legacy components that have not yet migrated to the surface ladder. New components must not use them.

### Named Rules

**The Flat-By-Default Rule.** Surfaces are flat at rest. New components do not ship with `box-shadow`. If a component looks indistinguishable from its background, fix it by stepping up the surface ladder, not by adding a shadow.

**The Backdrop-Blur Exception.** The header allows `backdrop-blur-md` against `bg-black/45` *only when scrolled past 8px*. At rest the header is transparent. This is the single sanctioned glassmorphism in the system: it solves a real problem (header content over scrolling content) and is gated on a real signal (scroll position). Decorative backdrop-blur on cards, modals, or chips is forbidden.

## 5. Components

### Buttons

The button is the most-touched primitive in the system. HeroUI's default `rounded-3xl` is overridden to `rounded-lg` (8px) in `@layer components`, so every button on the site lands at the same corner radius regardless of variant.

- **Shape:** Square-ish soft corners (8px / `rounded-lg`). Pill (9999px) reserved for chips and status pills only.
- **Primary:** Signal Red fill (`--accent`), Snow text. Optional CTA gradient (`--background-image-btn-grad`: `linear-gradient(to right, var(--accent), oklch(from var(--accent) calc(l - 0.08) c h))`). Padding 10px 20px. Font weight 500, body size. Press response: scale 0.98 on active. Premium CTAs may layer a periodic `<GlareSweep>` child (250%-sized linear gradient sweeping diagonally every 3.5s, 0.55 peak alpha) for marketing/hero context only — never on dense product UI.
- **Default:** Granite fill (`--default`), Snow text. Used for secondary actions: Reset Filters, close, ghost-secondary. Reads as "available, not primary."
- **Ghost:** Transparent at rest, `bg-white/5` on hover. Used for icon-only buttons in the header (menu toggle, theme switcher) and in dense surfaces where a filled button would over-decorate.
- **Hover / Focus:** Hover lifts via brightness + a 200ms color transition. Focus visible ring uses `--focus` (= Signal Red) at 2px. Focus ring is never removed.
- **Disabled:** 50% opacity on the entire button; pointer-events none. No alternative grey fill.

### Cards / Surfaces

Cards are not the lazy answer — they're a deliberate hierarchy step. Use the bare surface ladder before reaching for a card. When a card is right, it's at slate (`--surface`) with a 16px internal padding minimum and `rounded-lg`. Nested cards are forbidden (per shared design laws). A card inside a card is a structure problem, not a styling one.

- **Corner Style:** 8px (`rounded-lg`).
- **Background:** Slate (`--surface`). Slate-Raised (`--surface-secondary`) when the card is hover-elevated or already nested in a slate region.
- **Border:** None at rest. A 1px Border Edge (`--border`) appears only when the card is interactive and needs an affordance.
- **Internal Padding:** 16px (`p-4`) standard. 24px (`p-6`) for hero cards. Never less than 12px.
- **Hover (interactive cards only):** Surface ladder bumps one step (`--surface` → `--surface-secondary`) over 200ms, optionally with a 1px Border Edge fading in. Never a transform. Never a shadow.

### Inputs / Fields

- **Style:** Slate fill (`--field-background` = `--surface`), Snow text, transparent border at rest. Field placeholder uses Frost (`--field-placeholder`).
- **Corner Style:** 6px (`rounded-md`).
- **Padding:** 10px 12px standard, 12px 14px on dense forms.
- **Focus:** 2px Signal Red ring (`--focus`), no border-color shift, no glow. The ring is the entire focus signal.
- **Error:** Halt Red ring at the same 2px width, plus a Halt Red helper line below at label size. The field background does not change.
- **Disabled:** 60% opacity, pointer-events none. No alternate fill.

### Modal / Dialog

The modal treatment is the system's most distinctive override. Default HeroUI v3 dialogs use inset padding with floating dividers; this system pins padding to each section and draws full-width hairlines on the section edges so header / body / footer read as a stacked sequence, not a padded blob.

- **Shape:** 8px radius, Pitch Recessed fill (`--overlay`), 1px inner-edge highlight (`rgba(255,255,255,0.3)`) for definition against the page.
- **Header:** `border-b border-border px-6 py-5`. Title is Title-tier weight 600, text-sm, opacity 90%.
- **Body:** `px-6 py-4`. Body text Snow at full opacity.
- **Footer:** `border-t border-border px-6 py-4`. Primary action right-aligned, secondary/ghost left of it.
- **Close trigger:** Pinned `-top-4 -right-4`, `size-9`, `rounded-lg`, `z-20`. The X icon straddles the dialog's top-right corner so it sits *on* the corner point, not inside the padding. Full-screen variant (`size="full"`) shifts the close to `top-4 right-4` so it stays inside the viewport.
- **Backdrop:** `--backdrop` = `rgba(0,0,0,0.6)`. No additional blur.

### Header

Scroll-aware fixed header with conditional backdrop blur.

- **At rest (top of page):** `bg-transparent`, no blur. The header floats over content.
- **Scrolled (>8px):** `bg-black/45 backdrop-blur-md` (`supports-[backdrop-filter]:bg-black/35`). The blur is the *only* sanctioned glassmorphism in the system, gated on a real signal.
- **Auto-hide:** Slides up (`-translate-y-full`) on downward scroll past 64px; reappears on any upward scroll. 300ms ease-out transition. Suppressed on `/admin` routes.
- **Mobile:** A top-anchored Drawer (full-width, `bg-black`, 1px white/8 top border) opens beneath the header for nav. Not a side drawer — the menu drops *down* so the navigation feels like an extension of the header strip.

### Chips

- **Shape:** 6px radius (`rounded-md`); pill (`rounded-full`) reserved for balance/status pills with a single-character or single-word label.
- **Default:** Slate Raised fill (`--surface-secondary`), Snow text, Label typography (uppercase, 0.04em letter-spacing).
- **Selected / Active:** Signal Red Soft fill (`--accent-soft`), Snow text. Hover bumps to Signal Red at full saturation only on the *primary* CTA chip (Discord chip in the expanded header), never on filter chips.
- **Padding:** 4px 10px standard.

### Signature Component: Glare Sweep

A periodic shine band sliding diagonally across premium CTAs (Trade Now, Earn Coins, marketing hero buttons). Implemented as a child `<GlareSweep>` element (`apps/web/src/components/ui/common/GlareSweep.tsx`) that supplies its own clip via inner span — the parent doesn't need `overflow-hidden`, which would cut off shadows or glows the parent renders outside its border. The 0–60% idle keeps the shine off-screen between sweeps so it reads as a deliberate flash, not constant shimmer. `prefers-reduced-motion` collapses this to ≤0.01ms via the global rule.

Use only on marketing hero CTAs and the highest-stake primary actions (start trade, claim earnings). Never on dense product UI, never on secondary buttons, never on more than one CTA in a viewport.

## 6. Do's and Don'ts

### Do:
- **Do** reach for `--accent`, `--background`, `--surface*`, `--default`, `--segment` tokens. Never hardcode `#ea384d`, `#06080d`, or any hex from the legacy palette. New components must survive a future light-theme swap.
- **Do** stack hierarchy via the surface ladder (pitch → pitch-recessed → slate → slate-raised → slate-lifted → granite → pewter) before reaching for borders or color.
- **Do** keep Signal Red on ≤10% of any region. The brand earns attention by being rare.
- **Do** use sentence case for body and headlines. Reserve uppercase for the Label tier (≤0.75rem, ≤2 words).
- **Do** size hit targets 40px+ on mobile (`h-10` minimum on icon buttons).
- **Do** verify contrast on dark surfaces — any text on `--surface` or `--overlay` must hit WCAG AA at body size. Halt Red on slate, Confirm Green on slate, and Frost on slate-raised must each be checked.
- **Do** allow up to 2.5× English string length in any layout slot. German, Russian, and Arabic routinely overflow.
- **Do** test RTL parity for every component. Arabic flips the entire row; positional `ml-*` / `mr-*` classes are forbidden where `ms-*` / `me-*` would work.
- **Do** keep motion behind tokens. New animations use `200ms cubic-bezier(0.25, 1, 0.5, 1)` (fade) or `400ms cubic-bezier(0.25, 1, 0.5, 1)` (slide-fade) and degrade to ≤0.01ms under `prefers-reduced-motion`.

### Don't:
- **Don't** ship the horned-demon mascot or any "edgy gamer" iconography. That's legacy, not a brand pillar.
- **Don't** use all-uppercase for paragraph-length headlines. Uppercase is for short labels only.
- **Don't** place dramatic weapon imagery as primary hero content.
- **Don't** layer carnival reds: overlapping red glows, gradient borders on every CTA, hot accents stacked on hot accents. One Signal Red per region.
- **Don't** introduce `#fff`, `#000`, pure-neutral hue 0, or HeroUI default purple-blue hue 285. Hue 263 chroma 0.013–0.020 is the only valid neutral lane.
- **Don't** reach for `border-left` or `border-right` greater than 1px as a colored accent stripe on cards, callouts, or list items. Never intentional in this system.
- **Don't** use `background-clip: text` with a gradient (gradient text is banned across the system).
- **Don't** decorate with status colors. Confirm Green is for confirmation. Alert Amber is for advisory. Halt Red is for irreversible. Decorative greens, ambers, or red-not-Signal-Red are forbidden.
- **Don't** use drop shadows on dark surfaces. Depth comes from the surface ladder. The single inner-edge highlight on overlays is not a shadow, and is the only sanctioned exception.
- **Don't** use backdrop-blur as a default — only on the scroll-state header.
- **Don't** nest cards. A card inside a card is a structure problem.
- **Don't** ship the periodic `<GlareSweep>` on dense product UI. Marketing CTAs and highest-stake primaries only, never more than one per viewport.
- **Don't** use em dashes in copy. Commas, colons, semicolons, periods, or parentheses.
