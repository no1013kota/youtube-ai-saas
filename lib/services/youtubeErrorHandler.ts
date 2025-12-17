/**
 * YouTube Error Handler Service
 * 
 * Coordinates all error handling logic for YouTube API operations including
 * error classification, retry logic, quota management, and structured logging.
 */

import { classifyError, formatErrorForLogging, createTypedError } from '../utils/errorClassification';
import { retryWithBackoff, YOUTUBE_RETRY_CONFIG } from '../utils/retry';
import { getQuotaTracker, recordQuotaUsage, canMakeYouTubeRequest } from '../utils/quota';
import { getLogger, logError, logRetry, logRateLimit, logApiCall } from '../utils/logger';
import { ErrorContext, ClassifiedError } from '../types/errors';
import { YOUTUBE_QUOTA_COSTS } from '../utils/quota';

export interface ErrorHandlerConfig {
  readonly enableRetry: boolean;
  readonly enableQuotaTracking: boolean;
  readonly enableLogging: boolean;
  readonly maxRetryAttempts: number;
  readonly defaultContext?: Partial<ErrorContext>;
}

export interface OperationResult<T> {
  readonly success: boolean;
  readonly data?: T;
  readonly error?: ClassifiedError;
  readonly attempts: number;
  readonly quotaUsed: number;
  readonly durationMs: number;
}

type QuotaOperation = keyof typeof YOUTUBE_QUOTA_COSTS;

const DEFAULT_CONFIG: ErrorHandlerConfig = {
  enableRetry: true,
  enableQuotaTracking: true,
  enableLogging: true,
  maxRetryAttempts: 3,
};

export class YouTubeErrorHandler {
  private config: ErrorHandlerConfig;
  private logger = getLogger();

