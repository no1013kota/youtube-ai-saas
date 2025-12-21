/**
 * Authentication Load Test Scenario
 * Tests authentication endpoints under load with rate limiting validation
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

export const authErrors = new Rate('auth_errors');
export const authDuration = new Trend('auth_duration');
export const rateLimitHits = new Counter('auth_rate_limit_hits');
export const successfulLogins = new Counter('successful_logins');

const API_BASE = __ENV.BASE_URL ? `${__ENV.BASE_URL}/api` : 'https://localhost:3000/api';

// Test users for authentication
const testUsers = [
  { email: 'user1@example.com', password: 'password123' },
  { email: 'user2@example.com', password: 'password456' },
  { email: 'user3@example.com', password: 'password789' },
  { email: 'testuser@example.com', password: 'testpass123' },
  { email: 'demo@example.com', password: 'demopassword' }
];

// Invalid credentials for testing failures
const invalidCredentials = [
  { email: 'invalid@example.com', password: 'wrongpassword' },
  { email: 'user1@example.com', password: 'wrongpass' },
  { email: 'nonexistent@test.com', password: 'password123' },
  { email: '', password: 'password' },
  { email: 'user@test.com', password: '' }
];

export function authenticationScenario() {
  group('Authentication Scenario', () => {
    
    // Test 1: Valid authentication attempts
    validAuthenticationTest();
    
    sleep(1);
    
    // Test 2: Invalid authentication attempts
    invalidAuthenticationTest();
    
    sleep(1);
    
    // Test 3: Rate limiting test
    rateLimitingTest();
    
    sleep(1);
    
    // Test 4: Concurrent login attempts
    concurrentLoginTest();
  });
}

function validAuthenticationTest() {
  group('Valid Authentication Test', () => {
    const user = testUsers[Math.floor(Math.random() * testUsers.length)];
    
    const payload = JSON.stringify({
      email: user.email,
      password: user.password
    });
    
    const start = Date.now();
    const response = http.post(`${API_BASE}/auth/signin`, payload, {
      headers: {
        'Content-Type': 'application/json',
      },
    });
    const duration = Date.now() - start;
    
    authDuration.add(duration);
    
    const success = check(response, {
      'valid auth status is 200 or 401': (r) => [200, 401].includes(r.status),
      'valid auth responds in <2s': (r) => r.timings.duration < 2000,
      'valid auth returns JSON': (r) => {
        try {
          JSON.parse(r.body);
          return true;
        } catch (e) {
          return false;
        }
      }
    });
    
    if (response.status === 200) {
      successfulLogins.add(1);
    }
    
    if (!success) {
      authErrors.add(1);
    } else {
      authErrors.add(0);
    }
  });
}

function invalidAuthenticationTest() {
  group('Invalid Authentication Test', () => {
    const invalidCreds = invalidCredentials[Math.floor(Math.random() * invalidCredentials.length)];
    
    const payload = JSON.stringify({
      email: invalidCreds.email,
      password: invalidCreds.password
    });
    
    const start = Date.now();
    const response = http.post(`${API_BASE}/auth/signin`, payload, {
      headers: {
        'Content-Type': 'application/json',
      },
    });
    const duration = Date.now() - start;
    
    authDuration.add(duration);
    
    const success = check(response, {
      'invalid auth status is 401 or 400': (r) => [400, 401].includes(r.status),
      'invalid auth responds in <2s': (r) => r.timings.duration < 2000,
      'invalid auth returns error message': (r) => {
        try {
          const data = JSON.parse(r.body);
          return data.error !== undefined || data.message !== undefined;
        } catch (e) {
          return false;
        }
      }
    });
    
    if (!success) {
      authErrors.add(1);
    } else {
      authErrors.add(0);
    }
  });
}

function rateLimitingTest() {
  group('Rate Limiting Test', () => {
    const testEmail = `ratetest${Date.now()}@example.com`;
    
    // Make multiple rapid requests to trigger rate limiting
    for (let i = 0; i < 8; i++) {
      const payload = JSON.stringify({
        email: testEmail,
        password: 'testpassword'
      });
      
      const start = Date.now();
      const response = http.post(`${API_BASE}/auth/signin`, payload, {
        headers: {
          'Content-Type': 'application/json',
        },
      });
      const duration = Date.now() - start;
      
      authDuration.add(duration);
      
      if (response.status === 429) {
        rateLimitHits.add(1);
        
        const rateLimitCheck = check(response, {
          'rate limit has proper headers': (r) => 
            r.headers['X-RateLimit-Limit'] !== undefined &&
            r.headers['X-RateLimit-Remaining'] !== undefined &&
            r.headers['X-RateLimit-Reset'] !== undefined,
          'rate limit responds quickly': (r) => r.timings.duration < 1000,
          'rate limit has proper error message': (r) => {
            try {
              const data = JSON.parse(r.body);
              return data.error && data.error.includes('rate limit');
            } catch (e) {
              return false;
            }
          }
        });
        
        if (!rateLimitCheck) {
          authErrors.add(1);
        } else {
          authErrors.add(0);
        }
        
        break; // Stop testing once rate limit is hit
      }
      
      const success = check(response, {
        [`rate limit attempt ${i + 1} has valid status`]: (r) => 
          [200, 401, 429].includes(r.status),
      });
      
      if (!success) {
        authErrors.add(1);
      } else {
        authErrors.add(0);
      }
      
      sleep(0.1); // Short delay between rapid requests
    }
  });
}

function concurrentLoginTest() {
  group('Concurrent Login Test', () => {
    // Simulate multiple users trying to log in simultaneously
    const user = testUsers[Math.floor(Math.random() * testUsers.length)];
    
    const requests = [];
    const numConcurrent = 3;
    
    // Prepare multiple requests
    for (let i = 0; i < numConcurrent; i++) {
      const payload = JSON.stringify({
        email: user.email,
        password: user.password
      });
      
      requests.push({
        method: 'POST',
        url: `${API_BASE}/auth/signin`,
        body: payload,
        params: {
          headers: {
            'Content-Type': 'application/json',
          },
        },
      });
    }
    
    // Execute requests concurrently
    const start = Date.now();
    const responses = http.batch(requests);
    const duration = Date.now() - start;
    
    authDuration.add(duration);
    
    // Check all responses
    let allSuccessful = true;
    responses.forEach((response, index) => {
      const success = check(response, {
        [`concurrent ${index + 1} status is valid`]: (r) => [200, 401, 429].includes(r.status),
        [`concurrent ${index + 1} responds in <3s`]: (r) => r.timings.duration < 3000,
      });
      
      if (response.status === 200) {
        successfulLogins.add(1);
      }
      
      if (!success) {
        allSuccessful = false;
      }
    });
    
    if (!allSuccessful) {
      authErrors.add(1);
    } else {
      authErrors.add(0);
    }
  });
}

function passwordResetTest() {
  group('Password Reset Test', () => {
    const email = testUsers[Math.floor(Math.random() * testUsers.length)].email;
    
    const payload = JSON.stringify({
      email: email
    });
    
    const start = Date.now();
    const response = http.post(`${API_BASE}/auth/password-reset`, payload, {
      headers: {
        'Content-Type': 'application/json',
      },
    });
    const duration = Date.now() - start;
    
    authDuration.add(duration);
    
    const success = check(response, {
      'password reset status is valid': (r) => [200, 400, 404, 429].includes(r.status),
      'password reset responds in <2s': (r) => r.timings.duration < 2000,
      'password reset returns response': (r) => r.body.length > 0
    });
    
    if (!success) {
      authErrors.add(1);
    } else {
      authErrors.add(0);
    }
  });
}

function signUpLoadTest() {
  group('Sign Up Load Test', () => {
    const randomEmail = `loadtest${Date.now()}_${Math.floor(Math.random() * 10000)}@example.com`;
    
    const payload = JSON.stringify({
      email: randomEmail,
      password: 'TestPassword123!',
      confirmPassword: 'TestPassword123!'
    });
    
    const start = Date.now();
    const response = http.post(`${API_BASE}/auth/signup`, payload, {
      headers: {
        'Content-Type': 'application/json',
      },
    });
    const duration = Date.now() - start;
    
    authDuration.add(duration);
    
    const success = check(response, {
      'signup status is valid': (r) => [200, 201, 400, 409, 429].includes(r.status),
      'signup responds in <3s': (r) => r.timings.duration < 3000,
      'signup handles duplicate emails': (r) => {
        if (r.status === 409) {
          try {
            const data = JSON.parse(r.body);
            return data.error && data.error.includes('already exists');
          } catch (e) {
            return false;
          }
        }
        return true;
      }
    });
    
    if (!success) {
      authErrors.add(1);
    } else {
      authErrors.add(0);
    }
  });
}

// Export for use in other test files
export default {
  authenticationScenario,
  validAuthenticationTest,
  invalidAuthenticationTest,
  rateLimitingTest,
  concurrentLoginTest,
  passwordResetTest,
  signUpLoadTest
};