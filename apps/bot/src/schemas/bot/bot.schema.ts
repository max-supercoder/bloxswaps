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

type ValidationResult =
  | { success: true; data: ValidatedBotConnection }
  | { success: false; errors: z.ZodFormattedError<ValidatedBotConnection> };

export function validateBotConnection(botData: unknown): ValidationResult {
  const result = BotConnectionSchema.safeParse(botData);

  if (!result.success) {
    const formattedErrors = result.error.format();
    return {
      success: false,
      errors: formattedErrors,
    };
  }

  return {
    success: true,
    data: result.data,
  };
}
