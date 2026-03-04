import { z } from "zod";
import { BaseMessageSchema } from "./base";

// User schemas
export const UserStatusSchema = BaseMessageSchema.extend({
  type: z.literal("user_status"),
  userId: z.string(),
  source: z.string().optional(),
});
