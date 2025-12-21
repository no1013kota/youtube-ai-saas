#!/bin/bash

# Performance Audit Script
# Runs comprehensive performance tests and generates audit report

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
BASE_URL=${BASE_URL:-"http://localhost:3000"}
REPORT_DIR="./reports/performance"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
REPORT_FILE="$REPORT_DIR/performance_audit_$TIMESTAMP.md"

echo -e "${BLUE}=== YouTube AI SaaS Performance Audit ===${NC}"
echo -e "Timestamp: $(date)"
echo -e "Target URL: $BASE_URL"
echo ""

# Create report directory
mkdir -p "$REPORT_DIR"

# Initialize report
cat > "$REPORT_FILE" << EOF
# Performance Audit Report

**Date**: $(date)  
**Target**: $BASE_URL  
**Audit Version**: 1.0  

## Executive Summary

EOF

echo -e "${YELLOW}Creating performance audit report...${NC}"

# Function to log to both console and report
log_both() {
    echo -e "$1"
    echo -e "$1" >> "$REPORT_FILE"
}

# Function to run a test and capture results
run_test() {
    local test_name="$1"
    local test_command="$2"
    local success_criteria="$3"
    
    echo -e "${BLUE}Running: $test_name${NC}"
    
    if eval "$test_command"; then
        echo -e "${GREEN}✓ $test_name PASSED${NC}"
        echo "✅ **$test_name**: PASSED - $success_criteria" >> "$REPORT_FILE"
        return 0
    else
        echo -e "${RED}✗ $test_name FAILED${NC}"
        echo "❌ **$test_name**: FAILED - $success_criteria" >> "$REPORT_FILE"
        return 1
    fi
}

# Health Check
echo -e "\n## 🏥 Health Check\n" >> "$REPORT_FILE"
echo -e "${YELLOW}1. Health Check${NC}"

health_check() {
    response=$(curl -s -w "%{http_code}:%{time_total}" "$BASE_URL/api/health" || echo "000:999")
    http_code=$(echo "$response" | cut -d':' -f1)
    time_total=$(echo "$response" | cut -d':' -f2)
    
    if [ "$http_code" = "200" ] && [ "$(echo "$time_total < 1" | bc -l)" = "1" ]; then
        echo "Health check: HTTP $http_code in ${time_total}s" >> "$REPORT_FILE"
        return 0
    else
        echo "Health check failed: HTTP $http_code in ${time_total}s" >> "$REPORT_FILE"
        return 1
    fi
}

run_test "Health Check" "health_check" "Service responds with 200 in <1s"

# Database Connection Test
echo -e "\n## 💾 Database Performance\n" >> "$REPORT_FILE"
echo -e "${YELLOW}2. Database Connection Test${NC}"

db_test() {
    response=$(curl -s -w "%{http_code}:%{time_total}" "$BASE_URL/api/channels?limit=1" || echo "000:999")
    http_code=$(echo "$response" | cut -d':' -f1)
    time_total=$(echo "$response" | cut -d':' -f2)
    
    if [ "$http_code" = "200" ] && [ "$(echo "$time_total < 0.5" | bc -l)" = "1" ]; then
        echo "Database query: HTTP $http_code in ${time_total}s" >> "$REPORT_FILE"
        return 0
    else
        echo "Database query failed: HTTP $http_code in ${time_total}s" >> "$REPORT_FILE"
        return 1
    fi
}

run_test "Database Connection" "db_test" "Database query responds in <0.5s"

# API Endpoint Performance
echo -e "\n## 🚀 API Endpoint Performance\n" >> "$REPORT_FILE"
echo -e "${YELLOW}3. API Endpoint Performance${NC}"

# Test critical endpoints
endpoints=(
    "/api/channels:1.0"
    "/api/channels?limit=20:1.0"
    "/api/channels?country=US&limit=10:1.5"
    "/api/health:0.5"
)

total_endpoints=0
passed_endpoints=0

