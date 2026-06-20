# Coding Style

All generated code must match Ben's conventions — derived from the existing codebase.

## General

- Minimal code. No abstractions until repetition forces it.
- No comments on obvious code. One-line comment only when there's a gotcha or non-obvious intent.
- Constants go in a dedicated `constants/` file with a one-line comment if the value isn't self-explanatory.

```ts
// THe number of seconds that a trade has to execute once created - set to 5 minutes
export const TRADE_VALIDITY_TIMEOUT = 5 * 60;
```

## Shared Code (`@bloxswaps/common`)

- Cross-cutting constants and helpers live in `@bloxswaps/common` (consumed by `api`, `bot`, and `web`). Reach for it before redefining a value or util locally.
- Time units (`MIN_MS`, `DAY_MS`), session/cookie names, event name lists, pricing constants (`PRICE_SPREAD`), and name helpers (`slugifyName`, `checkImpersonation`) already live there — import them, don't re-derive `24 * 60 * 60 * 1000` or copy a regex.
- If a constant/util is needed in two+ workspaces, promote it to `@bloxswaps/common` rather than duplicating.

```ts
import { DAY_MS } from "@bloxswaps/common";
```

## NestJS Modules

- One file per concern: `*.module.ts`, `*.controller.ts`, `*.service.ts`.
- Controllers are thin — validate input, call service, return result. No business logic.
- Services own all logic. Constructor injection via `private readonly`.
- Modules explicitly import/export what they need — no barrel-file magic.

```ts
@Controller("admin/items")
@Roles(Role.ADMIN)
export class ItemAdminController {
  constructor(private readonly itemService: ItemService) {}

  @Patch(":itemDetailsId/manual-price")
  updateItemManualPrice(
    @Param("itemDetailsId") itemDetailsId: string,
    @Body(new ValidationPipe()) args: UpdateItemManualPriceRequestDto,
  ) {
    this.itemService.updateItemManualPrice(itemDetailsId, args.manualPrice);
  }
}
```

## DTOs

- One DTO per file. File name matches the class: `create-price-request.dto.ts` → `CreatePriceRequestDto`.
- Derive field types from Prisma models (`Price["buyPrice"]`, `ItemDetails["manualPrice"]`) — don't duplicate types.
- Use `class-validator` decorators for validation. Stack them vertically, one per line.
- Export from `packages/dto/src/dtos/index.ts`.

```ts
export class CreatePriceRequestDto implements Partial<Price> {
  @IsString()
  @IsNotEmpty()
  itemDetailsId: Price["itemDetailsId"];

  @IsNotEmpty()
  @DecimalTransform()
  @MinDecimal(1)
  marketPrice: Price["marketPrice"];
}
```

## Services

- Small, focused methods. One Prisma call per method when possible.
- `async` only when actually awaiting something.
- Destructure input args at the call site, not inside the method body.

```ts
@Injectable()
export class PriceService {
  constructor(private readonly prisma: PrismaService) {}

  clampPrices(prices: Prices): Prices {
    return {
      buyPrice: Decimal.max(prices.buyPrice.toDP(2), MIN_BUY_PRICE),
      sellPrice: Decimal.max(prices.sellPrice.toDP(2), MIN_SELL_PRICE),
      marketPrice: prices.marketPrice.toDP(2),
    };
  }

  async createPrice(data: Prisma.PriceUncheckedCreateInput) {
    return this.prisma.price.create({ data });
  }
}
```

## Guards & Decorators

- Keep decorators tiny — one file, one export, no logic beyond metadata or a single check.
- Guards return `boolean` from `canActivate`. No side effects.

```ts
export const ROLES_KEY = "roles";
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
```

## Database Queries

- Use `groupBy` + `_count` over `findMany` + manual counting.
- Use `updateMany` when the where clause might match zero rows — avoids throwing on missing records.
- Parallelize independent queries with `Promise.all`.
- Keep Prisma `select` blocks tight — only fetch what you need.

