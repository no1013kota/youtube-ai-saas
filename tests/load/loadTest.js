/**
 * Load Testing Script - k6 performance testing for 100 concurrent users
 * Tests critical application endpoints and verifies performance thresholds
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { randomItem } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';

// Custom metrics
export const errorRate = new Rate('errors');
export const apiDuration = new Trend('api_duration');
export const pageLoadTime = new Trend('page_load_time');
export const databaseQueryTime = new Trend('database_query_time');
export const authAttempts = new Counter('auth_attempts');
export const rateLimitHits = new Counter('rate_limit_hits');

// Test configuration
export const options = {
  stages: [
    { duration: '1m', target: 10 },   // Warm up
    { duration: '2m', target: 30 },   // Ramp up  
    { duration: '3m', target: 50 },   // Moderate load
    { duration: '5m', target: 100 },  // Peak load (100 concurrent users)
    { duration: '3m', target: 80 },   // Sustained high load
    { duration: '2m', target: 40 },   // Scale down
    { duration: '1m', target: 0 },    // Cool down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],  // 95% requests under 2s
    http_req_failed: ['rate<0.01'],     // <1% failure rate
    errors: ['rate<0.05'],              // <5% error rate
    api_duration: ['p(95)<1000'],       // API calls under 1s
    page_load_time: ['p(95)<3000'],     // Page loads under 3s
  },
};

const BASE_URL = __ENV.BASE_URL || 'https://localhost:3000';
const API_BASE = `${BASE_URL}/api`;

// Test data
const testChannels = [
  'UC_x5XG1OV2P6uZZ5FSM9Ttw', // Google Developers
  'UCBJycsmduvYEL83R_U4JriQ', // MKBHD
  'UCJ24N4O0bP7LGLBDvye7oCA', // Matt D'Avella
  'UClgRkhTL3_hImCAmdLfDE4g', // Veritasium
  'UCsooa4yRKGN_zEE8iknghZA', // TED-Ed
];

const searchQueries = [
  'technology', 'programming', 'science', 'education', 'business',
  'music', 'gaming', 'cooking', 'travel', 'fitness', 'art', 'news'
];

const countries = ['US', 'GB', 'CA', 'AU', 'DE', 'FR', 'JP', 'IN'];
const categories = [1, 2, 10, 15, 17, 19, 20, 22, 23, 24, 25, 26, 27, 28];

/**
 * Setup function - runs once before the test
 */
export function setup() {
  console.log('Starting load test...');
  console.log(`Target: ${BASE_URL}`);
  
  // Health check
  const healthResponse = http.get(`${API_BASE}/health`);
  if (healthResponse.status !== 200) {
    throw new Error(`Health check failed: ${healthResponse.status}`);
  }
  
  return { startTime: Date.now() };
}

/**
 * Main test function - runs for each VU
 */
export default function(data) {
  // Simulate different user behaviors
  const userType = Math.random();
  
  if (userType < 0.4) {
    // 40% - Browse channels scenario
    browseChannelsScenario();
  } else if (userType < 0.7) {
    // 30% - Search and filter scenario
    searchAndFilterScenario();
  } else if (userType < 0.9) {
    // 20% - Channel details scenario
    channelDetailsScenario();
  } else {
    // 10% - Heavy user scenario (multiple operations)
    heavyUserScenario();
  }
  
  // Random sleep between 1-5 seconds to simulate realistic user behavior
  sleep(Math.random() * 4 + 1);
}

/**
 * Browse channels scenario - typical user browsing
 */
function browseChannelsScenario() {
  group('Browse Channels', () => {
    // Load homepage
    const startTime = Date.now();
    const homepageResponse = http.get(BASE_URL);
    const pageLoadDuration = Date.now() - startTime;
    
    pageLoadTime.add(pageLoadDuration);
    
    const homepageSuccess = check(homepageResponse, {
      'homepage status is 200': (r) => r.status === 200,
      'homepage loads in <3s': (r) => r.timings.duration < 3000,
      'homepage contains content': (r) => r.body.includes('YouTube') || r.body.includes('channel'),
    });
    
    if (!homepageSuccess) {
      errorRate.add(1);
    } else {
      errorRate.add(0);
    }

    sleep(1);

    // Get channels with basic pagination
    const channelsStart = Date.now();
    const channelsResponse = http.get(`${API_BASE}/channels?limit=20&sort=subscriber_count&order=desc`);
    const channelsDuration = Date.now() - channelsStart;
    
    apiDuration.add(channelsDuration);
    databaseQueryTime.add(channelsDuration);
    
    const channelsSuccess = check(channelsResponse, {
      'channels API status is 200': (r) => r.status === 200,
      'channels API responds in <1s': (r) => r.timings.duration < 1000,
      'channels API returns data': (r) => {
        try {
          const data = JSON.parse(r.body);
          return Array.isArray(data.channels) && data.channels.length > 0;
        } catch (e) {
          return false;
        }
      },
    });
    
    if (!channelsSuccess) {
      errorRate.add(1);
    } else {
      errorRate.add(0);
    }
  });
}

