/**
 * Error Service
 * Unified error handling, logging, and formatting service
 */

import { NotificationService } from './notification.service.js';

/**
 * Error context information
 */
interface ErrorContext {
  operation?: string;
  botId?: string;
  userId?: string;
  attempt?: number;
  maxAttempts?: number;
  timestamp?: Date;
  [key: string]: any;
}

/**
 * Error severity levels
 */
type ErrorSeverity = 'low' | 'medium' | 'high' | 'critical';

/**
 * Structured error information
 */
interface StructuredError {
  message: string;
  code?: string;
  severity: ErrorSeverity;
  context: ErrorContext;
  originalError?: any;
  stack?: string;
}

/**
 * Unified error handling service
 * Provides consistent error logging, formatting, and notification
 */
export class ErrorService {
  private static instance: ErrorService;
  private readonly notificationService = NotificationService.getInstance();
  private errorCounts = new Map<string, number>();
  private lastErrors = new Map<string, Date>();

  /**
   * Get the singleton instance
   */
  static getInstance(): ErrorService {
    if (!ErrorService.instance) {
      ErrorService.instance = new ErrorService();
    }
    return ErrorService.instance;
  }

  /**
   * Log an error with context and optional notification
   * @param error The error to log
   * @param context Additional context information
   * @param severity Error severity level
   * @param sendNotification Whether to send a Discord notification
   */
  async logError(
    error: any,
    context: ErrorContext = {},
    severity: ErrorSeverity = 'medium',
    sendNotification = true
  ): Promise<void> {
    const structuredError = this.createStructuredError(error, context, severity);
    
    // Log to console with structured format
    this.logToConsole(structuredError);
    
    // Track error frequency
    this.trackErrorFrequency(structuredError);
    
    // Send notification if requested and severity warrants it
    if (sendNotification && this.shouldNotify(structuredError)) {
      await this.sendErrorNotification(structuredError);
    }
  }

  /**
   * Create a structured error object
   * @param error Original error
   * @param context Error context
   * @param severity Error severity
   * @returns Structured error object
   */
  private createStructuredError(
    error: any,
    context: ErrorContext,
    severity: ErrorSeverity
  ): StructuredError {
    const message = error instanceof Error ? error.message : String(error);
    const code = (error as any)?.code || 'UNKNOWN_ERROR';
    const stack = error instanceof Error ? error.stack : undefined;

    return {
      message,
      code,
      severity,
      context: {
        ...context,
        timestamp: new Date(),
      },
      originalError: error,
      stack,
    };
  }

  /**
   * Log error to console with consistent formatting
   * @param structuredError Structured error object
   */
  private logToConsole(structuredError: StructuredError): void {
    const { message, code, severity, context } = structuredError;
    
    const severityEmoji = {
      low: '🟡',
      medium: '🟠',
      high: '🔴',
      critical: '💥',
    };

    const prefix = `${severityEmoji[severity]} [${severity.toUpperCase()}]`;
    const operation = context.operation ? ` [${context.operation}]` : '';
    const botInfo = context.botId ? ` Bot:${context.botId}` : '';
    const userInfo = context.userId ? ` User:${context.userId}` : '';
    const attemptInfo = context.attempt && context.maxAttempts 
      ? ` (${context.attempt}/${context.maxAttempts})` 
      : '';

    console.error(`${prefix}${operation}${botInfo}${userInfo}${attemptInfo}: ${message}`);
    
    if (code && code !== 'UNKNOWN_ERROR') {
      console.error(`  Code: ${code}`);
    }
    
    if (Object.keys(context).length > 1) {
      const filteredContext = { ...context };
      delete filteredContext.timestamp;
      delete filteredContext.operation;
      delete filteredContext.botId;
      delete filteredContext.userId;
      delete filteredContext.attempt;
      delete filteredContext.maxAttempts;
      
      if (Object.keys(filteredContext).length > 0) {
        console.error(`  Context:`, filteredContext);
      }
    }
  }

