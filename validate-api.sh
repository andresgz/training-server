#!/bin/bash

# API Validation Script for Training Evaluation API
# This script tests all major endpoints to ensure they're working correctly

BASE_URL="http://localhost:8787"
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "🚀 Starting API Validation Tests..."
echo "Base URL: $BASE_URL"
echo "=================================="

# Function to test an endpoint
test_endpoint() {
    local method=$1
    local endpoint=$2
    local data=$3
    local headers=$4
    local expected_status=$5
    
    echo -e "\n🔍 Testing: ${YELLOW}$method $endpoint${NC}"
    
    if [ -n "$data" ]; then
        if [ -n "$headers" ]; then
            response=$(curl -s -w "HTTPSTATUS:%{http_code}" -X "$method" "$BASE_URL$endpoint" \
                -H "Content-Type: application/json" \
                -H "$headers" \
                -d "$data")
        else
            response=$(curl -s -w "HTTPSTATUS:%{http_code}" -X "$method" "$BASE_URL$endpoint" \
                -H "Content-Type: application/json" \
                -d "$data")
        fi
    else
        if [ -n "$headers" ]; then
            response=$(curl -s -w "HTTPSTATUS:%{http_code}" -X "$method" "$BASE_URL$endpoint" \
                -H "$headers")
        else
            response=$(curl -s -w "HTTPSTATUS:%{http_code}" -X "$method" "$BASE_URL$endpoint")
        fi
    fi
    
    # Extract status code
    status=$(echo "$response" | tr -d '\n' | sed -e 's/.*HTTPSTATUS://')
    body=$(echo "$response" | sed -e 's/HTTPSTATUS:.*//g')
    
    # Check status
    if [ "$status" -eq "$expected_status" ]; then
        echo -e "✅ ${GREEN}Status: $status${NC}"
        echo "Response: $(echo "$body" | head -c 200)..."
    else
        echo -e "❌ ${RED}Status: $status (expected $expected_status)${NC}"
        echo "Response: $body"
    fi
}

# Test 1: Get workspaces
test_endpoint "GET" "/api/workspaces" "" "" 200

# Test 2: Get topics for a workspace
test_endpoint "GET" "/api/workspaces/javascript-fundamentals/topics" "" "" 200

# Test 3: Get levels for a topic
test_endpoint "GET" "/api/topics/js-variables/levels" "" "" 200

# Test 4: Get evaluation content (English)
test_endpoint "GET" "/api/evaluation/javascript-fundamentals/variables/beginner?lang=en" "" "" 200

# Test 5: Get evaluation content (Spanish)
test_endpoint "GET" "/api/evaluation/javascript-fundamentals/variables/beginner?lang=es" "" "" 200

# Test 6: Get scores
test_endpoint "GET" "/api/scores" "" "" 200

# Test 7: Get leaderboard
test_endpoint "GET" "/api/leaderboard" "" "" 200

# Test 8: Admin login
echo -e "\n🔐 Testing Admin Authentication..."
login_data='{"username": "admin", "password": "password"}'
login_response=$(curl -s -w "HTTPSTATUS:%{http_code}" -X POST "$BASE_URL/admin/login" \
    -H "Content-Type: application/json" \
    -d "$login_data")

login_status=$(echo "$login_response" | tr -d '\n' | sed -e 's/.*HTTPSTATUS://')
login_body=$(echo "$login_response" | sed -e 's/HTTPSTATUS:.*//g')

if [ "$login_status" -eq 200 ]; then
    echo -e "✅ ${GREEN}Admin Login: Success${NC}"
    # Extract token (assuming jq is available, fallback to basic parsing)
    if command -v jq &> /dev/null; then
        token=$(echo "$login_body" | jq -r '.token')
    else
        # Basic token extraction without jq
        token=$(echo "$login_body" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    fi
    
    if [ -n "$token" ] && [ "$token" != "null" ]; then
        echo "Token extracted successfully"
        
        # Test 9: Admin get workspaces
        test_endpoint "GET" "/admin/workspaces" "" "Authorization: Bearer $token" 200
        
        # Test 10: Admin get profile
        test_endpoint "GET" "/admin/profile" "" "Authorization: Bearer $token" 200
        
    else
        echo -e "❌ ${RED}Could not extract token from login response${NC}"
    fi
else
    echo -e "❌ ${RED}Admin Login Failed: Status $login_status${NC}"
    echo "Response: $login_body"
fi

# Test 11: Submit evaluation
echo -e "\n📝 Testing Evaluation Submission..."
eval_data='{
    "participantName": "API Test User",
    "evaluationId": "javascript-fundamentals-variables-beginner-en",
    "answers": [
        {"questionId": "q1", "selectedAnswer": 1},
        {"questionId": "q2", "selectedAnswer": 1},
        {"questionId": "q3", "selectedAnswer": 3}
    ]
}'
test_endpoint "POST" "/api/evaluation/submit" "$eval_data" "" 200

# Test 12: Invalid endpoints (should return 404)
echo -e "\n🚫 Testing Invalid Endpoints..."
test_endpoint "GET" "/api/nonexistent" "" "" 404
test_endpoint "GET" "/admin/unauthorized" "" "" 401

echo -e "\n=================================="
echo -e "🎉 ${GREEN}API Validation Complete!${NC}"
echo -e "Check the results above for any failures."