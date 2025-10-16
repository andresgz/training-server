#!/bin/bash

# Test Fixed CREATE Endpoints
BASE_URL="http://localhost:8787"
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}🔧 Testing Fixed CREATE Endpoints${NC}"
echo "=================================="

# Get admin token
TOKEN=$(curl -s -X POST "$BASE_URL/admin/login" \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "password"}' \
  | grep -o '"token":"[^"]*"' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
    echo -e "❌ ${RED}Failed to get admin token${NC}"
    exit 1
fi

echo -e "✅ ${GREEN}Admin token obtained${NC}"

# Test 1: POST /admin/workspaces
echo -e "\n${YELLOW}Test 1: POST /admin/workspaces${NC}"
WORKSPACE_ID="test-workspace-$(date +%s)"
WORKSPACE_RESPONSE=$(curl -s -X POST "$BASE_URL/admin/workspaces" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"id\": \"$WORKSPACE_ID\", \"name\": \"Test Workspace\", \"description\": \"A test workspace\"}")

if echo "$WORKSPACE_RESPONSE" | grep -q '"success":true'; then
    echo -e "✅ ${GREEN}POST /admin/workspaces: WORKING${NC}"
else
    echo -e "❌ ${RED}POST /admin/workspaces: FAILED${NC}"
    echo "Response: $WORKSPACE_RESPONSE"
fi

# Test 2: POST /admin/topics
echo -e "\n${YELLOW}Test 2: POST /admin/topics${NC}"
TOPIC_ID="test-topic-$(date +%s)"
TOPIC_RESPONSE=$(curl -s -X POST "$BASE_URL/admin/topics" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"workspaceId\": \"$WORKSPACE_ID\", \"id\": \"$TOPIC_ID\", \"name\": \"test-topic\", \"title\": \"Test Topic\"}")

if echo "$TOPIC_RESPONSE" | grep -q '"success":true'; then
    echo -e "✅ ${GREEN}POST /admin/topics: WORKING${NC}"
else
    echo -e "❌ ${RED}POST /admin/topics: FAILED${NC}"
    echo "Response: $TOPIC_RESPONSE"
fi

# Test 3: POST /admin/levels
echo -e "\n${YELLOW}Test 3: POST /admin/levels${NC}"
LEVEL_ID="test-level-$(date +%s)"
LEVEL_RESPONSE=$(curl -s -X POST "$BASE_URL/admin/levels" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"topicId\": \"$TOPIC_ID\", \"id\": \"$LEVEL_ID\", \"name\": \"test-level\", \"orderIndex\": 1}")

if echo "$LEVEL_RESPONSE" | grep -q '"success":true'; then
    echo -e "✅ ${GREEN}POST /admin/levels: WORKING${NC}"
else
    echo -e "❌ ${RED}POST /admin/levels: FAILED${NC}"
    echo "Response: $LEVEL_RESPONSE"
fi

# Test 4: POST /admin/workspaces/{id}/topics
echo -e "\n${YELLOW}Test 4: POST /admin/workspaces/{id}/topics${NC}"
TOPIC_ID2="workspace-topic-$(date +%s)"
WORKSPACE_TOPIC_RESPONSE=$(curl -s -X POST "$BASE_URL/admin/workspaces/$WORKSPACE_ID/topics" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"id\": \"$TOPIC_ID2\", \"name\": \"workspace-topic\", \"title\": \"Workspace Topic\"}")

if echo "$WORKSPACE_TOPIC_RESPONSE" | grep -q '"success":true'; then
    echo -e "✅ ${GREEN}POST /admin/workspaces/{id}/topics: WORKING${NC}"
else
    echo -e "❌ ${RED}POST /admin/workspaces/{id}/topics: FAILED${NC}"
    echo "Response: $WORKSPACE_TOPIC_RESPONSE"
fi

# Test 5: POST /admin/topics/{id}/levels
echo -e "\n${YELLOW}Test 5: POST /admin/topics/{id}/levels${NC}"
LEVEL_ID2="topic-level-$(date +%s)"
TOPIC_LEVEL_RESPONSE=$(curl -s -X POST "$BASE_URL/admin/topics/$TOPIC_ID/levels" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"id\": \"$LEVEL_ID2\", \"name\": \"topic-level\", \"orderIndex\": 2}")

if echo "$TOPIC_LEVEL_RESPONSE" | grep -q '"success":true'; then
    echo -e "✅ ${GREEN}POST /admin/topics/{id}/levels: WORKING${NC}"
else
    echo -e "❌ ${RED}POST /admin/topics/{id}/levels: FAILED${NC}"
    echo "Response: $TOPIC_LEVEL_RESPONSE"
fi

echo -e "\n${YELLOW}🧹 Cleanup: Deleting test data${NC}"
# Clean up test data
curl -s -X DELETE "$BASE_URL/admin/workspaces/$WORKSPACE_ID" \
  -H "Authorization: Bearer $TOKEN" > /dev/null

echo -e "\n🎉 ${GREEN}All CREATE endpoints tested!${NC}"