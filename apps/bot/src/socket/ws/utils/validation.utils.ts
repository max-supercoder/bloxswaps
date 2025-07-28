import { z } from 'zod';
import { MessageType, SchemaRegistry, ValidMessage } from '../schemas/index.js';

export interface ValidationResult<T = ValidMessage> {
  success: boolean;
  data?: T;
  error?: string;
  details?: z.ZodError;
}

/**
 * Validates a message against its corresponding schema
 * @param messageType The type of message to validate
 * @param message The message data to validate
 * @returns ValidationResult with success status and typed data or error
 */
export function validateMessage<T extends MessageType>(
  messageType: T,
  message: unknown
): ValidationResult<z.infer<typeof SchemaRegistry[T]>> {
  try {
    const schema = SchemaRegistry[messageType];
    if (!schema) {
      return {
        success: false,
        error: `Unknown message type: ${messageType}`,
      };
    }

    const result = schema.safeParse(message);
    
    if (result.success) {
      return {
        success: true,
        data: result.data,
      };
    } else {
      return {
        success: false,
        error: 'Validation failed',
        details: result.error,
      };
    }
  } catch (error) {
    return {
      success: false,
      error: `Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Validates a message using the union schema to determine the type
 * @param message The message to validate
 * @returns ValidationResult with success status and typed data or error
 */
export function validateMessageUnion(message: { type: MessageType }): ValidationResult<ValidMessage> {
  try {
    const result = SchemaRegistry[message.type]?.safeParse(message);
    
    if (result?.success) {
      return {
        success: true,
        data: result.data as ValidMessage,
      };
    } else {
      return {
        success: false,
        error: 'Message does not match any known schema',
        details: result?.error,
      };
    }
  } catch (error) {
    return {
      success: false,
      error: `Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Gets the schema for a specific message type
 * @param messageType The message type
 * @returns The schema or undefined if not found
 */
export function getSchema<T extends MessageType>(messageType: T) {
  return SchemaRegistry[messageType];
}

/**
 * Checks if a message type is valid
 * @param messageType The message type to check
 * @returns True if the message type is valid
 */
export function isValidMessageType(messageType: string): messageType is MessageType {
  return messageType in SchemaRegistry;
}

/**
 * Formats validation errors for logging
 * @param error The Zod error
 * @returns Formatted error string
 */
export function formatValidationError(error: z.ZodError): string {
  return error.errors.map(err => {
    const path = err.path.join('.');
    return `${path}: ${err.message}`;
  }).join(', ');
} 