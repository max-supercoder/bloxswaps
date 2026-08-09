// Exactly what deriveBotStatus can return — nothing else is a state a bot is ever in
export type BotStatus = "live" | "drift" | "idle" | "down" | "unknown";

export type HostStatus = Exclude<BotStatus, "idle">;
