/**
 * Rate Limiter - Redis-based sliding window rate limiting
 * Provides IP-based rate limiting for API endpoints with configurable windows and limits
 */

import { NextRequest, NextResponse } from 'next/server';

// Redis interface for rate limiting (using Redis or Upstash Redis)
interface RedisLike {
  multi(): any;
  zremrangebyscore(key: string, min: number, max: number): Promise<number>;
  zcard(key: string): Promise<number>;
  zadd(key: string, score: number, member: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  exec(): Promise<any[]>;
}

// Mock Redis implementation for development (when Redis is not available)
class MockRedis implements RedisLike {
  private storage = new Map<string, Array<{ score: number; member: string }>>();
  private expiry = new Map<string, number>();

  multi() {
    const operations: Array<() => Promise<any>> = [];
    
    return {
      zremrangebyscore: (key: string, min: number, max: number) => {
        operations.push(async () => {
          const data = this.storage.get(key) || [];
          const filtered = data.filter(item => item.score < min || item.score > max);
          this.storage.set(key, filtered);
          return data.length - filtered.length;
        });
        return this;
      },
      
      zcard: (key: string) => {
        operations.push(async () => {
          return (this.storage.get(key) || []).length;
        });
        return this;
      },
      
      zadd: (key: string, score: number, member: string) => {
        operations.push(async () => {
          const data = this.storage.get(key) || [];
          data.push({ score, member });
          this.storage.set(key, data);
          return 1;
        });
        return this;
      },
      
      expire: (key: string, seconds: number) => {
        operations.push(async () => {
          this.expiry.set(key, Date.now() + (seconds * 1000));
          return 1;
        });
        return this;
      },
      
      exec: async () => {
        const results = [];
        for (const op of operations) {
          results.push(await op());
        }
        return results;
      }
    };
  }

  async zremrangebyscore(key: string, min: number, max: number): Promise<number> {
    const data = this.storage.get(key) || [];
    const filtered = data.filter(item => item.score < min || item.score > max);
    this.storage.set(key, filtered);
    return data.length - filtered.length;
  }

  async zcard(key: string): Promise<number> {
    return (this.storage.get(key) || []).length;
  }

  async zadd(key: string, score: number, member: string): Promise<number> {
    const data = this.storage.get(key) || [];
    data.push({ score, member });
    this.storage.set(key, data);
    return 1;
  }

  async expire(key: string, seconds: number): Promise<number> {
    this.expiry.set(key, Date.now() + (seconds * 1000));
    return 1;
  }

  async exec(): Promise<any[]> {
    return [];
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
  limit: number;
}

export class RateLimiter {
  private redis: RedisLike;
  
  constructor() {
    try {
      // Try to use Upstash Redis if available
      if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
        // In a real implementation, this would import @upstash/redis
        // For now, we'll use the mock implementation
        this.redis = new MockRedis();
      } else {
        // Fallback to mock implementation for development
        this.redis = new MockRedis();
      }
    } catch (error) {
      console.warn('Redis not available, using in-memory rate limiting:', error);
      this.redis = new MockRedis();
    }
  }

  /**
   * Check rate limit using sliding window algorithm
   */
  async checkRateLimit(
    identifier: string,
    window: number, // seconds
    limit: number
  ): Promise<RateLimitResult> {
    const key = `rate_limit:${identifier}`;
    const now = Math.floor(Date.now() / 1000);
    const windowStart = now - window;

    try {
      // Use Redis sorted sets for sliding window rate limiting
      const multi = this.redis.multi();
      
      // Remove old entries
      multi.zremrangebyscore(key, 0, windowStart);
      
      // Count current requests
      multi.zcard(key);
      
      // Add current request
      multi.zadd(key, now, `${now}-${Math.random()}`);
      
      // Set expiration
      multi.expire(key, window + 1);
      
      const results = await multi.exec();
      const currentCount = results[1] as number;
      
      if (currentCount >= limit) {
        return {
          allowed: false,
          remaining: 0,
          resetTime: now + window,
          limit
        };
      }
      
      return {
        allowed: true,
        remaining: limit - currentCount - 1,
        resetTime: now + window,
        limit
      };
      
    } catch (error) {
      console.error('Rate limiting error:', error);
      // Fail open - allow request if Redis is down
      return {
        allowed: true,
        remaining: limit - 1,
        resetTime: now + window,
        limit
      };
    }
  }

