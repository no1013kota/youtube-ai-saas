/**
 * Retry Logic with Exponential Backoff
 * 
 * Provides robust retry mechanisms for handling transient failures,
 * particularly useful for API calls that may fail due to network issues,
 * rate limiting, or temporary service unavailability.
 */

export interface RetryConfig {
  readonly maxAttempts: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly backoffFactor: number;
  readonly jitterMs: number;
  readonly retryableErrors: readonly string[];
  readonly enableLogging: boolean;
}

export interface RetryResult<T> {
  readonly success: boolean;
  readonly data?: T;
  readonly error?: Error;
  readonly attempts: number;
  readonly totalDurationMs: number;
}

export interface RetryAttempt {
  readonly attemptNumber: number;
  readonly delayMs: number;
  readonly timestamp: Date;
  readonly error?: Error;
}

// Default configuration optimized for YouTube API
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxAttempts: 3,
  baseDelayMs: 1000, // Start with 1 second
  maxDelayMs: 30000, // Max 30 seconds
  backoffFactor: 2, // Double each time
  jitterMs: 100, // Add up to 100ms random jitter
  retryableErrors: [
    // Network errors
    'ECONNRESET',
    'ECONNREFUSED', 
    'ENOTFOUND',
    'ETIMEDOUT',
    'ECONNABORTED',
    
    // HTTP status codes that are retryable
    '429', // Rate limited
    '500', // Internal server error
    '502', // Bad gateway
    '503', // Service unavailable
    '504', // Gateway timeout
    
    // YouTube API specific errors
    'quotaExceeded',
    'rateLimitExceeded',
    'backendError',
    'internalServerError',
  ],
  enableLogging: true,
};

/**
 * YouTube API specific retry configuration
 */
export const YOUTUBE_RETRY_CONFIG: RetryConfig = {
  ...DEFAULT_RETRY_CONFIG,
  maxAttempts: 5,
  baseDelayMs: 2000,
  maxDelayMs: 60000, // YouTube rate limits can be longer
  retryableErrors: [
    ...DEFAULT_RETRY_CONFIG.retryableErrors,
    'quotaExceeded',
    'dailyLimitExceeded', 
    'userRateLimitExceeded',
    'rateLimitExceeded',
    'backendError',
  ],
};

/**
 * Check if an error is retryable based on configuration
 */
export function isRetryableError(error: Error | any, config: RetryConfig): boolean {
  const errorMessage = error?.message || '';
  const errorCode = error?.code || '';
  const statusCode = error?.status?.toString() || error?.statusCode?.toString() || '';
  
  return config.retryableErrors.some(retryableError => 
    errorMessage.includes(retryableError) ||
    errorCode === retryableError ||
    statusCode === retryableError
  );
}

/**
 * Calculate delay for exponential backoff with jitter
 */
export function calculateBackoffDelay(
  attemptNumber: number, 
  config: RetryConfig
): number {
  const exponentialDelay = config.baseDelayMs * Math.pow(config.backoffFactor, attemptNumber - 1);
  const jitter = Math.random() * config.jitterMs;
  const totalDelay = Math.min(exponentialDelay + jitter, config.maxDelayMs);
  
  return Math.floor(totalDelay);
}

