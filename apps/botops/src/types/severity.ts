// How a reading looks once it has been compared against constants/thresholds.ts and @bloxswaps/common.
// Deliberately not a colour or a class name — the component maps this to a token.
// "unknown" is its own member rather than a fold into "ok": the input was null, so nothing was
// compared, and a reader has to be able to tell "within threshold" from "never measured".
export type Severity = "ok" | "warn" | "danger" | "unknown";
