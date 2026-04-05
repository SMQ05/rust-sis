#!/bin/bash

# SIS API Test Script
# Usage: ./test-api.sh [--suite=auth|admin|student|parent|syllabus|all] [--host=http://localhost:8080]

set -e

# Configuration
API_HOST="${API_HOST:-http://localhost:8080}"
API_BASE="$API_HOST/api/v1"
TEST_SUITE="${1:---suite=all}"
PASSED=0
FAILED=0

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test results
results=()

# Helper functions
print_header() {
    echo -e "\n${YELLOW}=====================================${NC}"
    echo -e "${YELLOW}  $1${NC}"
    echo -e "${YELLOW}=====================================${NC}\n"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

make_request() {
    local method=$1
    local endpoint=$2
    local data=$3
    local expected_status=$4
    local auth_header=${5:-""}
    
    local url="$API_BASE$endpoint"
    local curl_cmd="curl -s -o /tmp/response.json -w '%{http_code}'"
    
    if [ -n "$auth_header" ]; then
        curl_cmd="$curl_cmd -H 'Authorization: Bearer $auth_header'"
    fi
    
    if [ "$method" = "POST" ] || [ "$method" = "PUT" ]; then
        curl_cmd="$curl_cmd -H 'Content-Type: application/json' -d '$data'"
    fi
    
    curl_cmd="$curl_cmd -X $method $url"
    
    local status=$(eval $curl_cmd)
    
    if [ "$status" = "$expected_status" ]; then
        PASSED=$((PASSED + 1))
        print_success "$method $endpoint (HTTP $status)"
        return 0
    else
        FAILED=$((FAILED + 1))
        print_error "$method $endpoint (Expected: $expected_status, Got: $status)"
        if [ -f /tmp/response.json ]; then
            echo "  Response: $(cat /tmp/response.json | head -c 100)"
        fi
        return 1
    fi
}

# Test: Health Check
test_health() {
    print_header "Health Check"
    make_request "GET" "/health" "" "200"
}

# Test: Authentication
test_auth() {
    print_header "Authentication Tests"
    
    # Test login with invalid credentials
    make_request "POST" "/auth/login" '{"email":"invalid@test.com","password":"wrong"}' "401"
    
    # Note: Valid login test requires seeded test data
    # This would typically be done with a test database
}

# Test: Protected Routes
test_protected_routes() {
    print_header "Protected Routes Tests"
    
    # Test accessing protected route without token
    make_request "GET" "/student/dashboard" "" "401"
    make_request "GET" "/admin/dashboard" "" "401"
    make_request "GET" "/institute-owner/dashboard" "" "401"
}

# Test: SaaS Owner
test_saas() {
    print_header "SaaS Owner Tests"
    
    # These require authentication
    # make_request "GET" "/saas/audit-logs" "" "200" "$TOKEN"
    # make_request "GET" "/saas/system-health" "" "200" "$TOKEN"
    
    echo "Note: SaaS tests require valid authentication token"
}

# Test: Student Portal
test_student() {
    print_header "Student Portal Tests"
    
    # Test without auth
    make_request "GET" "/student/attendance" "" "401"
    make_request "GET" "/student/leaves" "" "401"
    make_request "GET" "/student/digital-id" "" "401"
    
    echo "Note: Student tests require valid student token"
}

# Test: Parent Portal
test_parent() {
    print_header "Parent Portal Tests"
    
    # Test without auth
    make_request "GET" "/parent/profile" "" "401"
    make_request "GET" "/parent/children" "" "401"
    make_request "GET" "/parent/fees" "" "401"
    
    echo "Note: Parent tests require valid parent token"
}

# Test: Admin Portal
test_admin() {
    print_header "Admin Portal Tests"
    
    # Test without auth
    make_request "GET" "/admin/dashboard" "" "401"
    make_request "GET" "/admin/staff" "" "401"
    make_request "GET" "/admin/analytics/dashboard" "" "401"
    
    echo "Note: Admin tests require valid admin token"
}

# Test: Syllabus System
test_syllabus() {
    print_header "Syllabus System Tests"
    
    # Test without auth
    make_request "GET" "/admin/syllabus/years" "" "401"
    make_request "GET" "/teacher/syllabus" "" "401"
    
    echo "Note: Syllabus tests require valid authentication"
}

# Test: Institute Owner
test_institute_owner() {
    print_header "Institute Owner Tests"
    
    # Test without auth
    make_request "GET" "/institute-owner/dashboard" "" "401"
    make_request "GET" "/institute-owner/approvals" "" "401"
    make_request "GET" "/institute-owner/emergency/status" "" "401"
    
    echo "Note: Institute Owner tests require valid owner token"
}

# Test: Multi-Campus Head
test_multi_campus() {
    print_header "Multi-Campus Head Tests"
    
    # Test without auth
    make_request "GET" "/multi-campus/dashboard" "" "401"
    make_request "GET" "/multi-campus/campuses" "" "401"
    
    echo "Note: Multi-Campus tests require valid token"
}

# Test: Performance
test_performance() {
    print_header "Performance Tests"
    
    echo "Testing response times..."
    
    # Test health endpoint 10 times
    local total_time=0
    for i in {1..10}; do
        local start_time=$(date +%s%N)
        curl -s "$API_BASE/health" > /dev/null
        local end_time=$(date +%s%N)
        local duration=$(( (end_time - start_time) / 1000000 ))
        total_time=$((total_time + duration))
    done
    
    local avg_time=$((total_time / 10))
    echo "Average response time for /health: ${avg_time}ms"
    
    if [ $avg_time -lt 100 ]; then
        print_success "Performance: Average < 100ms"
    else
        print_error "Performance: Average >= 100ms"
    fi
}

# Main execution
main() {
    print_header "SIS API Test Suite"
    echo "API Base: $API_BASE"
    echo "Test Suite: $TEST_SUITE"
    echo ""
    
    # Parse arguments
    case $TEST_SUITE in
        --suite=health)
            test_health
            ;;
        --suite=auth)
            test_health
            test_auth
            test_protected_routes
            ;;
        --suite=student)
            test_student
            ;;
        --suite=parent)
            test_parent
            ;;
        --suite=admin)
            test_admin
            ;;
        --suite=syllabus)
            test_syllabus
            ;;
        --suite=saas)
            test_saas
            ;;
        --suite=owner)
            test_institute_owner
            ;;
        --suite=multi-campus)
            test_multi_campus
            ;;
        --suite=performance)
            test_performance
            ;;
        --suite=all|*)
            test_health
            test_auth
            test_protected_routes
            test_student
            test_parent
            test_admin
            test_syllabus
            test_saas
            test_institute_owner
            test_multi_campus
            test_performance
            ;;
    esac
    
    # Print summary
    print_header "Test Summary"
    echo -e "Total Tests: $((PASSED + FAILED))"
    echo -e "${GREEN}Passed: $PASSED${NC}"
    echo -e "${RED}Failed: $FAILED${NC}"
    
    if [ $FAILED -eq 0 ]; then
        echo -e "\n${GREEN}All tests passed!${NC}"
        exit 0
    else
        echo -e "\n${RED}Some tests failed!${NC}"
        exit 1
    fi
}

main "$@"