/**
 * Sleep utility for introducing delays
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry a function with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  config: Partial<RetryConfig> = {}
): Promise<RetryResult<T>> {
  const finalConfig: RetryConfig = { ...DEFAULT_RETRY_CONFIG, ...config };
  const attempts: RetryAttempt[] = [];
  const startTime = Date.now();

  for (let attemptNumber = 1; attemptNumber <= finalConfig.maxAttempts; attemptNumber++) {
    const attemptStart = Date.now();
    
    try {
      if (finalConfig.enableLogging && attemptNumber > 1) {
        console.log(`[RetryBackoff] Attempt ${attemptNumber}/${finalConfig.maxAttempts}`);
      }

      const result = await fn();
      const totalDuration = Date.now() - startTime;

      if (finalConfig.enableLogging && attemptNumber > 1) {
        console.log(`[RetryBackoff] Success on attempt ${attemptNumber}/${finalConfig.maxAttempts} (${totalDuration}ms total)`);
      }

      return {
        success: true,
        data: result,
        attempts: attemptNumber,
        totalDurationMs: totalDuration,
      };

    } catch (error) {
      const delayMs = calculateBackoffDelay(attemptNumber, finalConfig);
      const attempt: RetryAttempt = {
        attemptNumber,
        delayMs,
        timestamp: new Date(),
        error: error instanceof Error ? error : new Error(String(error)),
      };
      attempts.push(attempt);

      const isLastAttempt = attemptNumber === finalConfig.maxAttempts;
      const shouldRetry = !isLastAttempt && isRetryableError(error, finalConfig);

      if (finalConfig.enableLogging) {
        if (shouldRetry) {
          console.warn(`[RetryBackoff] Attempt ${attemptNumber} failed: ${error}. Retrying in ${delayMs}ms...`);
        } else {
          const reason = isLastAttempt ? 'max attempts reached' : 'non-retryable error';
          console.error(`[RetryBackoff] Attempt ${attemptNumber} failed: ${error}. Not retrying (${reason})`);
        }
      }

      if (!shouldRetry) {
        const totalDuration = Date.now() - startTime;
        return {
          success: false,
          error: error instanceof Error ? error : new Error(String(error)),
          attempts: attemptNumber,
          totalDurationMs: totalDuration,
        };
      }

      // Wait before next attempt
      if (delayMs > 0) {
        await sleep(delayMs);
      }
    }
  }

  // This should never be reached, but included for type safety
  const totalDuration = Date.now() - startTime;
  return {
    success: false,
    error: new Error('Max retry attempts reached'),
    attempts: finalConfig.maxAttempts,
    totalDurationMs: totalDuration,
  };
}

/**
 * Specialized retry function for YouTube API calls
 */
export async function retryYouTubeApiCall<T>(
  fn: () => Promise<T>,
  operationName: string = 'YouTube API call'
): Promise<T> {
  const result = await retryWithBackoff(fn, {
    ...YOUTUBE_RETRY_CONFIG,
    enableLogging: true,
  });

  if (!result.success) {
    // Enhance error with retry information
    const retryError = new Error(
      `${operationName} failed after ${result.attempts} attempts (${result.totalDurationMs}ms): ${result.error?.message}`
    );
    retryError.name = 'RetryExhaustionError';
    (retryError as any).originalError = result.error;
    (retryError as any).attempts = result.attempts;
    (retryError as any).totalDurationMs = result.totalDurationMs;
    
    throw retryError;
  }

  return result.data!;
}

/**
 * Retry function specifically for rate limit errors with longer backoff
 */
export async function retryOnRateLimit<T>(
  fn: () => Promise<T>,
  customConfig?: Partial<RetryConfig>
): Promise<T> {
  const rateLimitConfig: RetryConfig = {
    maxAttempts: 3,
    baseDelayMs: 5000, // Start with 5 seconds for rate limits
    maxDelayMs: 120000, // Up to 2 minutes
    backoffFactor: 3, // Triple each time for rate limits
    jitterMs: 1000, // More jitter for rate limits
    retryableErrors: ['429', 'rateLimitExceeded', 'userRateLimitExceeded', 'quotaExceeded'],
    enableLogging: true,
    ...customConfig,
  };

  const result = await retryWithBackoff(fn, rateLimitConfig);

  if (!result.success) {
    const retryError = new Error(
      `Rate limit retry failed after ${result.attempts} attempts: ${result.error?.message}`
    );
    retryError.name = 'RateLimitExhaustionError';
    throw retryError;
  }

  return result.data!;
}

/**
 * Create a retry wrapper function for reusable retry patterns
 */
export function createRetryWrapper<TArgs extends any[], TReturn>(
  originalFn: (...args: TArgs) => Promise<TReturn>,
  config?: Partial<RetryConfig>
): (...args: TArgs) => Promise<TReturn> {
  return async (...args: TArgs): Promise<TReturn> => {
    return retryWithBackoff(() => originalFn(...args), config).then(result => {
      if (result.success) {
        return result.data!;
      }
      throw result.error!;
    });
  };
}