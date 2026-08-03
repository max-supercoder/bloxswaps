// `unknown` is separate so "within threshold" and "never measured" stay distinguishable
export type Severity = "ok" | "warn" | "danger" | "unknown";
