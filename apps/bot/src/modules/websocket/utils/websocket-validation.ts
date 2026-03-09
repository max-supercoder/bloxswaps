import type { z } from "zod";
import {
  type EventType,
  schemaRegistry,
  type WebSocketMessage,
} from "../schemas/index";

interface ValidationResult<T = WebSocketMessage> {
  success: boolean;
  data?: T;
  error?: string;
  details?: z.ZodError;
}

/**
 * Validates a message using the union schema to determine the type
 */
export function validateMessageUnion(message: {
  type: EventType;
}): ValidationResult<WebSocketMessage> {
  try {
    const result = schemaRegistry[message.type]?.safeParse(message);

    if (result?.success) {
      return {
        success: true,
        data: result.data as WebSocketMessage,
      };
    } else {
      return {
        success: false,
        error: "Message does not match any known schema",
        details: result?.error,
      };
    }
  } catch (error) {
    return {
      success: false,
      error: `Validation error: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}

/**
 * Formats validation errors for logging
 */
export function formatValidationError(error: z.ZodError): string {
  return error.errors
    .map((err) => {
      const path = err.path.join(".");
      return `${path}: ${err.message}`;
    })
    .join(", ");
}
