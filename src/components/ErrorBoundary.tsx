/**
 * Error Boundary - React Error Boundaries for graceful error handling
 * Provides comprehensive error catching with retry functionality and logging
 */

'use client';

import React, { Component, ReactNode, ErrorInfo } from 'react';
import { logger } from '@/src/lib/logger';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  level?: 'page' | 'component' | 'widget';
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  enableRetry?: boolean;
  retryCount?: number;
  isolate?: boolean;
}

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
  errorId?: string;
  retryAttempts: number;
  lastErrorTime?: number;
}

export class ErrorBoundary extends Component<Props, State> {
  private retryTimeout?: NodeJS.Timeout;

  constructor(props: Props) {
    super(props);
    this.state = { 
      hasError: false,
      retryAttempts: 0
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error,
      errorId: `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      lastErrorTime: Date.now()
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const errorId = this.state.errorId || `error_${Date.now()}`;
    
    // Log error to our logging system
    logger.error('React Error Boundary Caught Error', error, {
      errorId,
      componentStack: errorInfo.componentStack,
      errorBoundaryLevel: this.props.level || 'component',
      retryAttempts: this.state.retryAttempts,
      type: 'react_error_boundary',
      url: typeof window !== 'undefined' ? window.location.href : 'unknown',
      userAgent: typeof window !== 'undefined' ? navigator.userAgent : 'unknown'
    });
    
    // Update state with error info
    this.setState({
      error,
      errorInfo
    });
    
    // Call custom error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
    
    // Report to error tracking service in production
    if (process.env.NODE_ENV === 'production') {
      this.reportToErrorTracker(error, errorInfo, errorId);
    }

    // Auto-retry for transient errors (with backoff)
    if (this.props.enableRetry && this.shouldAutoRetry(error)) {
      const retryDelay = Math.min(1000 * Math.pow(2, this.state.retryAttempts), 30000);
      this.retryTimeout = setTimeout(() => {
        this.handleRetry();
      }, retryDelay);
    }
  }

  componentWillUnmount() {
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
    }
  }

  private reportToErrorTracker(error: Error, errorInfo: ErrorInfo, errorId: string) {
    try {
      // Integration with error tracking service (e.g., Sentry, Bugsnag)
      if (typeof window !== 'undefined') {
        // Google Analytics error tracking
        if (window.gtag) {
          window.gtag('event', 'exception', {
            description: `${error.name}: ${error.message}`,
            fatal: this.props.level === 'page',
            custom_map: {
              error_id: errorId,
              component_stack: errorInfo.componentStack?.substring(0, 500),
              error_boundary_level: this.props.level
            }
          });
        }

        // Custom error reporting endpoint
        fetch('/api/internal/error-tracking', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            errorId,
            message: error.message,
            stack: error.stack,
            componentStack: errorInfo.componentStack,
            url: window.location.href,
            userAgent: navigator.userAgent,
            timestamp: new Date().toISOString(),
            level: this.props.level,
            retryAttempts: this.state.retryAttempts
          })
        }).catch(reportingError => {
          logger.error('Failed to report error to tracking service', reportingError);
        });
      }
    } catch (reportingError) {
      logger.error('Error in error tracking', reportingError as Error);
    }
  }

  private shouldAutoRetry(error: Error): boolean {
    const maxRetries = this.props.retryCount || 3;
    const retryableErrors = [
      'ChunkLoadError',
      'Loading chunk',
      'Network Error',
      'fetch'
    ];

    return (
      this.state.retryAttempts < maxRetries &&
      retryableErrors.some(pattern => 
        error.message.includes(pattern) || error.name.includes(pattern)
      )
    );
  }

  private handleRetry = () => {
    // Prevent too frequent retries
    const now = Date.now();
    const timeSinceLastError = now - (this.state.lastErrorTime || 0);
    
    if (timeSinceLastError < 1000) {
      logger.warn('Error boundary retry attempted too soon, skipping');
      return;
    }

    logger.info('Error boundary attempting retry', {
      errorId: this.state.errorId,
      retryAttempt: this.state.retryAttempts + 1,
      type: 'error_boundary_retry'
    });

    this.setState(prevState => ({
      hasError: false,
      error: undefined,
      errorInfo: undefined,
      retryAttempts: prevState.retryAttempts + 1,
      lastErrorTime: undefined
    }));
  };

  private handleManualRetry = () => {
    logger.info('Error boundary manual retry triggered', {
      errorId: this.state.errorId,
      type: 'error_boundary_manual_retry'
    });

    this.setState({
      hasError: false,
      error: undefined,
      errorInfo: undefined,
      retryAttempts: 0,
      lastErrorTime: undefined
    });
  };

  private handleReportIssue = () => {
    const issueData = {
      errorId: this.state.errorId,
      message: this.state.error?.message,
      stack: this.state.error?.stack,
      url: window.location.href,
      timestamp: new Date().toISOString()
    };

    logger.info('User reported error boundary issue', {
      errorId: this.state.errorId,
      type: 'error_boundary_user_report'
    });

    // Navigate to feedback/contact form with error context
    const errorData = encodeURIComponent(JSON.stringify(issueData));
    window.open(`/contact?error=${errorData}`, '_blank');
  };

  render() {
    if (this.state.hasError) {
      // Custom fallback UI
      if (this.props.fallback) {
        return this.props.fallback;
      }
      
      // Default error UI based on level
      return this.renderErrorUI();
    }

    return this.props.children;
  }

  private renderErrorUI() {
    const { level = 'component' } = this.props;
    const isPageLevel = level === 'page';
    
    if (level === 'widget') {
      return this.renderWidgetError();
    }

    if (level === 'component') {
      return this.renderComponentError();
    }

    return this.renderPageError();
  }

  private renderWidgetError() {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
        <div className="text-red-600 text-sm">
          Widget temporarily unavailable
        </div>
        {this.props.enableRetry && (
          <button
            onClick={this.handleManualRetry}
            className="mt-2 text-xs text-red-600 hover:text-red-800 underline"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  private renderComponentError() {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="flex items-center justify-center h-12 w-12 rounded-full bg-yellow-100">
            <svg className="h-6 w-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          
          <div>
            <h3 className="text-lg font-medium text-gray-900">
              Component Error
            </h3>
            <p className="mt-2 text-sm text-gray-600">
              This section is temporarily unavailable. You can continue using other parts of the application.
            </p>
          </div>

          {this.state.errorId && (
            <p className="text-xs text-gray-500 font-mono">
              Error ID: {this.state.errorId}
            </p>
          )}
          
          <div className="flex space-x-3">
            <button
              onClick={this.handleManualRetry}
              className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-yellow-700 bg-yellow-100 hover:bg-yellow-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500"
            >
              Try Again
            </button>
            
            <button
              onClick={this.handleReportIssue}
              className="inline-flex items-center px-3 py-2 border border-gray-300 text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              Report Issue
            </button>
          </div>
        </div>
      </div>
    );
  }

  private renderPageError() {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
                <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              
              <h2 className="mt-4 text-lg font-medium text-gray-900">
                Something went wrong
              </h2>
              <p className="mt-2 text-sm text-gray-600">
                We're sorry, but something unexpected happened. Our team has been notified.
              </p>
              
              {this.state.errorId && (
                <p className="mt-2 text-xs text-gray-500 font-mono">
                  Error ID: {this.state.errorId}
                </p>
              )}
              
              {process.env.NODE_ENV === 'development' && this.state.error && (
                <details className="mt-4 text-left">
                  <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700">
                    Error details (development only)
                  </summary>
                  <pre className="mt-2 text-xs bg-gray-100 p-3 rounded overflow-auto max-h-40 text-left">
                    {this.state.error.name}: {this.state.error.message}
                    {this.state.error.stack}
                  </pre>
                  {this.state.errorInfo?.componentStack && (
                    <pre className="mt-2 text-xs bg-gray-100 p-3 rounded overflow-auto max-h-40 text-left">
                      Component Stack:
                      {this.state.errorInfo.componentStack}
                    </pre>
                  )}
                </details>
              )}
              
              <div className="mt-6 space-y-3">
                <button
                  onClick={this.handleManualRetry}
                  className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                >
                  Try again
                </button>
                
                <button
                  onClick={() => window.location.href = '/'}
                  className="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                >
                  Go to homepage
                </button>

                <button
                  onClick={this.handleReportIssue}
                  className="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                >
                  Report this issue
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
}

// Higher-order component for wrapping components with error boundaries
export function withErrorBoundary<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  errorBoundaryProps?: Omit<Props, 'children'>
) {
  const WithErrorBoundaryComponent = (props: P) => (
    <ErrorBoundary {...errorBoundaryProps}>
      <WrappedComponent {...props} />
    </ErrorBoundary>
  );

  WithErrorBoundaryComponent.displayName = `withErrorBoundary(${WrappedComponent.displayName || WrappedComponent.name})`;
  
  return WithErrorBoundaryComponent;
}

// Convenient error boundary components for different levels
export const PageErrorBoundary: React.FC<Omit<Props, 'level'>> = (props) => (
  <ErrorBoundary {...props} level="page" enableRetry={true} />
);

export const ComponentErrorBoundary: React.FC<Omit<Props, 'level'>> = (props) => (
  <ErrorBoundary {...props} level="component" enableRetry={true} />
);

export const WidgetErrorBoundary: React.FC<Omit<Props, 'level'>> = (props) => (
  <ErrorBoundary {...props} level="widget" enableRetry={true} />
);

export default ErrorBoundary;