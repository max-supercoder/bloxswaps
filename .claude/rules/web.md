# Web Rules (apps/web)

## Next.js App Router

- Routes in `src/app/[locale]/`. Locale-based routing via next-intl.
- Use `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx` at the route level.
- Default to Server Components. Add `"use client"` only when the component needs hooks, events, or browser APIs.
- Use `next/navigation` (useRouter, usePathname, useSearchParams). Never `next/router`.

## Components

- Feature-based folders in `src/components/` — `trade/`, `layout/`, `ui/`, `faq/`, etc.
- Split large components into sub-components in the same file when they're only used together.
- Use HeroUI v3 components (`Card`, `Button`, `NumberField`, `Separator`, etc.) before building custom ones. Use the HeroUI MCP server (`get_component_docs`) to check available props.
- HeroUI v3 uses compound component patterns — no hooks like `useSwitch` or `useInput`.
- Collection components (`Select`, `Dropdown`, `Accordion`, `Tabs`) require `id` and `textValue` props on items.
- Only extract a reusable component if it's used in 2+ places. Otherwise, inline it.

```tsx
// ✅ Sub-components in the same file when tightly coupled
function GridItemQuantity({ quantity }: { quantity: number }) {
  return <span className="text-sm text-white/60">{quantity}</span>;
}

export const GridItemCard = memo(function GridItemCard({ item }: Props) {
  return (
    <Card>
      <GridItemQuantity quantity={item.quantity} />
    </Card>
  );
});
```

## Server-First React

- Server Components are the default. Only push `"use client"` to the smallest leaf component that needs it.
- Never mark a container/layout component as `"use client"` — pass interactive children as props instead.
- Server Components fetch data directly. Client Components receive data via props.
- Client Components cannot import Server Components. Pass them as `children` instead.

```tsx
// ✅ Server Component wraps a tiny client leaf
async function TradePage({ tradeId }: Props) {
  const trade = await getTrade(tradeId);
  return (
    <div>
      <TradeDetails trade={trade} />       {/* Server — static display */}
      <TradeActions tradeId={trade.id} />  {/* Client — has onClick */}
    </div>
  );
}

// ❌ Don't mark the whole page as "use client" just because one button needs onClick
```

## State Management

- **Client state:** Zustand stores in `src/stores/`. One file per domain (`auth.ts`, `cart.ts`, `preferences.ts`).
- **Server state:** TanStack Query hooks in `src/hooks/`. Query key factories for consistency.
- Never mix — don't cache server data in Zustand, don't manage UI state with React Query.

```tsx
// hooks/user/useAffiliateQueries.ts — query key factory pattern
const affiliateKeys = {
  all: ["affiliate"] as const,
  stats: () => [...affiliateKeys.all, "stats"] as const,
};

export const useAffiliateStats = () =>
  useQuery({
    queryKey: affiliateKeys.stats(),
    queryFn: affiliate.getStats,
  });

export const useClaimAffiliate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: affiliate.claim,
    onSuccess: (data) => {
      queryClient.setQueryData(affiliateKeys.stats(), data);
    },
  });
};
```

## Zustand Stores

- Separate state interface and actions interface.
- Use `persist` middleware with `partialize` — only persist what's needed.
- Use `get()` inside actions to read current state. Use `set({ field: value })` for partial updates.
- Guard SSR: `typeof window !== "undefined"` before accessing `sessionStorage`.

```tsx
export const useAuthStore = create<AuthState & AuthActions>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      logout: async () => {
        set({ isLoading: true });
        try {
          await auth.logout();
          get().clearUser();
        } finally {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: "auth",
      partialize: ({ user, isAuthenticated }) => ({ user, isAuthenticated }),
    },
  ),
);
```

## API Layer

- Axios instance in `src/lib/api/instance.ts` with interceptors for error handling.
- One file per API domain in `src/lib/api/` — `auth.ts`, `trades.ts`, `affiliate.ts`, etc.
- Export object with methods, not standalone functions. Aggregated in `src/lib/api/index.ts`.
- Unwrap nested `response.data.data` in the API layer — callers get clean data.

```tsx
// lib/api/affiliate.ts
export const affiliate = {
  getStats: async () => {
    try {
      const response = await api.get<{ data: AffiliateStatsResponseDto }>(
        "/affiliate/stats",
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch affiliate stats");
    }
  },
};
```

## Hooks

- Utility hooks in `src/hooks/util/` — `useIsRTL.ts`, `useDeviceType.ts`.
- Feature hooks organized by domain — `src/hooks/user/`, `src/hooks/trade/`, `src/hooks/admin/`.
- Keep hooks focused — one concern per hook.
- Clean up event listeners and subscriptions in `useEffect` return.

## TypeScript Patterns

- Use discriminated unions for multi-state UI — makes invalid states impossible.
- Derive types from DTOs and Prisma models. Don't redeclare.
- Use `as const` for literal tuples (query keys, route arrays, config objects).
- Use `import type` for type-only imports.

```tsx
// ✅ Discriminated union for trade wizard state
type TradeFormState =
  | { stage: "form"; formData: FormData }
  | { stage: "review"; formData: FormData; estimatedFee: Decimal }
  | { stage: "confirming"; txHash: string }
  | { stage: "complete"; result: TradeResult };

// ✅ as const for query keys
const tradeKeys = {
  all: ["trades"] as const,
  list: (filters: TradeFilters) => [...tradeKeys.all, "list", filters] as const,
  detail: (id: string) => [...tradeKeys.all, "detail", id] as const,
};
```

