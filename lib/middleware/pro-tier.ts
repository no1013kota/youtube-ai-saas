/**
 * Pro Tier Enforcement Middleware
 * Validates user subscription and restricts access to Pro features
 */

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { PRO_FEATURES, ProFeature, ChannelsQuery, VideosQuery } from '@/lib/types/api';
import { formatProRequiredError } from '@/lib/api/responseFormatter';

// Mock session interface - replace with actual NextAuth session type
interface Session {
  user: {
    id: string;
    email: string;
    plan_type: 'free' | 'pro';
  };
}

/**
 * Detect Pro features in channel query parameters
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
  
  if (query.hashtags) {
    proFeatures.push(PRO_FEATURES.HASHTAG_FILTER);
  }
  
  return proFeatures;
}

/**
 * Detect Pro features in video query parameters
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
 * Check if user has Pro subscription
 */
export async function getUserPlanType(request: NextRequest): Promise<'free' | 'pro' | null> {
  try {
    // For now, return mock data since NextAuth isn't fully set up
    // In production, this would use actual session parsing
    const session = await getServerSession() as Session | null;
    
    if (!session) {
      return null; // No authenticated user
    }
    
    return session.user.plan_type;
  } catch (error) {
    console.error('Error getting user plan type:', error);
    return null;
  }
}

/**
 * Validate Pro tier access for channel queries
 */
export async function validateChannelProAccess(
  query: ChannelsQuery,
  request: NextRequest
) {
  const proFeatures = detectProFeaturesInChannels(query);
  
  if (proFeatures.length === 0) {
    return null; // No Pro features requested
  }
  
  const planType = await getUserPlanType(request);
  
  if (planType !== 'pro') {
    // Return error for the first Pro feature detected
    const firstProFeature = proFeatures[0];
    return formatProRequiredError(firstProFeature);
  }
  
  return null; // Access granted
}

/**
 * Validate Pro tier access for video queries
 */
export async function validateVideoProAccess(
  query: VideosQuery,
  request: NextRequest
) {
  const proFeatures = detectProFeaturesInVideos(query);
  
  if (proFeatures.length === 0) {
    return null; // No Pro features requested
  }
  
  const planType = await getUserPlanType(request);
  
  if (planType !== 'pro') {
    // Return error for the first Pro feature detected
    const firstProFeature = proFeatures[0];
    return formatProRequiredError(firstProFeature);
  }
  
  return null; // Access granted
}

/**
 * Log Pro feature access attempt for security monitoring
 */
export function logProFeatureAccess(
  feature: ProFeature,
  userId: string | null,
  granted: boolean,
  request: NextRequest
) {
  const logData = {
    timestamp: new Date().toISOString(),
    feature,
    userId,
    granted,
    userAgent: request.headers.get('user-agent'),
    ip: request.ip || request.headers.get('x-forwarded-for') || 'unknown',
    endpoint: request.nextUrl.pathname,
  };
  
  // In production, this would integrate with proper logging system
  console.log('Pro Feature Access:', JSON.stringify(logData));
  
  // TODO: Integrate with monitoring system (e.g., Google Cloud Logging)
  // await logToCloudLogging(logData);
}

/**
 * Middleware function to enforce Pro tier restrictions
 */
export async function enforceProTierMiddleware<T extends ChannelsQuery | VideosQuery>(
  query: T,
  request: NextRequest,
  queryType: 'channels' | 'videos'
) {
  let proFeatures: ProFeature[] = [];
  let errorResponse = null;
  
  if (queryType === 'channels') {
    proFeatures = detectProFeaturesInChannels(query as ChannelsQuery);
    errorResponse = await validateChannelProAccess(query as ChannelsQuery, request);
  } else {
    proFeatures = detectProFeaturesInVideos(query as VideosQuery);
    errorResponse = await validateVideoProAccess(query as VideosQuery, request);
  }
  
  // Log access attempt
  const userId = null; // Would get from session in production
  const granted = errorResponse === null;
  
  for (const feature of proFeatures) {
    logProFeatureAccess(feature, userId, granted, request);
  }
  
  return errorResponse;
}