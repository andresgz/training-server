const bcrypt = require('bcryptjs');

async function testAuth() {
  console.log('Testing authentication...');
  
  // Test the exact hash from database
  const hash = '$2a$10$271p6wIamoFEswt7Vi2h4eJjjxrhxWwaToy7DbbBSRAIp.F/U/N52';
  const password = 'password';
  
  console.log('Password:', password);
  console.log('Hash:', hash);
  
  try {
    const result = await bcrypt.compare(password, hash);
    console.log('bcrypt.compare result:', result);
    
    // Test with different variations
    const variations = [
      'password',
      'Password',
      'PASSWORD',
      'admin',
      'testpass123'
    ];
    
    for (const pwd of variations) {
      const res = await bcrypt.compare(pwd, hash);
      console.log(`Testing "${pwd}":`, res);
    }
    
  } catch (error) {
    console.error('Error during bcrypt.compare:', error);
  }
}

testAuth();