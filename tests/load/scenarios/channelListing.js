/**
 * Channel Listing Load Test Scenario
 * Focused testing of channel listing endpoints under various loads
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { randomItem } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';

export const channelListingErrors = new Rate('channel_listing_errors');
export const channelListingDuration = new Trend('channel_listing_duration');

const API_BASE = __ENV.BASE_URL ? `${__ENV.BASE_URL}/api` : 'https://localhost:3000/api';

// Test data for channel listing
const sortOptions = ['subscriber_count', 'view_count', 'video_count', 'published_at'];
const orderOptions = ['asc', 'desc'];
const countries = ['US', 'GB', 'CA', 'AU', 'DE', 'FR', 'JP', 'IN', 'BR', 'MX'];
const categories = [1, 2, 10, 15, 17, 19, 20, 22, 23, 24, 25, 26, 27, 28];
const pageSize = [10, 20, 50, 100];

export function channelListingScenario() {
  group('Channel Listing Scenario', () => {
    
    // Test 1: Basic channel listing
    basicChannelListing();
    
    sleep(0.5);
    
    // Test 2: Pagination stress test
    paginationStressTest();
    
    sleep(0.5);
    
    // Test 3: Complex filtering
    complexFilteringTest();
    
    sleep(0.5);
    
    // Test 4: Sorting performance
    sortingPerformanceTest();
  });
}

function basicChannelListing() {
  group('Basic Channel Listing', () => {
    const start = Date.now();
    const response = http.get(`${API_BASE}/channels?limit=20`);
    const duration = Date.now() - start;
    
    channelListingDuration.add(duration);
    
    const success = check(response, {
      'basic listing status is 200': (r) => r.status === 200,
      'basic listing responds in <800ms': (r) => r.timings.duration < 800,
      'basic listing returns valid data': (r) => {
        try {
          const data = JSON.parse(r.body);
          return data.channels && Array.isArray(data.channels);
        } catch (e) {
          return false;
        }
      },
      'basic listing has pagination info': (r) => {
        try {
          const data = JSON.parse(r.body);
          return data.pagination !== undefined;
        } catch (e) {
          return false;
        }
      }
    });
    
    if (!success) {
      channelListingErrors.add(1);
    } else {
      channelListingErrors.add(0);
    }
  });
}

function paginationStressTest() {
  group('Pagination Stress Test', () => {
    // Test different page sizes
    const testPageSize = randomItem(pageSize);
    const pages = Math.min(Math.floor(Math.random() * 5) + 1, 3); // Test up to 3 pages
    
    for (let page = 1; page <= pages; page++) {
      const start = Date.now();
      const response = http.get(`${API_BASE}/channels?limit=${testPageSize}&page=${page}`);
      const duration = Date.now() - start;
      
      channelListingDuration.add(duration);
      
      const success = check(response, {
        [`pagination page ${page} status is 200`]: (r) => r.status === 200,
        [`pagination page ${page} responds in <1s`]: (r) => r.timings.duration < 1000,
        [`pagination page ${page} respects limit`]: (r) => {
          try {
            const data = JSON.parse(r.body);
            return data.channels.length <= testPageSize;
          } catch (e) {
            return false;
          }
        }
      });
      
      if (!success) {
        channelListingErrors.add(1);
      } else {
        channelListingErrors.add(0);
      }
      
      sleep(0.1); // Small delay between pagination requests
    }
  });
}

function complexFilteringTest() {
  group('Complex Filtering Test', () => {
    // Build complex filter combinations
    const filters = [];
    
    // Add random filters
    if (Math.random() > 0.5) {
      filters.push(`country=${randomItem(countries)}`);
    }
    
    if (Math.random() > 0.5) {
      filters.push(`category=${randomItem(categories)}`);
    }
    
    if (Math.random() > 0.7) {
      const minSubs = Math.floor(Math.random() * 1000000);
      const maxSubs = minSubs + Math.floor(Math.random() * 5000000);
      filters.push(`min_subscribers=${minSubs}&max_subscribers=${maxSubs}`);
    }
    
    if (Math.random() > 0.8) {
      const minVideos = Math.floor(Math.random() * 100);
      const maxVideos = minVideos + Math.floor(Math.random() * 500);
      filters.push(`min_videos=${minVideos}&max_videos=${maxVideos}`);
    }
    
    // Add sorting
    const sort = randomItem(sortOptions);
    const order = randomItem(orderOptions);
    filters.push(`sort=${sort}&order=${order}`);
    
    const queryString = filters.join('&');
    const url = `${API_BASE}/channels?${queryString}&limit=20`;
    
    const start = Date.now();
    const response = http.get(url);
    const duration = Date.now() - start;
    
    channelListingDuration.add(duration);
    
    const success = check(response, {
      'complex filter status is 200': (r) => r.status === 200,
      'complex filter responds in <1.5s': (r) => r.timings.duration < 1500,
      'complex filter returns data': (r) => {
        try {
          const data = JSON.parse(r.body);
          return data.channels !== undefined;
        } catch (e) {
          return false;
        }
      }
    });
    
    if (!success) {
      channelListingErrors.add(1);
      console.log(`Complex filter failed: ${url}`);
    } else {
      channelListingErrors.add(0);
    }
  });
}

function sortingPerformanceTest() {
  group('Sorting Performance Test', () => {
    // Test all sorting options
    sortOptions.forEach(sortBy => {
      orderOptions.forEach(order => {
        const start = Date.now();
        const response = http.get(`${API_BASE}/channels?sort=${sortBy}&order=${order}&limit=50`);
        const duration = Date.now() - start;
        
        channelListingDuration.add(duration);
        
        const success = check(response, {
          [`sort ${sortBy} ${order} status is 200`]: (r) => r.status === 200,
          [`sort ${sortBy} ${order} responds in <1s`]: (r) => r.timings.duration < 1000,
          [`sort ${sortBy} ${order} maintains order`]: (r) => {
            try {
              const data = JSON.parse(r.body);
              if (data.channels.length < 2) return true;
              
              // Basic ordering check for first two items
              const first = data.channels[0];
              const second = data.channels[1];
              
              if (sortBy === 'subscriber_count') {
                return order === 'desc' ? 
                  (first.metrics?.subscriber_count || 0) >= (second.metrics?.subscriber_count || 0) :
                  (first.metrics?.subscriber_count || 0) <= (second.metrics?.subscriber_count || 0);
              }
              
              return true; // Skip complex validation for other sorts in load test
            } catch (e) {
              return false;
            }
          }
        });
        
        if (!success) {
          channelListingErrors.add(1);
        } else {
          channelListingErrors.add(0);
        }
        
        sleep(0.1);
      });
    });
  });
}

// Export for use in other test files
export default {
  channelListingScenario,
  basicChannelListing,
  paginationStressTest,
  complexFilteringTest,
  sortingPerformanceTest
};