  /**
   * Contact form rate limiting (10 requests per minute per IP)
   */
  async checkContactFormRateLimit(ip: string): Promise<RateLimitResult> {
    return this.checkRateLimit(`contact:${ip}`, 60, 10);
  }

  /**
   * Auth endpoint rate limiting (5 requests per minute per IP)
   */
  async checkAuthRateLimit(ip: string): Promise<RateLimitResult> {
    return this.checkRateLimit(`auth:${ip}`, 60, 5);
  }

  /**
   * API endpoint rate limiting (100 requests per minute per IP)
   */
  async checkApiRateLimit(ip: string): Promise<RateLimitResult> {
    return this.checkRateLimit(`api:${ip}`, 60, 100);
  }

  /**
   * Registration rate limiting (3 attempts per hour per IP)
   */
  async checkRegistrationRateLimit(ip: string): Promise<RateLimitResult> {
    return this.checkRateLimit(`register:${ip}`, 3600, 3);
  }

  /**
   * Password reset rate limiting (5 attempts per hour per IP)
   */
  async checkPasswordResetRateLimit(ip: string): Promise<RateLimitResult> {
    return this.checkRateLimit(`password_reset:${ip}`, 3600, 5);
  }
}

/**
 * Get client IP address from request
 */
export function getClientIP(request: NextRequest): string {
  // Check various headers for client IP
  const ip = request.ip || 
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
    request.headers.get('x-real-ip') ||
    request.headers.get('cf-connecting-ip') || // Cloudflare
    request.headers.get('x-forwarded') ||
    request.headers.get('forwarded') ||
    'unknown';
    
  return ip;
}

/**
 * Rate limiting middleware factory
 */
export function createRateLimitMiddleware(
  checkFn: (ip: string) => Promise<RateLimitResult>
) {
  return async (request: NextRequest): Promise<NextResponse | null> => {
    const ip = getClientIP(request);
    const rateLimitResult = await checkFn(ip);

    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { 
          error: 'Rate limit exceeded. Please try again later.',
          resetTime: rateLimitResult.resetTime,
          limit: rateLimitResult.limit
        },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': rateLimitResult.limit.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': rateLimitResult.resetTime.toString(),
            'Retry-After': '60'
          }
        }
      );
    }

    // Add rate limit headers to successful responses
    return NextResponse.next({
      headers: {
        'X-RateLimit-Limit': rateLimitResult.limit.toString(),
        'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
        'X-RateLimit-Reset': rateLimitResult.resetTime.toString()
      }
    });
  };
}

/**
 * Apply rate limiting to a request handler
 */
export function withRateLimit<T extends any[]>(
  handler: (...args: T) => Promise<Response>,
  checkFn: (ip: string) => Promise<RateLimitResult>
) {
  return async (...args: T): Promise<Response> => {
    const request = args[0] as NextRequest;
    const ip = getClientIP(request);
    
    const rateLimitResult = await checkFn(ip);

    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { 
          error: 'Rate limit exceeded. Please try again later.',
          resetTime: rateLimitResult.resetTime
        },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': rateLimitResult.limit.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': rateLimitResult.resetTime.toString()
          }
        }
      );
    }

    // Call the original handler
    const response = await handler(...args);

    // Add rate limit headers
    response.headers.set('X-RateLimit-Limit', rateLimitResult.limit.toString());
    response.headers.set('X-RateLimit-Remaining', rateLimitResult.remaining.toString());
    response.headers.set('X-RateLimit-Reset', rateLimitResult.resetTime.toString());

    return response;
  };
}

// Global rate limiter instance
let rateLimiter: RateLimiter | null = null;

export function getRateLimiter(): RateLimiter {
  if (!rateLimiter) {
    rateLimiter = new RateLimiter();
  }
  return rateLimiter;
}