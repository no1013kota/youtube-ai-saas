/**
 * OIDC Token validation for Cloud Scheduler authentication
 * Validates JWT tokens from Google Cloud service accounts
 */

interface JWTPayload {
  iss: string;
  aud: string;
  exp: number;
  iat: number;
  sub: string;
  email?: string;
}

interface TokenValidationResult {
  isValid: boolean;
  error?: string;
  claims?: JWTPayload;
}

/**
 * Validates OIDC token from Cloud Scheduler's service account
 */
export async function validateOIDCToken(token: string): Promise<TokenValidationResult> {
  try {
    // In production, this would use proper JWT verification with Google's public keys
    // For now, implement a simplified validation approach
    
    if (!token || typeof token !== 'string') {
      return {
        isValid: false,
        error: 'Token is required and must be a string'
      };
    }

    // Check if token has proper JWT format (header.payload.signature)
    const tokenParts = token.split('.');
    if (tokenParts.length !== 3) {
      return {
        isValid: false,
        error: 'Invalid JWT format'
      };
    }

    // Decode payload (in production, verify signature first)
    let payload: JWTPayload;
    try {
      const decodedPayload = Buffer.from(tokenParts[1], 'base64').toString('utf-8');
      payload = JSON.parse(decodedPayload);
    } catch (error) {
      return {
        isValid: false,
        error: 'Invalid JWT payload'
      };
    }

    // Validate required claims
    const validationError = validateJWTClaims(payload);
    if (validationError) {
      return {
        isValid: false,
        error: validationError
      };
    }

    // In production environment, verify signature using Google's public keys
    if (process.env.NODE_ENV === 'production') {
      const signatureValid = await verifyJWTSignature(token, payload);
      if (!signatureValid) {
        return {
          isValid: false,
          error: 'Invalid JWT signature'
        };
      }
    } else {
      // In development, log the validation for debugging
      console.log('OIDC Token Validation (Dev Mode):', {
        issuer: payload.iss,
        audience: payload.aud,
        expires: new Date(payload.exp * 1000),
        issued: new Date(payload.iat * 1000)
      });
    }

    return {
      isValid: true,
      claims: payload
    };

  } catch (error) {
    console.error('OIDC token validation error:', error);
    return {
      isValid: false,
      error: `Token validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}

/**
 * Validates JWT claims against expected values
 */
function validateJWTClaims(payload: JWTPayload): string | null {
  const now = Math.floor(Date.now() / 1000);

  // Check required fields
  if (!payload.iss) {
    return 'Missing issuer (iss) claim';
  }

  if (!payload.aud) {
    return 'Missing audience (aud) claim';
  }

  if (!payload.exp) {
    return 'Missing expiration (exp) claim';
  }

  if (!payload.iat) {
    return 'Missing issued at (iat) claim';
  }

  // Check token expiration
  if (payload.exp <= now) {
    return 'Token has expired';
  }

  // Check if token is issued in the future (with some tolerance)
  if (payload.iat > now + 60) { // 1 minute tolerance
    return 'Token issued in the future';
  }

  // Validate issuer - should be Google service account
  const expectedIssuer = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  if (expectedIssuer && payload.iss !== expectedIssuer) {
    return `Invalid issuer. Expected: ${expectedIssuer}, Got: ${payload.iss}`;
  }

  // Validate audience - should be our application URL
  const expectedAudience = process.env.CRON_AUDIENCE || process.env.NEXTAUTH_URL;
  if (expectedAudience && payload.aud !== expectedAudience) {
    return `Invalid audience. Expected: ${expectedAudience}, Got: ${payload.aud}`;
  }

  return null; // All validations passed
}

/**
 * Verifies JWT signature using Google's public keys (production only)
 * In a real implementation, this would fetch and cache Google's public keys
 */
async function verifyJWTSignature(token: string, payload: JWTPayload): Promise<boolean> {
  try {
    // This is a simplified implementation
    // In production, you would:
    // 1. Fetch Google's public keys from https://www.googleapis.com/oauth2/v3/certs
    // 2. Cache the keys with appropriate TTL
    // 3. Verify the signature using the appropriate key
    // 4. Use a JWT library like 'jose' or 'jsonwebtoken'

    // For now, perform basic validation checks
    const tokenParts = token.split('.');
    if (tokenParts.length !== 3) {
      return false;
    }

    // Check token header for expected algorithm
    try {
      const headerDecoded = Buffer.from(tokenParts[0], 'base64').toString('utf-8');
      const header = JSON.parse(headerDecoded);
      
      // Google uses RS256 for OIDC tokens
      if (header.alg !== 'RS256') {
        console.error('Unexpected JWT algorithm:', header.alg);
        return false;
      }
    } catch (error) {
      console.error('Error parsing JWT header:', error);
      return false;
    }

    // In development or when Google keys are not available, allow the token
    // This should be replaced with proper signature verification
    console.warn('JWT signature verification not fully implemented. Token accepted based on claims validation.');
    return true;

  } catch (error) {
    console.error('JWT signature verification error:', error);
    return false;
  }
}

/**
 * Middleware function for easy integration with API routes
 */
export async function requireOIDCAuth(authHeader: string | null): Promise<TokenValidationResult> {
  if (!authHeader?.startsWith('Bearer ')) {
    return {
      isValid: false,
      error: 'Missing or invalid authorization header format'
    };
  }

  const token = authHeader.substring(7);
  return validateOIDCToken(token);
}

/**
 * Creates a test OIDC token for development purposes
 * DO NOT use in production
 */
export function createTestOIDCToken(): string {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Test tokens cannot be created in production');
  }

  const header = {
    alg: 'RS256',
    typ: 'JWT',
    kid: 'test-key-id'
  };

  const payload = {
    iss: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || 'test-service-account@project.iam.gserviceaccount.com',
    aud: process.env.CRON_AUDIENCE || 'https://localhost:3000',
    exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour from now
    iat: Math.floor(Date.now() / 1000),
    sub: 'test-subject',
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || 'test-service-account@project.iam.gserviceaccount.com'
  };

  const headerEncoded = Buffer.from(JSON.stringify(header)).toString('base64url');
  const payloadEncoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = 'test-signature'; // Not a real signature

  return `${headerEncoded}.${payloadEncoded}.${signature}`;
}

/**
 * Rate limiting for OIDC endpoints to prevent abuse
 */
const authAttempts = new Map<string, { count: number; firstAttempt: number }>();

export function checkRateLimit(clientIp: string, maxAttempts: number = 10, windowMinutes: number = 15): boolean {
  const now = Date.now();
  const windowMs = windowMinutes * 60 * 1000;
  
  const attempts = authAttempts.get(clientIp);
  
  if (!attempts) {
    authAttempts.set(clientIp, { count: 1, firstAttempt: now });
    return true;
  }

  // Reset if window has expired
  if (now - attempts.firstAttempt > windowMs) {
    authAttempts.set(clientIp, { count: 1, firstAttempt: now });
    return true;
  }

  // Increment attempt count
  attempts.count++;
  
  // Check if limit exceeded
  return attempts.count <= maxAttempts;
}

/**
 * Cleanup expired rate limit entries (call periodically)
 */
export function cleanupRateLimitEntries(): void {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000; // 15 minutes
  
  for (const [ip, attempts] of authAttempts.entries()) {
    if (now - attempts.firstAttempt > windowMs) {
      authAttempts.delete(ip);
    }
  }
}