for endpoint_config in "${endpoints[@]}"; do
    endpoint=$(echo "$endpoint_config" | cut -d':' -f1)
    max_time=$(echo "$endpoint_config" | cut -d':' -f2)
    
    total_endpoints=$((total_endpoints + 1))
    
    test_endpoint() {
        response=$(curl -s -w "%{http_code}:%{time_total}" "$BASE_URL$endpoint" || echo "000:999")
        http_code=$(echo "$response" | cut -d':' -f1)
        time_total=$(echo "$response" | cut -d':' -f2)
        
        if [ "$http_code" = "200" ] && [ "$(echo "$time_total < $max_time" | bc -l)" = "1" ]; then
            echo "- $endpoint: HTTP $http_code in ${time_total}s (target: <${max_time}s)" >> "$REPORT_FILE"
            return 0
        else
            echo "- $endpoint: HTTP $http_code in ${time_total}s (target: <${max_time}s) ❌" >> "$REPORT_FILE"
            return 1
        fi
    }
    
    if run_test "Endpoint $endpoint" "test_endpoint" "Responds in <${max_time}s"; then
        passed_endpoints=$((passed_endpoints + 1))
    fi
done

# Rate Limiting Test
echo -e "\n## 🛡️ Rate Limiting\n" >> "$REPORT_FILE"
echo -e "${YELLOW}4. Rate Limiting Test${NC}"

rate_limit_test() {
    echo "Testing rate limiting on contact form..." >> "$REPORT_FILE"
    
    # Make 12 rapid requests to trigger rate limiting
    for i in {1..12}; do
        response=$(curl -s -X POST "$BASE_URL/api/contact" \
            -H "Content-Type: application/json" \
            -d '{"name":"Test","email":"test@example.com","subject":"Test","message":"Test"}' \
            -w "%{http_code}" -o /dev/null || echo "000")
        
        if [ "$response" = "429" ]; then
            echo "- Rate limiting triggered after $i requests ✅" >> "$REPORT_FILE"
            return 0
        fi
    done
    
    echo "- Rate limiting not triggered after 12 requests ❌" >> "$REPORT_FILE"
    return 1
}

run_test "Rate Limiting" "rate_limit_test" "Rate limiting triggers appropriately"

# Load Test (if k6 is available)
echo -e "\n## 📊 Load Testing\n" >> "$REPORT_FILE"
echo -e "${YELLOW}5. Load Testing${NC}"

if command -v k6 &> /dev/null; then
    echo -e "${GREEN}k6 found, running load test...${NC}"
    
    # Create minimal load test
    cat > "/tmp/quick_load_test.js" << 'EOF'
import http from 'k6/http';
import { check } from 'k6';

export let options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '1m', target: 20 },
    { duration: '30s', target: 0 },
  ],
};

export default function () {
  let response = http.get(__ENV.BASE_URL + '/api/health');
  check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 2s': (r) => r.timings.duration < 2000,
  });
}
EOF

    # Run load test and capture results
    if k6 run "/tmp/quick_load_test.js" --env BASE_URL="$BASE_URL" > "/tmp/k6_results.txt" 2>&1; then
        echo "✅ **Load Test**: PASSED" >> "$REPORT_FILE"
        echo -e "${GREEN}✓ Load Test PASSED${NC}"
        
        # Extract key metrics
        if grep -q "http_req_duration" "/tmp/k6_results.txt"; then
            echo "\n### Load Test Results\n" >> "$REPORT_FILE"
            grep -E "(checks|http_req_duration|http_req_failed)" "/tmp/k6_results.txt" | \
                sed 's/^/    /' >> "$REPORT_FILE"
        fi
    else
        echo "❌ **Load Test**: FAILED" >> "$REPORT_FILE"
        echo -e "${RED}✗ Load Test FAILED${NC}"
    fi
    
    rm -f "/tmp/quick_load_test.js" "/tmp/k6_results.txt"
else
    echo -e "${YELLOW}k6 not found, skipping load test${NC}"
    echo "⚠️ **Load Test**: SKIPPED - k6 not available" >> "$REPORT_FILE"
fi

# Security Headers Test
echo -e "\n## 🔒 Security Headers\n" >> "$REPORT_FILE"
echo -e "${YELLOW}6. Security Headers Test${NC}"

