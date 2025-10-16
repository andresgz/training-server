#!/usr/bin/env node

const BASE_URL = 'http://localhost:8787';

async function testEndpoint(method, path, body = null, headers = {}) {
  try {
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };
    
    if (body) {
      options.body = JSON.stringify(body);
    }
    
    console.log(`\n🔍 Testing ${method} ${path}`);
    const response = await fetch(`${BASE_URL}${path}`, options);
    const data = await response.text();
    
    console.log(`Status: ${response.status}`);
    console.log(`Response: ${data}`);
    
    return { status: response.status, data };
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
    return { error: error.message };
  }
}

async function runTests() {
  console.log('🚀 Starting API endpoint tests...');
  
  // Test 1: Get workspaces
  await testEndpoint('GET', '/api/workspaces');
  
  // Test 2: Get topics for a workspace
  await testEndpoint('GET', '/api/workspaces/javascript-fundamentals/topics');
  
  // Test 3: Get levels for a topic
  await testEndpoint('GET', '/api/topics/js-variables/levels');
  
  // Test 4: Get evaluation content
  await testEndpoint('GET', '/api/evaluation/javascript-fundamentals/variables/beginner?lang=en');
  
  // Test 5: Get scores
  await testEndpoint('GET', '/api/scores');
  
  // Test 6: Get leaderboard
  await testEndpoint('GET', '/api/leaderboard');
  
  // Test 7: Admin login
  const loginResult = await testEndpoint('POST', '/admin/login', {
    username: 'admin',
    password: 'password'
  });
  
  // Extract token if login successful
  let token = null;
  if (loginResult.data) {
    try {
      const loginData = JSON.parse(loginResult.data);
      token = loginData.token;
    } catch (e) {
      console.log('Could not parse login response');
    }
  }
  
  // Test 8: Admin get workspaces (requires auth)
  if (token) {
    await testEndpoint('GET', '/admin/workspaces', null, {
      'Authorization': `Bearer ${token}`
    });
  }
  
  // Test 9: Submit evaluation
  await testEndpoint('POST', '/api/evaluation/submit', {
    participantName: 'Test User',
    evaluationId: 'javascript-fundamentals-variables-beginner-en',
    answers: [
      { questionId: 'q1', selectedAnswer: 1 },
      { questionId: 'q2', selectedAnswer: 1 }
    ]
  });
  
  console.log('\n✅ Tests completed!');
}

runTests().catch(console.error);