/**
 * Search and filter scenario - users searching for specific content
 */
function searchAndFilterScenario() {
  group('Search and Filter', () => {
    const query = randomItem(searchQueries);
    const country = randomItem(countries);
    const category = randomItem(categories);
    
    // Search channels
    const searchStart = Date.now();
    const searchResponse = http.get(`${API_BASE}/channels?q=${query}&limit=20`);
    const searchDuration = Date.now() - searchStart;
    
    apiDuration.add(searchDuration);
    databaseQueryTime.add(searchDuration);
    
    const searchSuccess = check(searchResponse, {
      'search status is 200': (r) => r.status === 200,
      'search responds in <1.5s': (r) => r.timings.duration < 1500,
      'search returns results': (r) => {
        try {
          const data = JSON.parse(r.body);
          return data.channels && data.channels.length >= 0;
        } catch (e) {
          return false;
        }
      },
    });
    
    if (!searchSuccess) {
      errorRate.add(1);
    } else {
      errorRate.add(0);
    }

    sleep(0.5);

    // Apply filters
    const filterStart = Date.now();
    const filterResponse = http.get(`${API_BASE}/channels?country=${country}&category=${category}&limit=20`);
    const filterDuration = Date.now() - filterStart;
    
    apiDuration.add(filterDuration);
    databaseQueryTime.add(filterDuration);
    
    const filterSuccess = check(filterResponse, {
      'filter status is 200': (r) => r.status === 200,
      'filter responds in <1s': (r) => r.timings.duration < 1000,
      'filter returns data': (r) => {
        try {
          const data = JSON.parse(r.body);
          return data.channels !== undefined;
        } catch (e) {
          return false;
        }
      },
    });
    
    if (!filterSuccess) {
      errorRate.add(1);
    } else {
      errorRate.add(0);
    }
  });
}

/**
 * Channel details scenario - users viewing specific channels
 */
function channelDetailsScenario() {
  group('Channel Details', () => {
    const channelId = randomItem(testChannels);
    
    // Get channel details
    const detailsStart = Date.now();
    const detailsResponse = http.get(`${API_BASE}/channels/${channelId}`);
    const detailsDuration = Date.now() - detailsStart;
    
    apiDuration.add(detailsDuration);
    databaseQueryTime.add(detailsDuration);
    
    const detailsSuccess = check(detailsResponse, {
      'channel details status is 200': (r) => r.status === 200,
      'channel details responds in <1s': (r) => r.timings.duration < 1000,
      'channel details returns data': (r) => {
        try {
          const data = JSON.parse(r.body);
          return data.channel && data.channel.id;
        } catch (e) {
          return false;
        }
      },
    });
    
    if (!detailsSuccess) {
      errorRate.add(1);
    } else {
      errorRate.add(0);
    }

    sleep(1);

    // Get channel videos
    const videosStart = Date.now();
    const videosResponse = http.get(`${API_BASE}/channels/${channelId}/videos?limit=20`);
    const videosDuration = Date.now() - videosStart;
    
    apiDuration.add(videosDuration);
    
    const videosSuccess = check(videosResponse, {
      'channel videos status is 200': (r) => r.status === 200,
      'channel videos responds in <1s': (r) => r.timings.duration < 1000,
      'channel videos returns data': (r) => {
        try {
          const data = JSON.parse(r.body);
          return data.videos !== undefined;
        } catch (e) {
          return false;
        }
      },
    });
    
    if (!videosSuccess) {
      errorRate.add(1);
    } else {
      errorRate.add(0);
    }
    
    sleep(0.5);

    // Get channel stats
    const statsStart = Date.now();
    const statsResponse = http.get(`${API_BASE}/channels/${channelId}/stats`);
    const statsDuration = Date.now() - statsStart;
    
    apiDuration.add(statsDuration);
    
    const statsSuccess = check(statsResponse, {
      'channel stats status is 200': (r) => r.status === 200,
      'channel stats responds in <0.5s': (r) => r.timings.duration < 500,
    });
    
    if (!statsSuccess) {
      errorRate.add(1);
    } else {
      errorRate.add(0);
    }
  });
}