security_test() {
    headers=$(curl -s -I "$BASE_URL" || echo "")
    
    echo "Checking security headers:" >> "$REPORT_FILE"
    
    # Check for important security headers
    security_score=0
    total_checks=5
    
    if echo "$headers" | grep -qi "x-frame-options"; then
        echo "- ✅ X-Frame-Options header present" >> "$REPORT_FILE"
        security_score=$((security_score + 1))
    else
        echo "- ❌ X-Frame-Options header missing" >> "$REPORT_FILE"
    fi
    
    if echo "$headers" | grep -qi "x-content-type-options"; then
        echo "- ✅ X-Content-Type-Options header present" >> "$REPORT_FILE"
        security_score=$((security_score + 1))
    else
        echo "- ❌ X-Content-Type-Options header missing" >> "$REPORT_FILE"
    fi
    
    if echo "$headers" | grep -qi "strict-transport-security"; then
        echo "- ✅ Strict-Transport-Security header present" >> "$REPORT_FILE"
        security_score=$((security_score + 1))
    else
        echo "- ❌ Strict-Transport-Security header missing" >> "$REPORT_FILE"
    fi
    
    if echo "$headers" | grep -qi "x-xss-protection"; then
        echo "- ✅ X-XSS-Protection header present" >> "$REPORT_FILE"
        security_score=$((security_score + 1))
    else
        echo "- ❌ X-XSS-Protection header missing" >> "$REPORT_FILE"
    fi
    
    if echo "$headers" | grep -qi "content-security-policy"; then
        echo "- ✅ Content-Security-Policy header present" >> "$REPORT_FILE"
        security_score=$((security_score + 1))
    else
        echo "- ❌ Content-Security-Policy header missing" >> "$REPORT_FILE"
    fi
    
    echo "\nSecurity Score: $security_score/$total_checks" >> "$REPORT_FILE"
    
    # Pass if at least 3/5 headers are present
    [ $security_score -ge 3 ]
}

run_test "Security Headers" "security_test" "At least 3/5 security headers present"

# Generate Summary
echo -e "\n## 📋 Summary\n" >> "$REPORT_FILE"

# Calculate overall score
total_tests=6
passed_tests=0

# Count passed tests from the report
passed_tests=$(grep -c "✅" "$REPORT_FILE" || echo "0")

percentage=$((passed_tests * 100 / total_tests))

echo "### Overall Performance Score: $passed_tests/$total_tests ($percentage%)" >> "$REPORT_FILE"
echo "" >> "$REPORT_FILE"

if [ $percentage -ge 80 ]; then
    echo "🎉 **OVERALL STATUS**: EXCELLENT - Ready for production" >> "$REPORT_FILE"
    echo -e "${GREEN}🎉 OVERALL STATUS: EXCELLENT${NC}"
elif [ $percentage -ge 60 ]; then
    echo "⚠️ **OVERALL STATUS**: GOOD - Minor issues to address" >> "$REPORT_FILE"
    echo -e "${YELLOW}⚠️ OVERALL STATUS: GOOD${NC}"
else
    echo "🚨 **OVERALL STATUS**: NEEDS IMPROVEMENT - Address critical issues" >> "$REPORT_FILE"
    echo -e "${RED}🚨 OVERALL STATUS: NEEDS IMPROVEMENT${NC}"
fi

# Add recommendations
echo -e "\n### Recommendations\n" >> "$REPORT_FILE"

if [ $percentage -lt 100 ]; then
    echo "1. Address all failed checks above" >> "$REPORT_FILE"
    echo "2. Re-run audit after fixes" >> "$REPORT_FILE"
fi

echo "3. Monitor performance metrics in production" >> "$REPORT_FILE"
echo "4. Set up automated performance testing in CI/CD" >> "$REPORT_FILE"
echo "5. Consider implementing additional caching strategies" >> "$REPORT_FILE"

# Final output
echo ""
echo -e "${BLUE}=== Audit Complete ===${NC}"
echo -e "Report generated: ${GREEN}$REPORT_FILE${NC}"
echo -e "Overall score: ${GREEN}$passed_tests/$total_tests ($percentage%)${NC}"
echo ""

# Open report if on macOS
if [[ "$OSTYPE" == "darwin"* ]]; then
    echo -e "${YELLOW}Opening report...${NC}"
    open "$REPORT_FILE" 2>/dev/null || echo "Report saved to $REPORT_FILE"
else
    echo -e "View report: ${GREEN}cat $REPORT_FILE${NC}"
fi

exit 0