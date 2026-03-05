# Bot API — Coding Patterns

## Error handling

- Functions return `void` and **throw** with a specific message on failure. Never return `boolean` or `null` to signal failure.
- Callers handle errors via `.catch()` or `try/catch` — they receive the thrown message directly.
- Use guard clauses (early returns/throws) at the top of functions. Never nest happy-path logic inside `if/else`.

```ts
// ✅
if (!bot) throw new Error(`Bot ${botId} not found in database`);
if (!connected) throw new Error(`Failed to connect to ADB device for bot ${bot.name}`);

// ❌
if (connected) {
  // happy path
} else {
  return false;
}
```

## Guard clauses

- Validate/guard at the top, execute at the bottom.
- Silent skips (backoff not elapsed, already in progress) use `return` with no throw — they are not errors.
- Actual failures always throw.

```ts
// Silent skip — not an error
if (this.reconnecting.has(botId)) return;
if (Date.now() - lastTime < backoffDelay) return;

// Real failure — throw
if (!bot) throw new Error(`Bot ${botId} not found`);
```

## No duplicate condition checks

- Check a condition **once**, then execute all dependent logic inside that single branch.

```ts
// ✅
if (!cookie) {
  this.logger.warn(...);
} else {
  await injectCookie(...);
  await resetVipServer(...);
}

// ❌
if (!cookie) this.logger.warn(...);
// ... later ...
if (!cookie) this.logger.warn(...); // same check again
```

## Extract inline async complexity

- Inline `new Promise` blocks with both `setTimeout` and `setInterval` belong in a private helper method.

```ts
// ✅
await this.waitForConnection(botId);

// ❌
const connectionPromise = new Promise<boolean>((resolve) => { ... });
const timeoutPromise = new Promise<boolean>((resolve) => { ... });
const connected = await Promise.race([connectionPromise, timeoutPromise]);
```

## Inline single-statement if bodies

- If the body of an `if` block is a single statement, keep it on one line.

```ts
// ✅
if (!injected) this.logger.warn(`Cookie injection failed, proceeding anyway`);
if (!bot) throw new Error(`Bot ${botId} not found`);

// ❌
if (!injected) {
  this.logger.warn(`Cookie injection failed, proceeding anyway`);
}
```

## No redundant DB fetches

- If a method already fetches an entity, callers must not fetch it again just to guard on it.
