/**
 * Error Classification System
 * 
 * Provides intelligent classification of errors to determine appropriate
 * handling strategies including retry behavior, alerting, and user messaging.
 */

import {
  ErrorCategory,
  ErrorSeverity,
  ClassifiedError,
  ErrorContext,
  ErrorPattern,
  ALL_ERROR_PATTERNS,
  YouTubeApiError,
  YouTubeNetworkError,
  YouTubeAuthError,
  YouTubeQuotaError,
  YouTubeValidationError,
} from '../types/errors';

/**
 * Classify an error based on its characteristics
 */
export function classifyError(
  error: Error | any,
  context?: Partial<ErrorContext>
): ClassifiedError {
  const errorMessage = error?.message || String(error);
  const errorCode = error?.code || error?.status?.toString() || error?.statusCode?.toString();
  
  // Try to match against known patterns
  for (const pattern of ALL_ERROR_PATTERNS) {
    if (matchesPattern(errorMessage, errorCode, pattern)) {
      return {
        category: pattern.category,
        severity: pattern.severity,
        isRetryable: pattern.isRetryable,
        shouldAlert: pattern.shouldAlert,
        message: createUserFriendlyMessage(error, pattern.category),
        code: errorCode,
        details: extractErrorDetails(error),
        context: context ? { ...context, timestamp: new Date() } : undefined,
        originalError: error instanceof Error ? error : new Error(String(error)),
        retryAfterMs: pattern.retryAfterMs,
      };
    }
  }

  // Handle YouTube API specific errors
  if (isYouTubeApiError(error)) {
    return classifyYouTubeApiError(error, context);
  }

  // Default classification for unknown errors
  return {
    category: 'unknown',
    severity: 'medium',
    isRetryable: false,
    shouldAlert: true,
    message: 'An unexpected error occurred. Please try again later.',
    code: errorCode,
    details: extractErrorDetails(error),
    context: context ? { ...context, timestamp: new Date() } : undefined,
    originalError: error instanceof Error ? error : new Error(String(error)),
  };
}

/**
 * Check if a string/code matches an error pattern
 */
function matchesPattern(message: string, code: string | undefined, pattern: ErrorPattern): boolean {
  if (pattern.pattern instanceof RegExp) {
    return pattern.pattern.test(message) || (code ? pattern.pattern.test(code) : false);
  } else {
    return message.includes(pattern.pattern) || (code ? code.includes(pattern.pattern) : false);
  }
}

/**
 * Check if error is a YouTube API error response
 */
function isYouTubeApiError(error: any): boolean {
  return error?.error?.code && error?.error?.message && Array.isArray(error?.error?.errors);
}

/**
 * Classify YouTube API specific errors
 */
function classifyYouTubeApiError(error: any, context?: Partial<ErrorContext>): ClassifiedError {
  const apiError = error.error;
  const statusCode = apiError.code;
  const reason = apiError.errors?.[0]?.reason || '';
  const message = apiError.message || '';

  // Determine category based on error details
  let category: ErrorCategory = 'api';
  let severity: ErrorSeverity = 'medium';
  let isRetryable = false;
  let shouldAlert = true;
  let retryAfterMs: number | undefined;

  // Authentication errors
  if (statusCode === 401 || reason.includes('unauthorized') || reason.includes('invalid')) {
    category = 'auth';
    severity = 'critical';
    isRetryable = false;
    shouldAlert = true;
  }
  // Forbidden/permission errors
  else if (statusCode === 403) {
    if (reason.includes('quotaExceeded') || reason.includes('dailyLimitExceeded')) {
      category = 'quota';
      severity = 'high';
      isRetryable = false;
      shouldAlert = true;
    } else if (reason.includes('rateLimitExceeded')) {
      category = 'quota';
      severity = 'medium';
      isRetryable = true;
      shouldAlert = false;
      retryAfterMs = 60000; // 1 minute
    } else {
      category = 'auth';
      severity = 'high';
      isRetryable = false;
      shouldAlert = true;
    }
  }
  // Not found errors
  else if (statusCode === 404) {
    category = 'api';
    severity = 'low';
    isRetryable = false;
    shouldAlert = false;
  }
  // Rate limit errors
  else if (statusCode === 429) {
    category = 'quota';
    severity = 'medium';
    isRetryable = true;
    shouldAlert = false;
    retryAfterMs = 30000; // 30 seconds
  }
  // Server errors
  else if (statusCode >= 500) {
    category = 'api';
    severity = 'medium';
    isRetryable = true;
    shouldAlert = false;
    retryAfterMs = 5000;
  }
  // Client errors
  else if (statusCode >= 400) {
    category = 'validation';
    severity = 'medium';
    isRetryable = false;
    shouldAlert = true;
  }

  return {
    category,
    severity,
    isRetryable,
    shouldAlert,
    message: createUserFriendlyMessage({ error: apiError }, category),
    code: `${statusCode}:${reason}`,
    details: {
      statusCode,
      reason,
      domain: apiError.errors?.[0]?.domain,
      location: apiError.errors?.[0]?.location,
      locationType: apiError.errors?.[0]?.locationType,
    },
    context: context ? { ...context, timestamp: new Date() } : undefined,
    originalError: new Error(message),
    retryAfterMs,
  };
}

