#!/bin/bash

# Complete API Test Script for Training Evaluation API
BASE_URL="http://localhost:8787"
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "🚀 Starting Complete API Tests..."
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
        echo "$body" # Return full body for parsing
    else
        echo -e "❌ ${RED}Status: $status (expected $expected_status)${NC}"
        echo "Response: $body"
        echo "$body" # Return full body even on error
    fi
}

# Test 1: Get workspaces
echo -e "\n📁 Testing Workspace Discovery..."
test_endpoint "GET" "/api/workspaces" "" "" 200

# Test 2: Get topics for a workspace
test_endpoint "GET" "/api/workspaces/javascript-fundamentals/topics" "" "" 200

# Test 3: Get levels for a topic
test_endpoint "GET" "/api/topics/js-variables/levels" "" "" 200

# Test 4: Get evaluation content (English) and extract evaluation ID
echo -e "\n📚 Testing Evaluation Content..."
eval_response=$(test_endpoint "GET" "/api/evaluation/javascript-fundamentals/variables/beginner?lang=en" "" "" 200)

# Extract evaluation ID from response
if command -v jq &> /dev/null; then
    evaluation_id=$(echo "$eval_response" | jq -r '.data.id // empty')
else
    # Basic extraction without jq
    evaluation_id=$(echo "$eval_response" | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
fi

echo "Extracted Evaluation ID: $evaluation_id"

# Test 5: Get evaluation content (Spanish)
test_endpoint "GET" "/api/evaluation/javascript-fundamentals/variables/beginner?lang=es" "" "" 200

# Test 6: Get scores
echo -e "\n🏆 Testing Scoring System..."
test_endpoint "GET" "/api/scores" "" "" 200

# Test 7: Get leaderboard
test_endpoint "GET" "/api/leaderboard" "" "" 200

# Test 8: Admin login
echo -e "\n🔐 Testing Admin Authentication..."
login_data='{"username": "admin", "password": "password"}'
login_response=$(test_endpoint "POST" "/admin/login" "$login_data" "" 200)

# Extract token
if command -v jq &> /dev/null; then
    token=$(echo "$login_response" | jq -r '.token // empty')
else
    # Basic token extraction without jq
    token=$(echo "$login_response" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
fi

if [ -n "$token" ] && [ "$token" != "null" ] && [ "$token" != "" ]; then
    echo -e "✅ ${GREEN}Token extracted successfully${NC}"
    
    # Test 9: Admin get workspaces
    echo -e "\n👨‍💼 Testing Admin Endpoints..."
    test_endpoint "GET" "/admin/workspaces" "" "Authorization: Bearer $token" 200
    
    # Test 10: Admin get profile
    test_endpoint "GET" "/admin/profile" "" "Authorization: Bearer $token" 200
    
else
    echo -e "❌ ${RED}Could not extract token from login response${NC}"
    echo "Login response: $login_response"
fi

# Test 11: Submit evaluation (with proper evaluation ID)
if [ -n "$evaluation_id" ] && [ "$evaluation_id" != "null" ] && [ "$evaluation_id" != "" ]; then
    echo -e "\n📝 Testing Evaluation Submission..."
    eval_data="{
        \"participantName\": \"API Test User\",
        \"evaluationId\": \"$evaluation_id\",
        \"answers\": [
            {\"questionId\": \"q1\", \"selectedAnswer\": 1},
            {\"questionId\": \"q2\", \"selectedAnswer\": 1},
            {\"questionId\": \"q3\", \"selectedAnswer\": 3}
        ]
    }"
    test_endpoint "POST" "/api/evaluation/submit" "$eval_data" "" 200
else
    echo -e "❌ ${RED}Cannot test evaluation submission - no evaluation ID${NC}"
fi

# Test 12: Get updated scores after submission
echo -e "\n📊 Testing Updated Scores..."
test_endpoint "GET" "/api/scores?participantName=API Test User" "" "" 200

# Test 13: Get updated leaderboard
test_endpoint "GET" "/api/leaderboard" "" "" 200

# Test 14: Invalid endpoints (should return 404/401)
echo -e "\n🚫 Testing Error Handling..."
test_endpoint "GET" "/api/nonexistent" "" "" 404
test_endpoint "GET" "/admin/unauthorized" "" "" 401

# Test 15: Invalid evaluation submission
echo -e "\n❌ Testing Invalid Requests..."
invalid_eval_data='{"participantName": "Test", "evaluationId": "invalid", "answers": []}'
test_endpoint "POST" "/api/evaluation/submit" "$invalid_eval_data" "" 400

echo -e "\n=================================="
echo -e "🎉 ${GREEN}Complete API Test Suite Finished!${NC}"
echo -e "Review the results above for any failures."