#!/bin/bash

# Comprehensive Endpoint Testing Script
BASE_URL="http://localhost:8787"
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🚀 Comprehensive API Endpoint Testing${NC}"
echo "======================================"

# Test counter
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Function to test endpoint
test_endpoint() {
    local method=$1
    local endpoint=$2
    local data=$3
    local headers=$4
    local expected_status=$5
    local test_name=$6
    
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    
    echo -e "\n${YELLOW}Test $TOTAL_TESTS: $test_name${NC}"
    echo "Testing: $method $endpoint"
    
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
    
    status=$(echo "$response" | tr -d '\n' | sed -e 's/.*HTTPSTATUS://')
    body=$(echo "$response" | sed -e 's/HTTPSTATUS:.*//g')
    
    if [ "$status" -eq "$expected_status" ]; then
        echo -e "✅ ${GREEN}PASS${NC} - Status: $status"
        PASSED_TESTS=$((PASSED_TESTS + 1))
        echo "Response: $(echo "$body" | head -c 100)..."
        echo "$body" # Return body for further processing
    else
        echo -e "❌ ${RED}FAIL${NC} - Status: $status (expected $expected_status)"
        FAILED_TESTS=$((FAILED_TESTS + 1))
        echo "Response: $body"
        echo "$body" # Return body even on failure
    fi
}

# =============================================================================
# PUBLIC API ENDPOINTS TESTING
# =============================================================================

echo -e "\n${BLUE}📁 TESTING PUBLIC API ENDPOINTS${NC}"
echo "================================="

# Test 1: Get workspaces
test_endpoint "GET" "/api/workspaces" "" "" 200 "Get all workspaces"

# Test 2: Get topics for a workspace
test_endpoint "GET" "/api/workspaces/javascript-fundamentals/topics" "" "" 200 "Get topics in workspace"

# Test 3: Get levels for a topic
test_endpoint "GET" "/api/topics/js-variables/levels" "" "" 200 "Get levels in topic"

# Test 4: Get evaluation content (English)
eval_response=$(test_endpoint "GET" "/api/evaluation/javascript-fundamentals/variables/beginner?lang=en" "" "" 200 "Get evaluation content (English)")