## i18n

- Uses `next-intl`. Routing config in `src/i18n/routing.ts`, navigation wrappers in `src/i18n/navigation.ts`.
- All routes under `src/app/[locale]/`. Set `dir="rtl"` for Arabic locale.
- Use `useTranslations("PAGES.FAQ")` in client components. Use `getMessages()` in server components.
- Rich translations with component interpolation: `t.rich("key", { b: (text) => <strong>{text}</strong> })`.
- After adding/editing translations, run `pnpm sync:messages`.

## CMS (in-app)

- Content lives in Postgres and is authored in the admin at `src/app/[locale]/(protected)/admin/`.
- Public content is read server-side through `src/lib/api/public-content.ts` — never from
  `src/lib/api/index.ts`, which is bundled for the client.
- Reads are cached by tag (`CONTENT_TAGS`); the API's `ContentRevalidateService` POSTs to
  `/api/revalidate/content` on publish to bust them.
- Post and page bodies are Tiptap JSON, rendered by `blog/_components/TiptapRenderer.tsx`.
  Editor-supplied URLs go through `safeLinkUrl` / `safeImageUrl` from `@bloxswaps/common`.
- Shared admin field chrome (input/label/popover classes, `CharacterCount`, `DateTimeField`)
  lives in `admin/_components/content/fields.tsx` — import it rather than restating the classes.

## Environment Variables

- Validated via `@t3-oss/env-nextjs` + Zod in `env.mts`.
- Server vars (secrets): no prefix. Client vars: `NEXT_PUBLIC_` prefix.
- Never hardcode secrets — always use `env.VARIABLE_NAME`.

## Styling

- Tailwind 4.2 with `@tailwindcss/postcss`. Config via CSS in `globals.css`, not `tailwind.config.js`.
- HeroUI v3 styles via `@import "@heroui/styles"` in globals.css. No `heroui()` plugin.
- Theming via CSS variables (OKLCH color space). Custom colors defined in globals.css under `:root` / `.dark`.
- RTL support via `rtl:` prefix classes.
- Dark mode via `dark:` prefix (class strategy, always dark). Set `class="dark"` on `<html>`.
- Opacity shorthand: `text-white/60`, `bg-black/90`.
- For long class strings, extract a React component — not `@apply`.
- Use `cn()` from `@heroui/react` for conditional or composed class names — never template literals with ternaries.

```tsx
// ✅ cn() for conditional classes
import { cn } from "@heroui/react";

<Row
  className={cn(
    "transition-colors hover:bg-white/[0.03]",
    expandable && "cursor-pointer",
    isRelative && "bg-white/[0.015]",
  )}
/>

<span
  className={cn(
    "w-0.5 h-5 rounded-full",
    isMain && "bg-blue-500",
    isRelative && "bg-white/20",
  )}
/>

// Prefer flat `cond && "class"` over nested ternaries. If the default case
// has no class at all, omit it — absence of a bg class means transparent.

// ❌ Don't inline conditionals in template literals
<Row className={`transition-colors ${expandable ? "cursor-pointer" : ""} ${isRelative ? "bg-white/[0.015]" : ""}`} />
```
- `motion` (formerly framer-motion) for entrance animations, layout transitions, drag interactions, and spring physics. Import from `"motion/react"`. CSS keyframes and Tailwind utilities for simple animations (e.g. pulse, spin).

## Types

- App-wide types in `src/@types/` — `auth.ts`, `api.responses.ts`, `i18n.d.ts`.
- Module augmentation for next-intl and Next.js types in `src/@types/` and `src/types/`.
- Derive types from API DTOs and Prisma models. Don't redeclare.
- Use `import type` for type-only imports.

## Performance

- `memo()` on expensive list-item components (e.g. `GridItemCard`).
- `useMemo` for expensive computations (e.g. `QueryClient` in providers).
- Dynamic imports for heavy components: `dynamic(() => import("./LoginModal"), { ssr: false })`.
- Avoid useEffect for data fetching — fetch in Server Components or use TanStack Query.
- Don't `memo`/`useMemo`/`useCallback` by default. Profile first, optimize when measured.
- Prefetch data on hover for likely navigations via `queryClient.prefetchQuery()`.

## Admin Panel

- The admin panel (`app/[locale]/(protected)/admin/**`) is English-only. Write plain English string
  literals — no `next-intl`, no message keys, no `TODO i18n` comments. It renders `dir="ltr"` and no
  locale file has an `ADMIN` namespace.
- Exception: a component **reused** from outside the admin tree keeps its own translations. Don't fork
  or strip a shared component just to remove `useTranslations` — reuse beats duplication.

## Cache Invalidation (TanStack Query)

- Use `setQueryData` when the server response contains the new value (e.g. mutation returns updated object).
- Use `invalidateQueries` when you don't know what changed and need a refetch.
- Never use `refetchQueries` unless you need the data immediately and can't wait for next mount.
- Hierarchical keys mean `invalidateQueries({ queryKey: tradeKeys.all })` clears all trade caches.
