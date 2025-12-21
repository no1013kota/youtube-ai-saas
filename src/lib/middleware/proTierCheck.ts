/**
 * Pro Tier Check Middleware
 * Enhanced middleware for strict Pro feature enforcement and session validation
 */

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { PRO_FEATURES, ProFeature, ChannelsQuery, VideosQuery } from '@/lib/types/api';
import { formatProRequiredError } from '@/lib/api/responseFormatter';

// Session interface matching NextAuth with plan_type
interface ProSession {
  user: {
    id: string;
    email: string;
    plan_type: 'free' | 'pro';
  };
}

/**
 * Enhanced Pro feature detection for channels with additional Pro parameters
 */
export function detectProFeaturesInChannels(query: ChannelsQuery): ProFeature[] {
  const proFeatures: ProFeature[] = [];
  
  if (query.country) {
    proFeatures.push(PRO_FEATURES.COUNTRY_FILTER);
  }
  
  if (query.category) {
    proFeatures.push(PRO_FEATURES.CATEGORY_FILTER);
  }
  
  if (query.min_subscribers !== undefined || query.max_subscribers !== undefined) {
    proFeatures.push(PRO_FEATURES.SUBSCRIBER_RANGE);
  }
  
  if (query.min_videos !== undefined || query.max_videos !== undefined) {
    proFeatures.push(PRO_FEATURES.VIDEO_RANGE);
  }
  
  if (query.published_from || query.published_to) {
    proFeatures.push(PRO_FEATURES.DATE_RANGE);
  }
  
  if (query.hashtags) {
    proFeatures.push(PRO_FEATURES.HASHTAG_FILTER);
  }
  
  return proFeatures;
}

/**
 * Enhanced Pro feature detection for videos with date range support
 */
export function detectProFeaturesInVideos(query: VideosQuery): ProFeature[] {
  const proFeatures: ProFeature[] = [];
  
  if (query.category) {
    proFeatures.push(PRO_FEATURES.CATEGORY_FILTER);
  }
  
  if (query.hashtags) {
    proFeatures.push(PRO_FEATURES.HASHTAG_FILTER);
  }
  
  if (query.date_from || query.date_to) {
    proFeatures.push(PRO_FEATURES.DATE_RANGE);
  }
  
  return proFeatures;
}

/**
 * Secure session-based plan type validation
 */
export async function getUserPlanType(request: NextRequest): Promise<'free' | 'pro' | null> {
  try {
    const session = await getServerSession() as ProSession | null;
    
    if (!session?.user) {
      // Log unauthorized access attempt
      logSecurityEvent('NO_SESSION', null, request);
      return null;
    }
    
    // Validate plan_type field exists and is valid
    const planType = session.user.plan_type;
    if (!planType || !['free', 'pro'].includes(planType)) {
      // Log invalid session attempt
      logSecurityEvent('INVALID_PLAN_TYPE', session.user.id, request);
      return null;
    }
    
    return planType;
  } catch (error) {
    console.error('Error getting user plan type:', error);
    logSecurityEvent('SESSION_ERROR', null, request);
    return null;
  }
}

/**
 * Security event logging for Pro feature access monitoring
 */
function logSecurityEvent(
  eventType: 'NO_SESSION' | 'INVALID_PLAN_TYPE' | 'SESSION_ERROR' | 'PRO_ACCESS_DENIED' | 'PRO_ACCESS_GRANTED',
  userId: string | null,
  request: NextRequest,
  feature?: ProFeature
) {
  const logData = {
    timestamp: new Date().toISOString(),
    event: eventType,
    userId,
    feature,
    userAgent: request.headers.get('user-agent'),
    ip: request.ip || request.headers.get('x-forwarded-for') || 'unknown',
    endpoint: request.nextUrl.pathname,
    queryParams: Object.fromEntries(request.nextUrl.searchParams),
  };
  
  // Log to console (in production, this would integrate with proper logging system)
  console.log('Security Event:', JSON.stringify(logData));
  
  // TODO: Integrate with monitoring system (e.g., Google Cloud Logging)
  // await logToCloudLogging(logData);
}

/**
 * Comprehensive Pro tier enforcement with session validation
 */
export async function proTierCheck(
  query: ChannelsQuery | VideosQuery,
  request: NextRequest,
  queryType: 'channels' | 'videos'
): Promise<Response | null> {
  // Detect Pro features in the query
  let proFeatures: ProFeature[] = [];
  
  if (queryType === 'channels') {
    proFeatures = detectProFeaturesInChannels(query as ChannelsQuery);
  } else {
    proFeatures = detectProFeaturesInVideos(query as VideosQuery);
  }
  
  // If no Pro features are being used, allow access
  if (proFeatures.length === 0) {
    return null;
  }
  
  // Get user plan type with enhanced validation
  const planType = await getUserPlanType(request);
  const userId = planType ? 'authenticated' : null; // Simplified for logging
  
  // Block if user is not authenticated
  if (planType === null) {
    logSecurityEvent('PRO_ACCESS_DENIED', null, request, proFeatures[0]);
    return formatProRequiredError(proFeatures[0]);
  }
  
  // Block if user is on free plan trying to access Pro features
  if (planType === 'free') {
    logSecurityEvent('PRO_ACCESS_DENIED', userId, request, proFeatures[0]);
    return formatProRequiredError(proFeatures[0]);
  }
  
  // Log successful Pro access
  if (planType === 'pro') {
    proFeatures.forEach(feature => {
      logSecurityEvent('PRO_ACCESS_GRANTED', userId, request, feature);
    });
  }
  
  return null; // Access granted
}

/**
 * Backward compatibility wrapper for existing middleware
 */
export async function enforceProTierMiddleware<T extends ChannelsQuery | VideosQuery>(
  query: T,
  request: NextRequest,
  queryType: 'channels' | 'videos'
) {
  return proTierCheck(query, request, queryType);
}