```ts
// ✅ groupBy instead of fetching all rows and counting
const loadCounts = await client.botTrade.groupBy({
  by: ["botId"],
  where: { status: BotTradeStatus.IN_PROGRESS },
  _count: { botId: true },
});
const loadMap = new Map(loadCounts.map((r) => [r.botId, r._count.botId]));
```

## Types

- **STRICT (enforced on review, file-wide):** every function parameter, return type, and object-field type that corresponds to a model column MUST be derived from the Prisma model — `ItemDetails["id"]`, `User["robloxUsername"]`, `ItemDetails["manualPrice"]` — never a bare `string`/`number`/`boolean`. This is not advisory: a reviewer must flag *any* bare primitive where a `Model["field"]` derivation exists, in **every** function in the file, not only the ones touched by the current change. The same applies to `@Param`/`@Body` handler args, API-client function params, TanStack Query/mutation variable shapes, and Zustand action args.
  - When the value is a request/response payload field rather than a model column, derive from the DTO instead (`BanUserRequestDto["reason"]`, `SettingRequestResponseDto["price.spread"]`).
  - Keep an explicit primitive ONLY when the wire type genuinely differs from the Prisma scalar — e.g. a `Decimal` column sent/received as a plain `number`. Note the reason inline if non-obvious.

```ts
// ✅ API-layer params derived from the model
const updateItemStockLimit = (
  itemDetailsId: ItemDetails["id"],
  stockLimit: ItemDetails["stockLimit"],
) => api.patch(`/admin/items/${itemDetailsId}/stock-limit`, { stockLimit });

// ❌ bare primitives where a model field exists
const updateItemStockLimit = (itemDetailsId: string, stockLimit: number) => ...
```

- Use `Pick<Model, "field">` or `Model["field"]` to derive from Prisma types — don't redeclare.
- Derive *everywhere* the value is a model field — not just declarations, but function **parameters** and **return types** (including fields of returned object shapes): `botId: Bot["id"]`, `Promise<{ joinCode: NonNullable<Bot["linkCode"]> }>` — not bare `string`.
- Type `Map`/`Set`/`Record` keys and values with the Prisma type when the data is a model field — `Map<Bot["id"], BotWebSocket>`, `Map<Bot["ip"], number>` — not bare `string`/`number`, for clarity.
- Use `NonNullable<Model["field"]>` when a nullable model field (`String?`, `Int?`) is guaranteed non-null at that point (after a guard, validation, or by contract) — keep the Prisma derivation *and* the non-null guarantee instead of falling back to bare `string`/`number`.
- Interfaces for shapes, type aliases for unions/picks.
- `type` keyword with `import type` when the import is types-only.

```ts
export type Prices = Pick<Price, "buyPrice" | "sellPrice" | "marketPrice">;
```

## Naming

- Files/dirs: `kebab-case` — `price.admin.controller.ts`, `trade-cleanup.service.ts`
- Classes: `PascalCase` — `PriceService`, `CreatePriceRequestDto`
- Variables/functions: `camelCase`
- Constants: `UPPER_SNAKE_CASE` — `TRADE_VALIDITY_TIMEOUT`, `MIN_BUY_PRICE`
- NestJS controller routes: lowercase, plural nouns — `admin/prices`, `admin/items`

## Error Handling

- Throw on failure. Never return `null`/`false`/a status object for the caller to re-check. The failing function throws with a specific message; the caller just calls it. A function returning `boolean` paired with a caller doing `if (!ok) throw` is the anti-pattern — move the throw inside. Same for validators: throw and return the data, don't return a `{ success, data }` result the caller unwraps.
- Guard clauses at the top, happy path at the bottom.
- Silent skips (backoff, already in progress) use bare `return` — they aren't errors.

```ts
// ✅ throw inside; caller just calls
await this.adbService.connectToDevice(ip, adbPort);
const { ip, adbPort } = validateBotConnection(bot);

// ❌ return a status the caller re-checks
const connected = await this.adbService.connectToDevice(ip, adbPort);
if (!connected) throw new Error("Failed to connect");
const result = validateBotConnection(bot);
if (!result.success) throw new Error(result.errors);
```

## Formatting

- Biome handles formatting. Don't fight it.
- Trailing commas on multiline args/params.
- `import type` for type-only imports.