/**
 * Heavy user scenario - power users doing multiple operations
 */
function heavyUserScenario() {
  group('Heavy User Operations', () => {
    // Multiple rapid requests
    const requests = [
      { name: 'trending channels', url: `${API_BASE}/channels?sort=subscriber_count&order=desc&limit=50` },
      { name: 'recent channels', url: `${API_BASE}/channels?sort=published_at&order=desc&limit=30` },
      { name: 'top videos', url: `${API_BASE}/videos?sort=view_count&order=desc&limit=20` },
      { name: 'tech search', url: `${API_BASE}/channels?q=technology&limit=40` },
      { name: 'US channels', url: `${API_BASE}/channels?country=US&limit=30` }
    ];
    
    requests.forEach(req => {
      const start = Date.now();
      const response = http.get(req.url);
      const duration = Date.now() - start;
      
      apiDuration.add(duration);
      databaseQueryTime.add(duration);
      
      const success = check(response, {
        [`${req.name} status is 200`]: (r) => r.status === 200,
        [`${req.name} responds in <1s`]: (r) => r.timings.duration < 1000,
      });
      
      if (!success) {
        errorRate.add(1);
      } else {
        errorRate.add(0);
      }
      
      sleep(0.2); // Short pause between requests
    });
  });
}

/**
 * Test rate limiting endpoints
 */
function testRateLimiting() {
  group('Rate Limiting Test', () => {
    // Test contact form rate limiting
    const contactPayload = JSON.stringify({
      name: 'Load Test User',
      email: 'loadtest@example.com',
      subject: 'Load Testing Contact Form',
      message: 'This is a load test message to verify rate limiting works correctly.'
    });
    
    const contactResponse = http.post(`${API_BASE}/contact`, contactPayload, {
      headers: { 'Content-Type': 'application/json' },
    });
    
    // Should either succeed (200) or hit rate limit (429)
    const contactSuccess = check(contactResponse, {
      'contact form responds appropriately': (r) => 
        r.status === 200 || r.status === 429,
      'rate limit headers present on 429': (r) => 
        r.status !== 429 || r.headers['X-RateLimit-Remaining'] !== undefined,
    });
    
    if (contactResponse.status === 429) {
      rateLimitHits.add(1);
    }
    
    if (!contactSuccess) {
      errorRate.add(1);
    } else {
      errorRate.add(0);
    }
  });
}

/**
 * Test authentication under load
 */
function testAuthentication() {
  group('Authentication Load Test', () => {
    authAttempts.add(1);
    
    // Mock authentication attempt
    const authPayload = JSON.stringify({
      email: `loadtest${Math.floor(Math.random() * 1000)}@example.com`,
      password: 'testpassword123'
    });
    
    const authResponse = http.post(`${API_BASE}/auth/signin`, authPayload, {
      headers: { 'Content-Type': 'application/json' },
    });
    
    // Auth should respond appropriately (success, failure, or rate limit)
    const authSuccess = check(authResponse, {
      'auth responds with valid status': (r) => 
        [200, 401, 429].includes(r.status),
      'auth responds in <2s': (r) => r.timings.duration < 2000,
    });
    
    if (!authSuccess) {
      errorRate.add(1);
    } else {
      errorRate.add(0);
    }
  });
}

/**
 * Teardown function - runs once after the test
 */
export function teardown(data) {
  console.log('Load test completed');
  console.log(`Test duration: ${(Date.now() - data.startTime) / 1000}s`);
  
  // Final health check
  const healthResponse = http.get(`${API_BASE}/health`);
  
  const finalCheck = check(healthResponse, {
    'system responsive after load test': (r) => r.status === 200,
    'health check responds quickly': (r) => r.timings.duration < 1000,
  });
  
  if (!finalCheck) {
    console.error('System not responsive after load test!');
    errorRate.add(1);
  }
  
  // Log final metrics summary
  console.log('Load test teardown completed');
}