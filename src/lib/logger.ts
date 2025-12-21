/**
 * Structured Logger - Winston-based logging system with contextual metadata
 * Provides comprehensive logging with Cloud Logging integration for production
 */

import winston from 'winston';

export interface LogContext {
  userId?: string;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  duration?: number;
  url?: string;
  method?: string;
  statusCode?: number;
  error?: string;
  stack?: string;
  [key: string]: any;
}

export interface PerformanceMetrics {
  operation: string;
  duration: number;
  success: boolean;
  metadata?: Record<string, any>;
}

class Logger {
  private logger: winston.Logger;
  private requestIdCounter = 0;
  
  constructor() {
    // Determine log level
    const logLevel = process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug');
    
    // Create Winston logger
    this.logger = winston.createLogger({
      level: logLevel,
      format: winston.format.combine(
        winston.format.timestamp({
          format: 'YYYY-MM-DD HH:mm:ss'
        }),
        winston.format.errors({ stack: true }),
        winston.format.json(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          return JSON.stringify({
            timestamp,
            level: level.toUpperCase(),
            message,
            ...meta
          });
        })
      ),
      transports: [
        // Console logging for development
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.timestamp({
              format: 'HH:mm:ss'
            }),
            winston.format.printf(({ timestamp, level, message, ...meta }) => {
              const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
              return `[${timestamp}] ${level}: ${message}${metaStr}`;
            })
          )
        })
      ],
      // Default meta that gets added to all logs
      defaultMeta: {
        service: 'youtube-ai-saas',
        environment: process.env.NODE_ENV || 'development',
        version: process.env.npm_package_version || '1.0.0'
      }
    });

    // Add file logging in non-development environments
    if (process.env.NODE_ENV !== 'development') {
      this.logger.add(new winston.transports.File({
        filename: 'logs/error.log',
        level: 'error',
        maxsize: 5242880, // 5MB
        maxFiles: 5
      }));

      this.logger.add(new winston.transports.File({
        filename: 'logs/combined.log',
        maxsize: 5242880, // 5MB
        maxFiles: 10
      }));
    }
    
    // Add Cloud Logging in production
    if (process.env.NODE_ENV === 'production' && process.env.GOOGLE_CLOUD_PROJECT_ID) {
      try {
        // Note: This would require @google-cloud/logging-winston package
        // For now, we'll mock it
        console.log('Cloud Logging would be enabled in production environment');
      } catch (error) {
        console.warn('Failed to initialize Cloud Logging:', error);
      }
    }

    // Log unhandled exceptions and rejections
    this.logger.exceptions.handle(
      new winston.transports.File({ filename: 'logs/exceptions.log' })
    );

    this.logger.rejections.handle(
      new winston.transports.File({ filename: 'logs/rejections.log' })
    );
  }
  
  /**
   * Generate unique request ID
   */
  generateRequestId(): string {
    this.requestIdCounter = (this.requestIdCounter + 1) % 10000;
    return `req_${Date.now()}_${this.requestIdCounter.toString().padStart(4, '0')}`;
  }

  /**
   * Info level logging
   */
  info(message: string, context?: LogContext) {
    this.logger.info(message, context);
  }
  
  /**
   * Warning level logging
   */
  warn(message: string, context?: LogContext) {
    this.logger.warn(message, context);
  }
  
  /**
   * Error level logging
   */
  error(message: string, error?: Error | string, context?: LogContext) {
    const errorContext: LogContext = { ...context };
    
    if (error instanceof Error) {
      errorContext.error = error.message;
      errorContext.stack = error.stack;
      errorContext.errorName = error.name;
    } else if (typeof error === 'string') {
      errorContext.error = error;
    }
    
    this.logger.error(message, errorContext);
  }
  
  /**
   * Debug level logging
   */
  debug(message: string, context?: LogContext) {
    this.logger.debug(message, context);
  }

  /**
   * Performance logging for API requests
   */
  logAPIRequest(
    method: string, 
    path: string, 
    duration: number, 
    statusCode: number, 
    context?: LogContext
  ) {
    const level = statusCode >= 400 ? 'warn' : 'info';
    const message = `API ${method} ${path}`;
    
    this.logger.log(level, message, {
      ...context,
      method,
      path,
      duration,
      statusCode,
      type: 'api_request'
    });
  }

  /**
   * Security event logging
   */
  logSecurityEvent(
    event: string, 
    severity: 'low' | 'medium' | 'high', 
    context?: LogContext
  ) {
    const level = severity === 'high' ? 'error' : severity === 'medium' ? 'warn' : 'info';
    
    this.logger.log(level, `Security Event: ${event}`, {
      ...context,
      event,
      severity,
      type: 'security_event'
    });
  }
  
  /**
   * User action logging
   */
  logUserAction(
    action: string, 
    userId: string, 
    success: boolean = true,
    context?: LogContext
  ) {
    this.info(`User Action: ${action}`, {
      ...context,
      action,
      userId,
      success,
      type: 'user_action'
    });
  }

  /**
   * Database operation logging
   */
  logDatabaseOperation(
    operation: string,
    table: string,
    duration: number,
    recordCount?: number,
    context?: LogContext
  ) {
    this.debug(`Database: ${operation} on ${table}`, {
      ...context,
      operation,
      table,
      duration,
      recordCount,
      type: 'database_operation'
    });
  }

  /**
   * External API call logging
   */
  logExternalAPICall(
    service: string,
    endpoint: string,
    duration: number,
    statusCode?: number,
    context?: LogContext
  ) {
    const level = statusCode && statusCode >= 400 ? 'warn' : 'info';
    
    this.logger.log(level, `External API: ${service} ${endpoint}`, {
      ...context,
      service,
      endpoint,
      duration,
      statusCode,
      type: 'external_api_call'
    });
  }

  /**
   * Performance metrics logging
   */
  logPerformanceMetrics(metrics: PerformanceMetrics) {
    this.info(`Performance: ${metrics.operation}`, {
      ...metrics,
      type: 'performance_metrics'
    });
  }

  /**
   * Cron job execution logging
   */
  logCronJob(
    jobName: string,
    status: 'started' | 'completed' | 'failed',
    duration?: number,
    context?: LogContext
  ) {
    const level = status === 'failed' ? 'error' : 'info';
    
    this.logger.log(level, `Cron Job ${jobName} ${status}`, {
      ...context,
      jobName,
      status,
      duration,
      type: 'cron_job'
    });
  }

  /**
   * Rate limiting event logging
   */
  logRateLimit(
    identifier: string,
    endpoint: string,
    limit: number,
    current: number,
    context?: LogContext
  ) {
    this.logSecurityEvent('Rate Limit Hit', 'medium', {
      ...context,
      identifier,
      endpoint,
      limit,
      current,
      type: 'rate_limit'
    });
  }

  /**
   * Business metrics logging
   */
  logBusinessMetric(
    metric: string,
    value: number,
    unit?: string,
    context?: LogContext
  ) {
    this.info(`Business Metric: ${metric}`, {
      ...context,
      metric,
      value,
      unit,
      type: 'business_metric'
    });
  }

  /**
   * Data processing logging
   */
  logDataProcessing(
    operation: string,
    recordsProcessed: number,
    duration: number,
    errors: number = 0,
    context?: LogContext
  ) {
    const level = errors > 0 ? 'warn' : 'info';
    
    this.logger.log(level, `Data Processing: ${operation}`, {
      ...context,
      operation,
      recordsProcessed,
      duration,
      errors,
      type: 'data_processing'
    });
  }

  /**
   * Create a child logger with default context
   */
  child(defaultContext: LogContext): Logger {
    const childLogger = Object.create(this);
    const originalLogger = this.logger;
    
    childLogger.logger = originalLogger.child(defaultContext);
    return childLogger;
  }

  /**
   * Create a timer for measuring operation duration
   */
  startTimer(operation: string): () => void {
    const start = Date.now();
    
    return () => {
      const duration = Date.now() - start;
      this.debug(`Timer: ${operation} completed`, {
        operation,
        duration,
        type: 'timer'
      });
      return duration;
    };
  }

  /**
   * Flush logs (useful for testing)
   */
  async flush(): Promise<void> {
    return new Promise((resolve) => {
      this.logger.on('finish', resolve);
      this.logger.end();
    });
  }
}

// Create singleton logger instance
export const logger = new Logger();

// Export logger methods for direct use
export const {
  info,
  warn,
  error,
  debug,
  logAPIRequest,
  logSecurityEvent,
  logUserAction,
  logDatabaseOperation,
  logExternalAPICall,
  logPerformanceMetrics,
  logCronJob,
  logRateLimit,
  logBusinessMetric,
  logDataProcessing,
  child,
  startTimer,
  generateRequestId
} = logger;

// Middleware helper for request logging
export function createRequestLogger(req: any) {
  const requestId = logger.generateRequestId();
  const startTime = Date.now();
  
  const requestLogger = logger.child({
    requestId,
    method: req.method,
    url: req.url,
    userAgent: req.headers?.get?.('user-agent') || req.headers?.['user-agent'],
    ip: req.ip || req.headers?.get?.('x-forwarded-for') || req.headers?.['x-forwarded-for']
  });

  const logResponse = (statusCode: number) => {
    const duration = Date.now() - startTime;
    requestLogger.logAPIRequest(
      req.method,
      req.url,
      duration,
      statusCode
    );
  };

  return { requestLogger, logResponse, requestId };
}

export default logger;