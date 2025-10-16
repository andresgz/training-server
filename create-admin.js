const bcrypt = require('bcryptjs');
const sqlite3 = require('better-sqlite3');
const path = require('path');

async function createAdmin() {
  // Find the database file
  const dbPath = path.join(__dirname, '.wrangler/state/v3/d1/miniflare-D1DatabaseObject/373a5439a416436ff1dd4d478460daca351df87083c40a1f9145b195d91ed483.sqlite');

  // Hash password
  const password = 'admin123';
  const passwordHash = await bcrypt.hash(password, 10);

  console.log('Creating admin user with:');
  console.log('Username: testadmin');
  console.log('Password:', password);
  console.log('Hash:', passwordHash);

  // Connect to database
  const db = sqlite3(dbPath);

  try {
    // Delete existing testadmin if exists
    db.prepare('DELETE FROM administrators WHERE username = ?').run('testadmin');

    // Insert new admin
    const stmt = db.prepare('INSERT INTO administrators (username, password_hash) VALUES (?, ?)');
    const result = stmt.run('testadmin', passwordHash);

    console.log('\nAdmin user created successfully!');
    console.log('Login with:');
    console.log('  Username: testadmin');
    console.log('  Password:', password);
  } catch (error) {
    console.error('Error creating admin:', error);
  } finally {
    db.close();
  }
}

createAdmin();