# Extract evaluation ID for later use
EVAL_ID=$(echo "$eval_response" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
echo "Extracted Evaluation ID: $EVAL_ID"

# Test 5: Get evaluation content (Spanish)
test_endpoint "GET" "/api/evaluation/javascript-fundamentals/variables/beginner?lang=es" "" "" 200 "Get evaluation content (Spanish)"

# Test 6: Submit evaluation (if we have valid ID)
if [ -n "$EVAL_ID" ] && [ "$EVAL_ID" != "" ]; then
    eval_data="{
        \"participantName\": \"Test User $(date +%s)\",
        \"evaluationId\": \"$EVAL_ID\",
        \"answers\": [
            {\"questionId\": \"q1\", \"selectedAnswer\": 1},
            {\"questionId\": \"q2\", \"selectedAnswer\": 1},
            {\"questionId\": \"q3\", \"selectedAnswer\": 3}
        ]
    }"
    test_endpoint "POST" "/api/evaluation/submit" "$eval_data" "" 200 "Submit evaluation answers"
else
    echo -e "⚠️  ${YELLOW}Skipping evaluation submission - no valid evaluation ID${NC}"
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi

# Test 7: Get scores
test_endpoint "GET" "/api/scores" "" "" 200 "Get all scores"

# Test 8: Get leaderboard
test_endpoint "GET" "/api/leaderboard" "" "" 200 "Get leaderboard"

# Test 9: Get scores with filtering
test_endpoint "GET" "/api/scores?workspace=javascript-fundamentals" "" "" 200 "Get scores with workspace filter"

# Test 10: Get leaderboard with filtering
test_endpoint "GET" "/api/leaderboard?language=en" "" "" 200 "Get leaderboard with language filter"

# =============================================================================
# ADMIN AUTHENTICATION TESTING
# =============================================================================

echo -e "\n${BLUE}🔐 TESTING ADMIN AUTHENTICATION${NC}"
echo "================================"

# Test 11: Admin login
login_response=$(test_endpoint "POST" "/admin/login" '{"username": "admin", "password": "password"}' "" 200 "Admin login")

# Extract token
TOKEN=$(echo "$login_response" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
if [ -n "$TOKEN" ] && [ "$TOKEN" != "" ]; then
    echo -e "✅ ${GREEN}Token extracted successfully${NC}"
    echo "Token: ${TOKEN:0:50}..."
else
    echo -e "❌ ${RED}Failed to extract token${NC}"
    echo "Cannot proceed with authenticated tests"
    exit 1
fi

# Test 12: Admin logout
test_endpoint "POST" "/admin/logout" "" "Authorization: Bearer $TOKEN" 200 "Admin logout"

# =============================================================================
# ADMIN USER MANAGEMENT TESTING
# =============================================================================

echo -e "\n${BLUE}👨‍💼 TESTING ADMIN USER MANAGEMENT${NC}"
echo "==================================="

# Test 13: Get admin profile
test_endpoint "GET" "/admin/profile" "" "Authorization: Bearer $TOKEN" 200 "Get admin profile"

# Test 14: List admin users
test_endpoint "GET" "/admin/users" "" "Authorization: Bearer $TOKEN" 200 "List admin users"

# Test 15: Create new admin user
new_admin_data='{"username": "testadmin_'$(date +%s)'", "password": "testpass123"}'
test_endpoint "POST" "/admin/users" "$new_admin_data" "Authorization: Bearer $TOKEN" 201 "Create new admin user"

# =============================================================================
# ADMIN WORKSPACE MANAGEMENT TESTING
# =============================================================================

echo -e "\n${BLUE}🏢 TESTING ADMIN WORKSPACE MANAGEMENT${NC}"
echo "======================================"

# Test 16: Get admin workspaces
test_endpoint "GET" "/admin/workspaces" "" "Authorization: Bearer $TOKEN" 200 "Get admin workspaces"

# Test 17: Create new workspace
workspace_id="test-workspace-$(date +%s)"
workspace_data="{\"id\": \"$workspace_id\", \"name\": \"Test Workspace\", \"description\": \"A test workspace created by automated testing\"}"
test_endpoint "POST" "/admin/workspaces" "$workspace_data" "Authorization: Bearer $TOKEN" 201 "Create new workspace"

# Test 18: Update workspace
update_workspace_data='{"name": "Updated Test Workspace", "description": "Updated description"}'
test_endpoint "PUT" "/admin/workspaces/$workspace_id" "$update_workspace_data" "Authorization: Bearer $TOKEN" 200 "Update workspace"

# =============================================================================
# ADMIN TOPIC MANAGEMENT TESTING
# =============================================================================

echo -e "\n${BLUE}📚 TESTING ADMIN TOPIC MANAGEMENT${NC}"
echo "=================================="

# Test 19: Get topics in workspace (admin view)
test_endpoint "GET" "/admin/workspaces/javascript-fundamentals/topics" "" "Authorization: Bearer $TOKEN" 200 "Get topics in workspace (admin)"

# Test 20: Create topic in workspace
topic_id="test-topic-$(date +%s)"
topic_data="{\"id\": \"$topic_id\", \"name\": \"test-topic\", \"title\": \"Test Topic\", \"questionSource\": \"database\"}"
test_endpoint "POST" "/admin/workspaces/$workspace_id/topics" "$topic_data" "Authorization: Bearer $TOKEN" 201 "Create topic in workspace"

# Test 21: Create topic (direct endpoint)
topic_id2="test-topic2-$(date +%s)"
topic_data2="{\"workspaceId\": \"$workspace_id\", \"id\": \"$topic_id2\", \"name\": \"test-topic2\", \"title\": \"Test Topic 2\"}"
test_endpoint "POST" "/admin/topics" "$topic_data2" "Authorization: Bearer $TOKEN" 201 "Create topic (direct)"

# Test 22: Update topic
update_topic_data='{"title": "Updated Test Topic", "questionSource": "custom", "customQuestions": "{\"questions\": []}"}'
test_endpoint "PUT" "/admin/topics/$topic_id" "$update_topic_data" "Authorization: Bearer $TOKEN" 200 "Update topic"

# =============================================================================
# ADMIN LEVEL MANAGEMENT TESTING
# =============================================================================

echo -e "\n${BLUE}📊 TESTING ADMIN LEVEL MANAGEMENT${NC}"
echo "=================================="

# Test 23: Get levels in topic (admin view)
test_endpoint "GET" "/admin/topics/js-variables/levels" "" "Authorization: Bearer $TOKEN" 200 "Get levels in topic (admin)"

# Test 24: Create level in topic
level_id="test-level-$(date +%s)"
level_data="{\"id\": \"$level_id\", \"name\": \"test-level\", \"orderIndex\": 1}"
test_endpoint "POST" "/admin/topics/$topic_id/levels" "$level_data" "Authorization: Bearer $TOKEN" 201 "Create level in topic"

# Test 25: Create level (direct endpoint)
level_id2="test-level2-$(date +%s)"
level_data2="{\"topicId\": \"$topic_id\", \"id\": \"$level_id2\", \"name\": \"test-level2\", \"orderIndex\": 2}"
test_endpoint "POST" "/admin/levels" "$level_data2" "Authorization: Bearer $TOKEN" 201 "Create level (direct)"

# Test 26: Update level
update_level_data='{"name": "updated-test-level", "orderIndex": 3}'
test_endpoint "PUT" "/admin/levels/$level_id" "$update_level_data" "Authorization: Bearer $TOKEN" 200 "Update level"

# =============================================================================
# CLEANUP AND DELETE TESTING
# =============================================================================

echo -e "\n${BLUE}🗑️  TESTING DELETE OPERATIONS${NC}"
echo "=============================="

# Test 27: Delete level
test_endpoint "DELETE" "/admin/levels/$level_id2" "" "Authorization: Bearer $TOKEN" 200 "Delete level"

# Test 28: Delete topic
test_endpoint "DELETE" "/admin/topics/$topic_id2" "" "Authorization: Bearer $TOKEN" 200 "Delete topic"

# Test 29: Delete workspace (this should cascade delete remaining topic and level)
test_endpoint "DELETE" "/admin/workspaces/$workspace_id" "" "Authorization: Bearer $TOKEN" 200 "Delete workspace"

# =============================================================================
# ERROR HANDLING TESTING
# =============================================================================

echo -e "\n${BLUE}🚫 TESTING ERROR HANDLING${NC}"
echo "=========================="

# Test 30: Invalid endpoint
test_endpoint "GET" "/api/nonexistent" "" "" 404 "Invalid endpoint (404)"

# Test 31: Unauthorized admin access
test_endpoint "GET" "/admin/workspaces" "" "" 401 "Unauthorized admin access"

# Test 32: Invalid evaluation submission
invalid_eval_data='{"participantName": "Test", "evaluationId": "invalid", "answers": []}'
test_endpoint "POST" "/api/evaluation/submit" "$invalid_eval_data" "" 400 "Invalid evaluation submission"

# Test 33: Invalid login
invalid_login='{"username": "invalid", "password": "invalid"}'
test_endpoint "POST" "/admin/login" "$invalid_login" "" 401 "Invalid login credentials"

# =============================================================================
# TEST SUMMARY
# =============================================================================

echo -e "\n${BLUE}📊 TEST SUMMARY${NC}"
echo "==============="
echo -e "Total Tests: ${BLUE}$TOTAL_TESTS${NC}"
echo -e "Passed: ${GREEN}$PASSED_TESTS${NC}"
echo -e "Failed: ${RED}$FAILED_TESTS${NC}"

if [ $FAILED_TESTS -eq 0 ]; then
    echo -e "\n🎉 ${GREEN}ALL TESTS PASSED!${NC}"
    echo -e "✅ Training Evaluation API is fully functional"
    exit 0
else
    echo -e "\n⚠️  ${YELLOW}Some tests failed${NC}"
    echo -e "❌ $FAILED_TESTS out of $TOTAL_TESTS tests failed"
    exit 1
fi