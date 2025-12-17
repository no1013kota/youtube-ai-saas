/**
 * Structured Logging System
 * 
 * Provides structured logging for monitoring, debugging, and observability.
 * Optimized for Cloud Logging in production environments.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'critical';

export interface LogContext {
  readonly userId?: string;
  readonly channelId?: string;
  readonly operation?: string;
  readonly endpoint?: string;
  readonly requestId?: string;
  readonly sessionId?: string;
  readonly userAgent?: string;
  readonly ipAddress?: string;
  readonly duration?: number;
  readonly attempt?: number;
  readonly quotaUsed?: number;
  readonly [key: string]: any;
}

export interface LogEntry {
  readonly timestamp: string;
  readonly level: LogLevel;
  readonly message: string;
  readonly context?: LogContext;
  readonly error?: {
    readonly name: string;
    readonly message: string;
    readonly stack?: string;
    readonly code?: string;
  };
  readonly service: string;
  readonly version: string;
  readonly environment: string;
}

export interface LoggerConfig {
  readonly service: string;
  readonly version: string;
  readonly environment: string;
  readonly minLevel: LogLevel;
  readonly enableConsole: boolean;
  readonly enableStructured: boolean;
  readonly sensitiveFields: readonly string[];
}

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  critical: 4,
};

const DEFAULT_CONFIG: LoggerConfig = {
  service: 'youtube-analytics',
  version: process.env.npm_package_version || '1.0.0',
  environment: process.env.NODE_ENV || 'development',
  minLevel: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  enableConsole: true,
  enableStructured: process.env.NODE_ENV === 'production',
  sensitiveFields: [
    'apiKey',
    'password',
    'token',
    'authorization',
    'cookie',
    'secret',
    'key',
  ],
};

export class Logger {
  private config: LoggerConfig;

  constructor(config?: Partial<LoggerConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Log a debug message
   */
  debug(message: string, context?: LogContext): void {
    this.log('debug', message, context);
  }

  /**
   * Log an info message
   */
  info(message: string, context?: LogContext): void {
    this.log('info', message, context);
  }

  /**
   * Log a warning message
   */
  warn(message: string, context?: LogContext, error?: Error): void {
    this.log('warn', message, context, error);
  }

  /**
   * Log an error message
   */
  error(message: string, context?: LogContext, error?: Error): void {
    this.log('error', message, context, error);
  }

  /**
   * Log a critical error message
   */
  critical(message: string, context?: LogContext, error?: Error): void {
    this.log('critical', message, context, error);
  }

  /**
   * Log YouTube API operation
   */
  apiCall(
    operation: string,
    endpoint: string,
    success: boolean,
    duration: number,
    context?: Partial<LogContext>
  ): void {
    const level: LogLevel = success ? 'info' : 'warn';
    const message = `YouTube API ${operation} ${success ? 'completed' : 'failed'}`;
    
    this.log(level, message, {
      ...context,
      operation,
      endpoint,
      duration,
      success,
    });
  }

  /**
   * Log quota usage
   */
  quotaUsage(
    operation: string,
    cost: number,
    totalUsed: number,
    limit: number,
    context?: Partial<LogContext>
  ): void {
    const percentage = (totalUsed / limit) * 100;
    const level: LogLevel = percentage > 90 ? 'warn' : 'info';
    
    this.log(level, `Quota usage: ${operation} (+${cost}) | Total: ${totalUsed}/${limit} (${percentage.toFixed(1)}%)`, {
      ...context,
      operation,
      quotaUsed: cost,
      quotaTotal: totalUsed,
      quotaLimit: limit,
      quotaPercentage: percentage,
    });
  }

  /**
   * Log retry attempt
   */
  retry(
    operation: string,
    attemptNumber: number,
    maxAttempts: number,
    delayMs: number,
    error: Error,
    context?: Partial<LogContext>
  ): void {
    const message = `Retry attempt ${attemptNumber}/${maxAttempts} for ${operation} (delay: ${delayMs}ms)`;
    
    this.log('warn', message, {
      ...context,
      operation,
      attempt: attemptNumber,
      maxAttempts,
      retryDelayMs: delayMs,
    }, error);
  }

  /**
   * Log rate limit hit
   */
  rateLimit(
    operation: string,
    retryAfterMs: number,
    context?: Partial<LogContext>
  ): void {
    const message = `Rate limit hit for ${operation}, retrying after ${retryAfterMs}ms`;
    
    this.log('warn', message, {
      ...context,
      operation,
      rateLimited: true,
      retryAfterMs,
    });
  }

  /**
   * Core logging method
   */
  private log(level: LogLevel, message: string, context?: LogContext, error?: Error): void {
    // Check if we should log this level
    if (LOG_LEVELS[level] < LOG_LEVELS[this.config.minLevel]) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context: context ? this.sanitizeContext(context) : undefined,
      error: error ? this.serializeError(error) : undefined,
      service: this.config.service,
      version: this.config.version,
      environment: this.config.environment,
    };

    // Output structured JSON for production
    if (this.config.enableStructured) {
      console.log(JSON.stringify(entry));
    }

    // Output human-readable format for development
    if (this.config.enableConsole && !this.config.enableStructured) {
      this.outputConsole(entry);
    }
  }

  /**
   * Remove sensitive information from context
   */
  private sanitizeContext(context: LogContext): LogContext {
    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(context)) {
      if (this.isSensitiveField(key)) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'string' && this.containsSensitiveData(value)) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * Check if a field name is sensitive
   */
  private isSensitiveField(fieldName: string): boolean {
    const lowerFieldName = fieldName.toLowerCase();
    return this.config.sensitiveFields.some(sensitive =>
      lowerFieldName.includes(sensitive.toLowerCase())
    );
  }

  /**
   * Check if a value contains sensitive data (API keys, tokens, etc.)
   */
  private containsSensitiveData(value: string): boolean {
    // Check for patterns that look like API keys or tokens
    const sensitivePatterns = [
      /AIza[0-9A-Za-z-_]{35}/, // Google API key pattern
      /[A-Za-z0-9+/]{40,}={0,2}/, // Base64 encoded strings (potential tokens)
      /Bearer\s+[A-Za-z0-9\-._~+/]+=*/, // Bearer tokens
    ];

    return sensitivePatterns.some(pattern => pattern.test(value));
  }

  /**
   * Serialize error for structured logging
   */
  private serializeError(error: Error): LogEntry['error'] {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
      code: (error as any).code,
    };
  }

  /**
   * Output human-readable log to console
   */
  private outputConsole(entry: LogEntry): void {
    const timestamp = new Date(entry.timestamp).toLocaleTimeString();
    const level = entry.level.toUpperCase().padEnd(8);
    const service = `[${entry.service}]`;
    
    let output = `${timestamp} ${level} ${service} ${entry.message}`;

    if (entry.context) {
      const contextStr = Object.entries(entry.context)
        .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
        .join(' ');
      output += ` | ${contextStr}`;
    }

    if (entry.error) {
      output += `\nError: ${entry.error.name}: ${entry.error.message}`;
      if (entry.error.stack && entry.level === 'critical') {
        output += `\n${entry.error.stack}`;
      }
    }

    // Use appropriate console method based on log level
    switch (entry.level) {
      case 'debug':
        console.debug(output);
        break;
      case 'info':
        console.info(output);
        break;
      case 'warn':
        console.warn(output);
        break;
      case 'error':
      case 'critical':
        console.error(output);
        break;
    }
  }
}