/**
 * Extract detailed error information for logging
 */
function extractErrorDetails(error: any): Record<string, any> {
  const details: Record<string, any> = {};

  // Standard error properties
  if (error.name) details.name = error.name;
  if (error.stack) details.stack = error.stack;
  if (error.code) details.code = error.code;
  if (error.status || error.statusCode) {
    details.statusCode = error.status || error.statusCode;
  }

  // HTTP response details
  if (error.response) {
    details.response = {
      status: error.response.status,
      statusText: error.response.statusText,
      headers: error.response.headers,
      data: error.response.data,
    };
  }

  // YouTube API specific details
  if (error.error) {
    details.apiError = error.error;
  }

  // Axios specific details
  if (error.config) {
    details.request = {
      method: error.config.method,
      url: error.config.url,
      timeout: error.config.timeout,
    };
  }

  return details;
}

/**
 * Create user-friendly error messages
 */
function createUserFriendlyMessage(error: any, category: ErrorCategory): string {
  switch (category) {
    case 'network':
      return 'Unable to connect to YouTube services. Please check your internet connection and try again.';
    
    case 'auth':
      return 'Authentication failed. Please check your API credentials or contact support.';
    
    case 'quota':
      if (error?.error?.errors?.[0]?.reason === 'rateLimitExceeded') {
        return 'Rate limit exceeded. Please wait a moment and try again.';
      } else if (error?.error?.errors?.[0]?.reason?.includes('quotaExceeded')) {
        return 'Daily quota limit reached. Please try again tomorrow or contact support to increase your quota.';
      }
      return 'API usage limit reached. Please try again later.';
    
    case 'api':
      const statusCode = error?.error?.code || error?.status || error?.statusCode;
      if (statusCode === 404) {
        return 'The requested resource was not found. Please verify the channel or video ID.';
      } else if (statusCode >= 500) {
        return 'YouTube services are temporarily unavailable. Please try again in a few moments.';
      }
      return 'An error occurred while communicating with YouTube services. Please try again.';
    
    case 'validation':
      return 'Invalid request parameters. Please check your input and try again.';
    
    case 'unknown':
    default:
      return 'An unexpected error occurred. Please try again later.';
  }
}

/**
 * Create typed error instances based on classification
 */
export function createTypedError(classified: ClassifiedError): Error {
  const message = classified.message;
  const originalError = classified.originalError;

  switch (classified.category) {
    case 'network':
      return new YouTubeNetworkError(message, originalError);
    
    case 'auth':
      return new YouTubeAuthError(message, originalError);
    
    case 'quota':
      return new YouTubeQuotaError(message, originalError, classified.retryAfterMs);
    
    case 'api':
      const statusCode = classified.details?.statusCode;
      return new YouTubeApiError(message, originalError, statusCode);
    
    case 'validation':
      return new YouTubeValidationError(message, originalError);
    
    default:
      return new Error(message);
  }
}

/**
 * Determine if an error should trigger an alert
 */
export function shouldAlertOnError(classified: ClassifiedError): boolean {
  return classified.shouldAlert;
}

/**
 * Determine if an error should be retried
 */
export function shouldRetryError(classified: ClassifiedError): boolean {
  return classified.isRetryable;
}

/**
 * Get retry delay for an error
 */
export function getRetryDelayMs(classified: ClassifiedError): number {
  return classified.retryAfterMs || 1000; // Default 1 second
}

/**
 * Format error for logging
 */
export function formatErrorForLogging(classified: ClassifiedError): Record<string, any> {
  return {
    category: classified.category,
    severity: classified.severity,
    message: classified.message,
    code: classified.code,
    isRetryable: classified.isRetryable,
    shouldAlert: classified.shouldAlert,
    retryAfterMs: classified.retryAfterMs,
    context: classified.context,
    details: classified.details,
    originalError: {
      name: classified.originalError.name,
      message: classified.originalError.message,
      stack: classified.originalError.stack,
    },
  };
}