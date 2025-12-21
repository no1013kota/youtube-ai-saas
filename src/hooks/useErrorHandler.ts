/**
 * Error Handler Hook - Comprehensive error handling and user feedback
 * Provides consistent error handling across the application with user-friendly messaging
 */

import { useCallback, useState } from 'react';
import { logger } from '@/src/lib/logger';

export interface ErrorDetails {
  title: string;
  message: string;
  action?: 'retry' | 'signin' | 'refresh' | 'contact' | 'navigate';
  actionUrl?: string;
  code?: string;
  retryable?: boolean;
  severity?: 'low' | 'medium' | 'high';
}

export interface ErrorState {
  isError: boolean;
  error: ErrorDetails | null;
  errorId?: string;
}

export interface UseErrorHandlerReturn {
  error: ErrorState;
  handleError: (error: Error | string, context?: Record<string, any>) => ErrorDetails;
  clearError: () => void;
  retryLastAction: () => void;
  setError: (errorDetails: ErrorDetails) => void;
}

export function useErrorHandler(): UseErrorHandlerReturn {
  const [errorState, setErrorState] = useState<ErrorState>({
    isError: false,
    error: null
  });

  const [lastAction, setLastAction] = useState<(() => void) | null>(null);

  const handleError = useCallback((
    error: Error | string, 
    context?: Record<string, any>
  ): ErrorDetails => {
    const errorMessage = typeof error === 'string' ? error : error.message;
    const errorStack = typeof error === 'object' && error.stack ? error.stack : undefined;
    const errorId = `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Log the error with context
    logger.error('Application Error Handled', typeof error === 'object' ? error : new Error(errorMessage), {
      ...context,
      errorId,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      userAgent: typeof window !== 'undefined' ? navigator.userAgent : undefined,
      timestamp: new Date().toISOString(),
      type: 'handled_error'
    });

    // Categorize and create user-friendly error details
    const errorDetails = categorizeError(errorMessage, errorStack, errorId);
    
    // Update error state
    setErrorState({
      isError: true,
      error: errorDetails,
      errorId
    });

    return errorDetails;
  }, []);

  const clearError = useCallback(() => {
    setErrorState({
      isError: false,
      error: null
    });
  }, []);

  const retryLastAction = useCallback(() => {
    if (lastAction) {
      clearError();
      lastAction();
    }
  }, [lastAction, clearError]);

  const setError = useCallback((errorDetails: ErrorDetails) => {
    const errorId = `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    setErrorState({
      isError: true,
      error: errorDetails,
      errorId
    });

    // Log manual error setting
    logger.warn('Manual error set', {
      errorId,
      errorDetails,
      type: 'manual_error'
    });
  }, []);

  // Store retry action
  const withRetry = useCallback(<T extends any[]>(
    fn: (...args: T) => void | Promise<void>
  ) => {
    return async (...args: T) => {
      setLastAction(() => () => fn(...args));
      try {
        await fn(...args);
      } catch (error) {
        handleError(error as Error);
      }
    };
  }, [handleError]);

  return {
    error: errorState,
    handleError,
    clearError,
    retryLastAction,
    setError
  };
}

/**
 * Categorize errors into user-friendly messages
 */
