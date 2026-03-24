import { z } from "zod";
import { BaseMessageSchema } from "./base";

export const DebugLogSchema = BaseMessageSchema.extend({
  type: z.literal("debug_log"),
  level: z.enum(["print", "warn", "error", "info"]),
  args: z.array(z.unknown()),
});

export type DebugLogMessage = z.infer<typeof DebugLogSchema>;