// Global logger instance
let globalLogger: Logger | null = null;

/**
 * Get or create the global logger instance
 */
export function getLogger(config?: Partial<LoggerConfig>): Logger {
  if (!globalLogger) {
    globalLogger = new Logger(config);
  }
  return globalLogger;
}

/**
 * Convenience functions for logging
 */
export function logDebug(message: string, context?: LogContext): void {
  getLogger().debug(message, context);
}

export function logInfo(message: string, context?: LogContext): void {
  getLogger().info(message, context);
}

export function logWarn(message: string, context?: LogContext, error?: Error): void {
  getLogger().warn(message, context, error);
}

export function logError(message: string, context?: LogContext, error?: Error): void {
  getLogger().error(message, context, error);
}

export function logCritical(message: string, context?: LogContext, error?: Error): void {
  getLogger().critical(message, context, error);
}

/**
 * Specialized logging functions
 */
export function logApiCall(
  operation: string,
  endpoint: string,
  success: boolean,
  duration: number,
  context?: Partial<LogContext>
): void {
  getLogger().apiCall(operation, endpoint, success, duration, context);
}

export function logQuotaUsage(
  operation: string,
  cost: number,
  totalUsed: number,
  limit: number,
  context?: Partial<LogContext>
): void {
  getLogger().quotaUsage(operation, cost, totalUsed, limit, context);
}

export function logRetry(
  operation: string,
  attemptNumber: number,
  maxAttempts: number,
  delayMs: number,
  error: Error,
  context?: Partial<LogContext>
): void {
  getLogger().retry(operation, attemptNumber, maxAttempts, delayMs, error, context);
}

export function logRateLimit(
  operation: string,
  retryAfterMs: number,
  context?: Partial<LogContext>
): void {
  getLogger().rateLimit(operation, retryAfterMs, context);
}