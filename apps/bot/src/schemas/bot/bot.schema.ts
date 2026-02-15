import { z } from "zod";

/**
 * Schema for bot connection validation
 */
export const BotConnectionSchema = z.object({
  id: z.string().nonempty({ message: "Bot ID is required" }),
  ip: z.string().nonempty({ message: "IP address is required" }),
  adbPort: z.number({
    required_error: "ADB Port is required",
    invalid_type_error: "ADB Port must be a number",
  }),
  placeId: z.string().nonempty({ message: "Place ID is required" }),
  linkCode: z.string().nonempty({ message: "Link code is required" }),
});

/**
 * Type representing a validated bot ready for connection
 */
export type ValidatedBotConnection = z.infer<typeof BotConnectionSchema>;

/**
 * Error result type for validation failures
 */
export type ValidationErrorResult = {
  success: false;
  errors: z.ZodFormattedError<ValidatedBotConnection>;
};

/**
 * Success result type for validation successes
 */
export type ValidationSuccessResult = {
  success: true;
  data: ValidatedBotConnection;
};

/**
 * Combined type for validation results
 */
export type ValidationResult = ValidationSuccessResult | ValidationErrorResult;

/**
 * Parse and validate bot data, returns friendly error messages
 * @param botData Bot data to validate
 * @returns Result with either validated data or error details
 */
export function validateBotConnection(botData: any): ValidationResult {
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
