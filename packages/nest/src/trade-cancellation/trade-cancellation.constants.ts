// Blocks on the parent advisory lock, so Prisma's default 5s window is too tight under DB contention — matches the completion path's budget.
export const CANCEL_ABANDONED_LEG_TX_OPTIONS = {
  maxWait: 10_000,
  timeout: 20_000,
};