  /**
   * Track error frequency for rate limiting notifications
   * @param structuredError Structured error object
   */
  private trackErrorFrequency(structuredError: StructuredError): void {
    const errorKey = `${structuredError.code}-${structuredError.context.operation || 'unknown'}`;
    const now = new Date();
    
    // Increment error count
    const currentCount = this.errorCounts.get(errorKey) || 0;
    this.errorCounts.set(errorKey, currentCount + 1);
    this.lastErrors.set(errorKey, now);
    
    // Clean up old error tracking (older than 1 hour)
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    for (const [key, lastTime] of this.lastErrors.entries()) {
      if (lastTime < oneHourAgo) {
        this.errorCounts.delete(key);
        this.lastErrors.delete(key);
      }
    }
  }

  /**
   * Determine if an error should trigger a notification
   * @param structuredError Structured error object
   * @returns True if notification should be sent
   */
  private shouldNotify(structuredError: StructuredError): boolean {
    const { severity, context } = structuredError;
    
    // Always notify for critical errors
    if (severity === 'critical') return true;
    
    // Don't notify for low severity errors
    if (severity === 'low') return false;
    
    // Rate limit notifications for repeated errors
    const errorKey = `${structuredError.code}-${context.operation || 'unknown'}`;
    const errorCount = this.errorCounts.get(errorKey) || 0;
    
    // Notify on first occurrence, then every 10th occurrence for medium severity
    if (severity === 'medium') {
      return errorCount === 1 || errorCount % 10 === 0;
    }
    
    // Notify on first occurrence, then every 5th occurrence for high severity
    if (severity === 'high') {
      return errorCount === 1 || errorCount % 5 === 0;
    }
    
    return false;
  }

  /**
   * Send error notification via Discord
   * @param structuredError Structured error object
   */
  private async sendErrorNotification(structuredError: StructuredError): Promise<void> {
    const { message, severity, context } = structuredError;
    const operation = context.operation || 'Unknown Operation';
    
    try {
      if (severity === 'critical') {
        await this.notificationService.sendAlertNotification(
          `CRITICAL ERROR in ${operation}: ${message}`
        );
      } else if (severity === 'high') {
        await this.notificationService.sendErrorNotification(operation, message, context);
      } else {
        await this.notificationService.sendWarningNotification(
          `${operation}: ${message}`
        );
      }
    } catch (notificationError) {
      console.error('Failed to send error notification:', notificationError);
    }
  }

  /**
   * Format error message for display
   * @param operation Operation that failed
   * @param error The error that occurred
   * @param context Additional context
   * @returns Formatted error message
   */
  formatErrorMessage(operation: string, error: any, context: ErrorContext = {}): string {
    const message = error instanceof Error ? error.message : String(error);
    const botInfo = context.botId ? ` (Bot: ${context.botId})` : '';
    const userInfo = context.userId ? ` (User: ${context.userId})` : '';
    const attemptInfo = context.attempt && context.maxAttempts 
      ? ` (Attempt ${context.attempt}/${context.maxAttempts})` 
      : '';
    
    return `${operation} failed${botInfo}${userInfo}${attemptInfo}: ${message}`;
  }

  /**
   * Get error statistics
   * @returns Error tracking statistics
   */
  getErrorStats() {
    const totalErrors = Array.from(this.errorCounts.values()).reduce((sum, count) => sum + count, 0);
    const uniqueErrors = this.errorCounts.size;
    const mostFrequentError = Array.from(this.errorCounts.entries())
      .sort(([, a], [, b]) => b - a)[0];
    
    return {
      totalErrors,
      uniqueErrors,
      mostFrequentError: mostFrequentError ? {
        type: mostFrequentError[0],
        count: mostFrequentError[1],
      } : null,
      recentErrors: Array.from(this.lastErrors.entries())
        .sort(([, a], [, b]) => b.getTime() - a.getTime())
        .slice(0, 10)
        .map(([type, time]) => ({ type, time, count: this.errorCounts.get(type) || 0 })),
    };
  }

  /**
   * Clear error tracking data
   */
  clearErrorTracking(): void {
    this.errorCounts.clear();
    this.lastErrors.clear();
  }
}
