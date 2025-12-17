/**
 * Error types and classifications for the YouTube Analytics application
 */

export type ErrorCategory = 
  | 'network'
  | 'auth' 
  | 'quota'
  | 'api'
  | 'validation'
  | 'unknown';

export type ErrorSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface ErrorContext {
  readonly operation: string;
  readonly endpoint?: string;
  readonly userId?: string;
  readonly channelId?: string;
  readonly attempt?: number;
  readonly timestamp: Date;
  readonly userAgent?: string;
  readonly ipAddress?: string;
}

export interface ClassifiedError {
  readonly category: ErrorCategory;
  readonly severity: ErrorSeverity;
  readonly isRetryable: boolean;
  readonly shouldAlert: boolean;
  readonly message: string;
  readonly code?: string;
  readonly details?: Record<string, any>;
  readonly context?: ErrorContext;
  readonly originalError: Error;
  readonly retryAfterMs?: number;
}

// YouTube API specific error types
export interface YouTubeApiError {
  readonly error: {
    readonly code: number;
    readonly message: string;
    readonly errors: Array<{
      readonly domain: string;
      readonly reason: string;
      readonly message: string;
      readonly locationType?: string;
      readonly location?: string;
    }>;
  };
}

// Common error patterns for classification
export interface ErrorPattern {
  readonly pattern: string | RegExp;
  readonly category: ErrorCategory;
  readonly severity: ErrorSeverity;
  readonly isRetryable: boolean;
  readonly shouldAlert: boolean;
  readonly retryAfterMs?: number;
}

// Network error patterns
export const NETWORK_ERROR_PATTERNS: ErrorPattern[] = [
  {
    pattern: /ECONNRESET|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ECONNABORTED/,
    category: 'network',
    severity: 'medium',
    isRetryable: true,
    shouldAlert: false,
    retryAfterMs: 2000,
  },
  {
    pattern: /getaddrinfo ENOTFOUND|connect ECONNREFUSED/,
    category: 'network',
    severity: 'medium',
    isRetryable: true,
    shouldAlert: false,
    retryAfterMs: 5000,
  },
  {
    pattern: /socket hang up|socket disconnected/,
    category: 'network',
    severity: 'low',
    isRetryable: true,
    shouldAlert: false,
    retryAfterMs: 1000,
  },
];

// Authentication error patterns
export const AUTH_ERROR_PATTERNS: ErrorPattern[] = [
  {
    pattern: /invalid_token|unauthorized|401/,
    category: 'auth',
    severity: 'high',
    isRetryable: false,
    shouldAlert: true,
  },
  {
    pattern: /forbidden|403/,
    category: 'auth',
    severity: 'high',
    isRetryable: false,
    shouldAlert: true,
  },
  {
    pattern: /API key not valid|keyInvalid/,
    category: 'auth',
    severity: 'critical',
    isRetryable: false,
    shouldAlert: true,
  },
];

// Quota error patterns
export const QUOTA_ERROR_PATTERNS: ErrorPattern[] = [
  {
    pattern: /quotaExceeded|dailyLimitExceeded/,
    category: 'quota',
    severity: 'high',
    isRetryable: false,
    shouldAlert: true,
  },
  {
    pattern: /rateLimitExceeded|userRateLimitExceeded/,
    category: 'quota',
    severity: 'medium',
    isRetryable: true,
    shouldAlert: false,
    retryAfterMs: 60000, // 1 minute
  },
  {
    pattern: /429/,
    category: 'quota',
    severity: 'medium',
    isRetryable: true,
    shouldAlert: false,
    retryAfterMs: 30000, // 30 seconds
  },
];

// API error patterns
export const API_ERROR_PATTERNS: ErrorPattern[] = [
  {
    pattern: /500|internalServerError|backendError/,
    category: 'api',
    severity: 'medium',
    isRetryable: true,
    shouldAlert: false,
    retryAfterMs: 5000,
  },
  {
    pattern: /502|503|504|badGateway|serviceUnavailable|gatewayTimeout/,
    category: 'api',
    severity: 'medium',
    isRetryable: true,
    shouldAlert: false,
    retryAfterMs: 10000,
  },
  {
    pattern: /channelNotFound|videoNotFound|playlistNotFound/,
    category: 'api',
    severity: 'low',
    isRetryable: false,
    shouldAlert: false,
  },
  {
    pattern: /invalidParameter|badRequest|400/,
    category: 'validation',
    severity: 'medium',
    isRetryable: false,
    shouldAlert: true,
  },
];

// All error patterns combined
export const ALL_ERROR_PATTERNS: ErrorPattern[] = [
  ...NETWORK_ERROR_PATTERNS,
  ...AUTH_ERROR_PATTERNS,
  ...QUOTA_ERROR_PATTERNS,
  ...API_ERROR_PATTERNS,
];

/**
 * Custom error classes for different categories
 */
export class YouTubeNetworkError extends Error {
  readonly category = 'network';
  
  constructor(message: string, public readonly originalError: Error) {
    super(message);
    this.name = 'YouTubeNetworkError';
  }
}

export class YouTubeAuthError extends Error {
  readonly category = 'auth';
  
  constructor(message: string, public readonly originalError: Error) {
    super(message);
    this.name = 'YouTubeAuthError';
  }
}

export class YouTubeQuotaError extends Error {
  readonly category = 'quota';
  
  constructor(message: string, public readonly originalError: Error, public readonly retryAfterMs?: number) {
    super(message);
    this.name = 'YouTubeQuotaError';
  }
}

export class YouTubeApiError extends Error {
  readonly category = 'api';
  
  constructor(message: string, public readonly originalError: Error, public readonly statusCode?: number) {
    super(message);
    this.name = 'YouTubeApiError';
  }
}

export class YouTubeValidationError extends Error {
  readonly category = 'validation';
  
  constructor(message: string, public readonly originalError: Error) {
    super(message);
    this.name = 'YouTubeValidationError';
  }
}