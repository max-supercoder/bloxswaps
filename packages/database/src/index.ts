// Types and enums only. The client singleton lives at @bloxswaps/database/client so that importing
// a model type never constructs a PrismaClient — a bare `new PrismaClient()` here loads the query
// engine in every consumer, including bundled frontends that have no engine binary.
export * from "../generated/client";
