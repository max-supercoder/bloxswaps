import { z } from "zod";

const BotConnectionSchema = z.object({
  id: z.string().nonempty({ message: "Bot ID is required" }),
  ip: z.string().nonempty({ message: "IP address is required" }),
  adbPort: z.number({
    required_error: "ADB Port is required",
    invalid_type_error: "ADB Port must be a number",
  }),
  placeId: z.string().nonempty({ message: "Place ID is required" }),
  linkCode: z.string().nonempty({ message: "Link code is required" }),
});

type ValidatedBotConnection = z.infer<typeof BotConnectionSchema>;

export function validateBotConnection(
  botData: unknown,
): ValidatedBotConnection {
  const result = BotConnectionSchema.safeParse(botData);
  if (!result.success)
    throw new Error(
      `Bot validation failed: ${JSON.stringify(result.error.format())}`,
    );
  return result.data;
}