function categorizeError(message: string, stack?: string, errorId?: string): ErrorDetails {
  const lowerMessage = message.toLowerCase();

  // Network errors
  if (lowerMessage.includes('network') || 
      lowerMessage.includes('fetch') ||
      lowerMessage.includes('connection') ||
      lowerMessage.includes('timeout') ||
      lowerMessage.includes('econnrefused')) {
    return {
      title: 'Connection Error',
      message: 'Unable to connect to our servers. Please check your internet connection and try again.',
      action: 'retry',
      retryable: true,
      severity: 'medium',
      code: 'NETWORK_ERROR'
    };
  }

  // Authentication errors
  if (lowerMessage.includes('unauthorized') || 
      lowerMessage.includes('403') ||
      lowerMessage.includes('forbidden') ||
      lowerMessage.includes('token') ||
      lowerMessage.includes('authentication')) {
    return {
      title: 'Authentication Required',
      message: 'Your session has expired. Please sign in again to continue.',
      action: 'signin',
      actionUrl: '/auth/signin',
      severity: 'high',
      code: 'AUTH_ERROR'
    };
  }

  // Authorization errors
  if (lowerMessage.includes('access denied') ||
      lowerMessage.includes('permission') ||
      lowerMessage.includes('not allowed')) {
    return {
      title: 'Access Denied',
      message: 'You don\'t have permission to perform this action. Consider upgrading your plan.',
      action: 'navigate',
      actionUrl: '/dashboard',
      severity: 'medium',
      code: 'PERMISSION_ERROR'
    };
  }

  // Rate limiting errors
  if (lowerMessage.includes('rate limit') ||
      lowerMessage.includes('too many requests') ||
      lowerMessage.includes('429')) {
    return {
      title: 'Rate Limit Exceeded',
      message: 'You\'ve made too many requests. Please wait a moment before trying again.',
      action: 'retry',
      retryable: true,
      severity: 'low',
      code: 'RATE_LIMIT_ERROR'
    };
  }

  // Validation errors
  if (lowerMessage.includes('validation') ||
      lowerMessage.includes('invalid') ||
      lowerMessage.includes('required') ||
      lowerMessage.includes('400')) {
    return {
      title: 'Invalid Data',
      message: 'Please check your input and try again.',
      action: 'retry',
      retryable: true,
      severity: 'low',
      code: 'VALIDATION_ERROR'
    };
  }

  // Not found errors
  if (lowerMessage.includes('not found') ||
      lowerMessage.includes('404')) {
    return {
      title: 'Not Found',
      message: 'The requested resource could not be found.',
      action: 'navigate',
      actionUrl: '/dashboard',
      severity: 'medium',
      code: 'NOT_FOUND_ERROR'
    };
  }

  // Server errors
  if (lowerMessage.includes('500') ||
      lowerMessage.includes('server error') ||
      lowerMessage.includes('internal error')) {
    return {
      title: 'Server Error',
      message: 'Our servers are experiencing issues. Please try again in a few minutes.',
      action: 'retry',
      retryable: true,
      severity: 'high',
      code: 'SERVER_ERROR'
    };
  }

  // Quota/API limit errors
  if (lowerMessage.includes('quota') ||
      lowerMessage.includes('api limit') ||
      lowerMessage.includes('usage limit')) {
    return {
      title: 'Usage Limit Reached',
      message: 'You\'ve reached your usage limit. Please upgrade your plan or try again tomorrow.',
      action: 'navigate',
      actionUrl: '/dashboard',
      severity: 'medium',
      code: 'QUOTA_ERROR'
    };
  }

  // Payment/subscription errors
  if (lowerMessage.includes('payment') ||
      lowerMessage.includes('subscription') ||
      lowerMessage.includes('billing')) {
    return {
      title: 'Payment Issue',
      message: 'There\'s an issue with your payment method. Please update your billing information.',
      action: 'navigate',
      actionUrl: '/dashboard',
      severity: 'high',
      code: 'PAYMENT_ERROR'
    };
  }

  // Chunk loading errors (common in React apps)
  if (lowerMessage.includes('loading chunk') ||
      lowerMessage.includes('chunkloaderror')) {
    return {
      title: 'App Update Available',
      message: 'A new version of the app is available. Please refresh the page to update.',
      action: 'refresh',
      retryable: true,
      severity: 'medium',
      code: 'CHUNK_ERROR'
    };
  }

  // Generic error
  return {
    title: 'Something went wrong',
    message: 'An unexpected error occurred. Our team has been notified and we\'re working to fix it.',
    action: 'contact',
    actionUrl: '/contact',
    retryable: false,
    severity: 'medium',
    code: 'GENERIC_ERROR'
  };
}

/**
 * Hook for async operations with error handling
 */
export function useAsyncError() {
  const { handleError } = useErrorHandler();
  
  return useCallback((error: Error | string, context?: Record<string, any>) => {
    handleError(error, context);
  }, [handleError]);
}

/**
 * Higher-order function to wrap async functions with error handling
 */
export function withErrorHandling<T extends any[], R>(
  fn: (...args: T) => Promise<R>,
  errorHandler?: (error: Error) => void,
  context?: Record<string, any>
) {
  return async (...args: T): Promise<R | undefined> => {
    try {
      return await fn(...args);
    } catch (error) {
      if (errorHandler) {
        errorHandler(error as Error);
      } else {
        logger.error('Wrapped function error', error as Error, {
          ...context,
          functionName: fn.name,
          type: 'wrapped_function_error'
        });
      }
      return undefined;
    }
  };
}

/**
 * Hook for form error handling
 */
export function useFormErrors() {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);

  const setFieldError = useCallback((field: string, errors: string[]) => {
    setFieldErrors(prev => ({
      ...prev,
      [field]: errors
    }));
  }, []);

  const clearFieldError = useCallback((field: string) => {
    setFieldErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[field];
      return newErrors;
    });
  }, []);

  const clearAllErrors = useCallback(() => {
    setFieldErrors({});
    setGlobalError(null);
  }, []);

  const hasErrors = Object.keys(fieldErrors).length > 0 || globalError !== null;

  return {
    fieldErrors,
    globalError,
    setFieldError,
    setGlobalError,
    clearFieldError,
    clearAllErrors,
    hasErrors
  };
}