  constructor(config?: Partial<ErrorHandlerConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Execute a YouTube API operation with comprehensive error handling
   */
  async executeOperation<T>(
    operation: QuotaOperation,
    endpoint: string,
    fn: () => Promise<T>,
    context?: Partial<ErrorContext>
  ): Promise<OperationResult<T>> {
    const startTime = Date.now();
    const operationContext: ErrorContext = {
      operation,
      endpoint,
      timestamp: new Date(),
      ...this.config.defaultContext,
      ...context,
    };

    // Check quota before making request
    if (this.config.enableQuotaTracking) {
      const canMakeRequest = canMakeYouTubeRequest(operation);
      if (!canMakeRequest) {
        const error = new Error('Quota limit reached - cannot make request');
        const classified = classifyError(error, operationContext);
        
        if (this.config.enableLogging) {
          logError('Quota limit reached', operationContext, error);
        }

        return {
          success: false,
          error: classified,
          attempts: 0,
          quotaUsed: 0,
          durationMs: Date.now() - startTime,
        };
      }
    }

    // Execute with retry logic if enabled
    if (this.config.enableRetry) {
      return await this.executeWithRetry(operation, endpoint, fn, operationContext, startTime);
    } else {
      return await this.executeSingleAttempt(operation, endpoint, fn, operationContext, startTime);
    }
  }

  /**
   * Execute operation with retry logic
   */
  private async executeWithRetry<T>(
    operation: QuotaOperation,
    endpoint: string,
    fn: () => Promise<T>,
    context: ErrorContext,
    startTime: number
  ): Promise<OperationResult<T>> {
    let totalQuotaUsed = 0;
    let lastError: ClassifiedError | undefined;

    const result = await retryWithBackoff(
      async () => {
        const attemptStart = Date.now();
        
        try {
          const data = await fn();
          const duration = Date.now() - attemptStart;
          
          // Record successful quota usage
          if (this.config.enableQuotaTracking) {
            const quotaCost = YOUTUBE_QUOTA_COSTS[operation];
            recordQuotaUsage(operation, endpoint, true);
            totalQuotaUsed += quotaCost;
          }

          // Log successful API call
          if (this.config.enableLogging) {
            logApiCall(operation, endpoint, true, duration, context);
          }

          return data;
        } catch (error) {
          const duration = Date.now() - attemptStart;
          const classified = classifyError(error, context);
          lastError = classified;

          // Record failed quota usage (still consumes quota)
          if (this.config.enableQuotaTracking) {
            const quotaCost = YOUTUBE_QUOTA_COSTS[operation];
            recordQuotaUsage(operation, endpoint, false);
            totalQuotaUsed += quotaCost;
          }

          // Log failed API call
          if (this.config.enableLogging) {
            logApiCall(operation, endpoint, false, duration, context);
            
            // Log rate limit specifically
            if (classified.category === 'quota' && classified.retryAfterMs) {
              logRateLimit(operation, classified.retryAfterMs, context);
            }
          }

          // Throw to trigger retry logic
          throw createTypedError(classified);
        }
      },
      {
        ...YOUTUBE_RETRY_CONFIG,
        maxAttempts: this.config.maxRetryAttempts,
        enableLogging: this.config.enableLogging,
      }
    );

    const totalDuration = Date.now() - startTime;

    if (result.success) {
      return {
        success: true,
        data: result.data,
        attempts: result.attempts,
        quotaUsed: totalQuotaUsed,
        durationMs: totalDuration,
      };
    } else {
      // Log final failure
      if (this.config.enableLogging && lastError) {
        logError(
          `Operation ${operation} failed after ${result.attempts} attempts`,
          context,
          result.error
        );
      }

      return {
        success: false,
        error: lastError || classifyError(result.error || new Error('Unknown error'), context),
        attempts: result.attempts,
        quotaUsed: totalQuotaUsed,
        durationMs: totalDuration,
      };
    }
  }

  /**
   * Execute operation without retry logic
   */
  private async executeSingleAttempt<T>(
    operation: QuotaOperation,
    endpoint: string,
    fn: () => Promise<T>,
    context: ErrorContext,
    startTime: number
  ): Promise<OperationResult<T>> {
    const attemptStart = Date.now();
    
    try {
      const data = await fn();
      const duration = Date.now() - attemptStart;
      const totalDuration = Date.now() - startTime;
      
      // Record successful quota usage
      let quotaUsed = 0;
      if (this.config.enableQuotaTracking) {
        const quotaCost = YOUTUBE_QUOTA_COSTS[operation];
        recordQuotaUsage(operation, endpoint, true);
        quotaUsed = quotaCost;
      }

      // Log successful API call
      if (this.config.enableLogging) {
        logApiCall(operation, endpoint, true, duration, context);
      }

      return {
        success: true,
        data,
        attempts: 1,
        quotaUsed,
        durationMs: totalDuration,
      };

    } catch (error) {
      const duration = Date.now() - attemptStart;
      const totalDuration = Date.now() - startTime;
      const classified = classifyError(error, context);

      // Record failed quota usage
      let quotaUsed = 0;
      if (this.config.enableQuotaTracking) {
        const quotaCost = YOUTUBE_QUOTA_COSTS[operation];
        recordQuotaUsage(operation, endpoint, false);
        quotaUsed = quotaCost;
      }

      // Log failed API call
      if (this.config.enableLogging) {
        logApiCall(operation, endpoint, false, duration, context);
        logError(`Operation ${operation} failed`, context, error);
      }

      return {
        success: false,
        error: classified,
        attempts: 1,
        quotaUsed,
        durationMs: totalDuration,
      };
    }
  }

  /**
   * Get quota tracking status
   */
  getQuotaStatus(): {
    usage: number;
    limit: number;
    percentage: number;
    status: 'normal' | 'warning' | 'critical';
  } {
    const tracker = getQuotaTracker();
    const dailyUsage = tracker.getDailyUsage();
    const percentage = tracker.getUsagePercentage();
    const status = tracker.getQuotaStatus();

    return {
      usage: dailyUsage.totalUsed,
      limit: dailyUsage.totalLimit,
      percentage,
      status,
    };
  }

  /**
   * Check if a specific operation can be executed
   */
  canExecuteOperation(operation: QuotaOperation): boolean {
    if (!this.config.enableQuotaTracking) {
      return true;
    }

    return canMakeYouTubeRequest(operation);
  }

  /**
   * Get detailed error information for client responses
   */
  formatErrorResponse(error: ClassifiedError): {
    message: string;
    code?: string;
    category: string;
    isRetryable: boolean;
    retryAfterMs?: number;
  } {
    return {
      message: error.message,
      code: error.code,
      category: error.category,
      isRetryable: error.isRetryable,
      retryAfterMs: error.retryAfterMs,
    };
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<ErrorHandlerConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

// Global error handler instance
let globalErrorHandler: YouTubeErrorHandler | null = null;

/**
 * Get or create the global error handler instance
 */
export function getYouTubeErrorHandler(config?: Partial<ErrorHandlerConfig>): YouTubeErrorHandler {
  if (!globalErrorHandler) {
    globalErrorHandler = new YouTubeErrorHandler(config);
  }
  return globalErrorHandler;
}

/**
 * Convenience function to execute operations with error handling
 */
export async function executeYouTubeOperation<T>(
  operation: QuotaOperation,
  endpoint: string,
  fn: () => Promise<T>,
  context?: Partial<ErrorContext>
): Promise<OperationResult<T>> {
  const handler = getYouTubeErrorHandler();
  return handler.executeOperation(operation, endpoint, fn, context);
}

/**
 * Convenience function to check quota status
 */
export function getQuotaStatus(): {
  usage: number;
  limit: number;
  percentage: number;
  status: 'normal' | 'warning' | 'critical';
} {
  const handler = getYouTubeErrorHandler();
  return handler.getQuotaStatus();
}