import { NextRequest, NextResponse } from 'next/server';
import { CronService } from '../../../../../services/cron/cronService';
import { validateOIDCToken } from '../../../../../lib/middleware/oidcValidation';

/**
 * Daily cron job API endpoint with OIDC authentication
 * Protected endpoint for Cloud Scheduler execution
 * POST /api/internal/cron/daily
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    // 1. Validate OIDC token from Cloud Scheduler
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      console.error('CRON_AUTH_FAILED: Missing or invalid authorization header');
      return NextResponse.json(
        { 
          success: false,
          error: 'Missing or invalid authorization header',
          timestamp: new Date().toISOString()
        },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);
    const tokenValidation = await validateOIDCToken(token);
    
    if (!tokenValidation.isValid) {
      console.error('CRON_AUTH_FAILED: Invalid OIDC token', {
        error: tokenValidation.error,
        timestamp: new Date().toISOString()
      });
      return NextResponse.json(
        { 
          success: false,
          error: 'Invalid OIDC token',
          details: tokenValidation.error,
          timestamp: new Date().toISOString()
        },
        { status: 403 }
      );
    }

    // 2. Log cron job start
    console.log('CRON_JOB_STARTED', {
      timestamp: new Date().toISOString(),
      source: 'cloud_scheduler',
      token_issuer: tokenValidation.claims?.iss
    });

    // 3. Execute daily cron job
    const cronService = new CronService();
    const result = await cronService.executeDailyUpdate();

    // 4. Calculate execution metrics
    const executionTimeSeconds = Math.round((Date.now() - startTime) / 1000);

    // 5. Log successful completion
    console.log('CRON_JOB_COMPLETED', {
      timestamp: new Date().toISOString(),
      execution_time_seconds: executionTimeSeconds,
      channels_processed: result.channelsProcessed,
      videos_processed: result.videosProcessed,
      quota_used: result.quotaUsed,
      error_count: result.errors.length,
      success: true
    });

    // 6. Return success response
    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      execution_time_ms: result.executionTimeMs,
      execution_time_seconds: executionTimeSeconds,
      result: {
        channels_processed: result.channelsProcessed,
        channels_batches: result.channelsBatches,
        videos_processed: result.videosProcessed,
        quota_used: result.quotaUsed,
        request_count: result.requestCount,
        errors: result.errors.slice(0, 10) // Limit error details in response
      },
      message: `Successfully processed ${result.channelsProcessed} channels in ${executionTimeSeconds}s`
    }, { status: 200 });

  } catch (error) {
    const executionTimeSeconds = Math.round((Date.now() - startTime) / 1000);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // 7. Log critical error
    console.error('CRON_JOB_FAILED', {
      timestamp: new Date().toISOString(),
      execution_time_seconds: executionTimeSeconds,
      error_type: error instanceof Error ? error.constructor.name : 'Unknown',
      error_message: errorMessage,
      stack_trace: error instanceof Error ? error.stack : undefined,
      success: false
    });

    // 8. Send failure alert
    try {
      await sendCronFailureAlert(error as Error, executionTimeSeconds);
    } catch (alertError) {
      console.error('Failed to send cron failure alert:', alertError);
    }

    // 9. Return error response
    return NextResponse.json(
      { 
        success: false,
        error: 'Cron job execution failed', 
        details: errorMessage,
        timestamp: new Date().toISOString(),
        execution_time_seconds: executionTimeSeconds
      },
      { status: 500 }
    );
  }
}

/**
 * Health check endpoint for cron service status
 * GET /api/internal/cron/daily
 */
export async function GET(request: NextRequest) {
  try {
    // Basic health check - verify authentication but don't run cron
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json(
        { 
          status: 'error',
          message: 'Authentication required for health check',
          timestamp: new Date().toISOString()
        },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);
    const tokenValidation = await validateOIDCToken(token);
    
    if (!tokenValidation.isValid) {
      return NextResponse.json(
        { 
          status: 'error',
          message: 'Invalid authentication token',
          timestamp: new Date().toISOString()
        },
        { status: 403 }
      );
    }

    // Return health status
    return NextResponse.json({
      status: 'healthy',
      service: 'daily-cron',
      timestamp: new Date().toISOString(),
      authentication: 'valid',
      message: 'Cron service is ready to execute'
    }, { status: 200 });

  } catch (error) {
    console.error('Cron health check failed:', error);
    return NextResponse.json(
      { 
        status: 'error',
        message: 'Health check failed',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}

/**
 * Sends failure alert for critical cron errors
 * This would integrate with your notification service (email, Slack, etc.)
 */
async function sendCronFailureAlert(error: Error, executionTimeSeconds: number): Promise<void> {
  const alertData = {
    service: 'youtube-daily-cron',
    timestamp: new Date().toISOString(),
    error_message: error.message,
    execution_time_seconds: executionTimeSeconds,
    severity: 'critical',
    environment: process.env.NODE_ENV || 'unknown'
  };

  // Log the alert (will appear in Cloud Logging for monitoring)
  console.error('CRON_FAILURE_ALERT', JSON.stringify(alertData));

  // TODO: Integrate with actual alerting services:
  // - Send email via SendGrid
  // - Post to Slack webhook  
  // - Create incident in monitoring system
  // - Send SMS for critical failures

  try {
    // Example: Send to webhook endpoint
    if (process.env.ALERT_WEBHOOK_URL) {
      const response = await fetch(process.env.ALERT_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(alertData)
      });
      
      if (!response.ok) {
        console.error('Failed to send webhook alert:', response.statusText);
      }
    }
  } catch (webhookError) {
    console.error('Error sending alert webhook:', webhookError);
  }
}