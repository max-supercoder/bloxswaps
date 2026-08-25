# `marketPrice` audit

Every place the codebase reads `Price.marketPrice`, what it breaks, and what to do.

## Why this exists

`buyPrice` / `sellPrice` are the source of truth — they are the only fields the trade
path reads ([`enrich-input.step.ts:100-106`](../apps/api/src/modules/trade/steps/enrich-input.step.ts)),
and `trade_item.price_id` pins them at execution. `marketPrice` is a scraped external
anchor that is **no longer maintained**:

- `manualPrice = true` makes the scraper skip the item entirely
  ([`scraper.service.ts:203`](../apps/api/src/modules/price/scraper.service.ts)), and
  **676 of 951 items** are currently manual.
- Scraping is being wound down anyway.
- Where an admin edits prices, the form prefills `marketPrice` from the current row
  ([`PriceManagement.tsx:201-202`](../apps/web/src/app/[locale]/\(protected\)/admin/_components/content/system/PriceManagement.tsx)),
  so it gets resubmitted unchanged and freezes at whatever it was.

Measured against the local research database (2026-08-15 export):

| | |
|---|---|
| items whose displayed value is >10% from what we trade at | **331 of 951 (35%)** |
| median gap, manual items | 6.3% (mean 14.2%) |
| worst on a top-15 item | Icepiercer: shows **160**, trades at **217.30** (35.8% low) |
| direction of the error | almost always **too low** — 0 items sit >5% above the real mid |

The staleness is not uniform (2.5% on Treat, 35.8% on Icepiercer), so it distorts
*comparisons between items*, not just absolute levels. That is what makes it worse than
a simple scale error.

---

## P0 — user-facing numbers that are wrong

### 1. Value-sheet chart plots only `marketPrice`
`apps/web/src/components/value-sheet/usePriceMetrics.ts:126`

```ts
const market = new Decimal(p.marketPrice ?? 0).toNumber();
```

The whole chart series, the min/max band, and the headline % change (lines 163-164) come
from this. The API already returns `buyPrice` and `sellPrice`
([`stat.service.ts:244-254`](../apps/api/src/modules/stat/stat.service.ts)) — nothing plots them.

**Fix:** plot `(buyPrice + sellPrice) / 2` as the value line, and optionally the buy→sell
band around it. No API change needed; the data is already in the payload.

### 2. Trade checker values items at `marketPrice`
`apps/web/src/app/[locale]/(static)/mm2-trade-checker/client.tsx:24`, plus the display in
`TradeSlot.tsx:61-64`, `ItemSearchModal.tsx:146-149`, `ItemEditModal.tsx:87-90`.

```ts
const price = new Decimal(slot.item.currentPrices?.marketPrice ?? 0);
```

This tool tells users whether a trade is fair. Because the staleness varies per item, a
trade of Icepiercer (36% understated) against Treat (2.5% understated) is scored on a
distorted exchange rate — the tool reports a loss where the trade is even, or vice versa.

**Fix:** value both sides at the quote mid. If the intent is "what BloxSwaps would give
you", value the user's side at `buyPrice` and ours at `sellPrice` — that is literally what
the trade would execute at.

### 3. Value sheet headline price, sorting, and search ranking
- `mm2-values/[slug]/client.tsx:206` — the big number on the item page
- `mm2-values/[slug]/client.tsx:86,357` and `ItemDetailsModal.tsx:79,208` — passed as `currentPrice`
- `mm2-values/client.tsx:77,122,130`, `page.tsx:109`, `[slug]/page.tsx:100-101` — sort keys
- `ItemsTable.tsx:355,360,552,558,85-90,114` — table column and its change indicator
- `ItemSearchBar.tsx:26-27,35,185` — search result ordering
- `_components/ItemCard.tsx:26`, `_components/itemFaqContent.ts:36` — cards and generated FAQ text

**Fix:** one shared helper, e.g. `itemValue(item) = (buyPrice + sellPrice) / 2`, used by
every one of these. Right now each site re-reads the raw field, which is why the
inconsistency spread this far.

### 4. `priceChange24h` is dead for most of the catalog
`apps/api/src/modules/item/item.service.ts:161-165, 206`

```ts
select: { itemDetailsId: true, marketPrice: true },
...
const current = item.prices[0]?.marketPrice ?? null;
```

The 24h delta compares two `marketPrice` values. For manual items the field barely moves,
so this is `null` or `0` almost always — the indicator silently shows "no change" instead
of the real move.

**Fix:** compute from the quote mid. Same query shape, different columns.

### 5. Price-prediction badge tiebreaker
`apps/api/src/modules/stat/stat.service.ts:335-337`

```ts
const firstPrice = Number(priceHistory[0].marketPrice);
const lastPrice = Number(priceHistory.at(-1)?.marketPrice);
```

Only reached when volume is balanced. With a frozen field it can't fire, so those items
fall through to `STABLE` permanently.

**Fix:** use the quote mid; the surrounding RISING/DROPPING logic is unchanged.

---

## P1 — structurally fragile, not currently wrong

### 6. Affiliate profit settlement
`apps/bot/src/modules/trade/trade.service.ts:915-925`

```ts
let profit = marketPrice.minus(buyPrice).times(item.quantity);
if (profit.isNegative()) {
  const averagePrice = buyPrice.plus(sellPrice).div(2);
  profit = averagePrice.minus(buyPrice).times(item.quantity);
}
```

This pays real money, so I measured it rather than assuming. Over 90 days and 651,672
completed USER legs, the fallback fires on **80%** of them, and the net difference versus
using the true spread margin is **-0.1%** (slightly *under*-paid, ~9.3k units).

It is accidentally correct: `marketPrice` is stale *low*, so the subtraction goes negative
and the fallback rescues it. The exposure is if `marketPrice` ever sits stale *high* —
then the first branch returns a large fabricated profit. No item is currently >5% above
the mid, so this is latent, not realised.

**Fix:** delete the first branch and always use `(buy + sell) / 2 - buy`. That is what the
fallback already computes 80% of the time, and it removes the dependency entirely.
Worth a note in the PR that payouts shift by ~+0.1%.

---

## P2 — leave alone

| location | why it's fine |
|---|---|
| `scraper.service.ts:137-144,192,210,217` | The scraper *produces* `marketPrice`. If scraping is retired, this goes with it. |
| `price.service.ts:19`, `price.interface.ts:3,8` | Plumbing for the above. |
| `PriceManagement.tsx` (admin) | Admins should still see and set the raw column. |
| `create-price-request.dto.ts`, `price-response.dto.ts`, `price-history-response.dto.ts` | Keep the column on the wire; consumers stop *deriving* from it. |
| `packages/database/scripts/backfills/*` | Historical one-shots, already run. |
| `web/src/constants/most-traded-items.ts` | Hardcoded SEO fixtures, not live data. Stale, but a content decision. |

---

## Suggested order

1. Add the shared `itemValue()` helper and switch web reads to it (items 1-3). One
   concept, many call sites — doing it as one change prevents the next divergence.
2. API-side derived values (items 4-5) — small and independent.
3. Affiliate calculation (item 6) — separate PR, since it moves money and deserves its
   own review.

## What is deliberately not decided here

Whether the public page should show "community value" or "what we trade at" is a product
and SEO question — the page ranks for *MM2 values*. This audit assumes the answer is "what
we trade at", because that is the only number the platform can stand behind. If the
community value matters for SEO, the fix is to keep a genuinely maintained external anchor
rather than to keep reading an abandoned one.
