/**
 * Database initialization utilities
 */

import { DatabaseConnection } from './connection';
import { MigrationRunner, createMigration } from './migrations';

// Initial schema migration
const INITIAL_SCHEMA = `-- Initial database schema for Training Evaluation API
-- Cloudflare D1 (SQLite) compatible

-- Administrators table for authentication
CREATE TABLE administrators (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Workspaces table for organizing training content
CREATE TABLE workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Topics table for organizing content within workspaces
CREATE TABLE topics (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  question_source TEXT CHECK (question_source IN ('database', 'custom')),
  custom_questions TEXT, -- JSON string if custom
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

-- Levels table for organizing content within topics
CREATE TABLE levels (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL,
  name TEXT NOT NULL,
  order_index INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
);

-- Scores table for tracking participant evaluation results
CREATE TABLE scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  participant_name TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  level_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  total_questions INTEGER NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('en', 'es')),
  completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE,
  FOREIGN KEY (level_id) REFERENCES levels(id) ON DELETE CASCADE
);

-- Audit logs table for tracking administrative actions
CREATE TABLE audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  details TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES administrators(id) ON DELETE SET NULL
);

-- Indexes for performance optimization
CREATE INDEX idx_topics_workspace_id ON topics(workspace_id);
CREATE INDEX idx_levels_topic_id ON levels(topic_id);
CREATE INDEX idx_scores_participant ON scores(participant_name);
CREATE INDEX idx_scores_workspace ON scores(workspace_id);
CREATE INDEX idx_scores_topic ON scores(topic_id);
CREATE INDEX idx_scores_level ON scores(level_id);
CREATE INDEX idx_scores_language ON scores(language);
CREATE INDEX idx_scores_completed_at ON scores(completed_at);
CREATE INDEX idx_audit_logs_admin_id ON audit_logs(admin_id);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);`;

/**
 * Initialize database with schema and default data
 */
export async function initializeDatabase(db: DatabaseConnection): Promise<void> {
  const migrationRunner = new MigrationRunner(db);
  
  const migrations = [
    createMigration('001', 'initial_schema', INITIAL_SCHEMA)
  ];
  
  await migrationRunner.runMigrations(migrations);
}

/**
 * Create default administrator account
 */
export async function createDefaultAdmin(
  db: DatabaseConnection, 
  username: string, 
  passwordHash: string
): Promise<void> {
  try {
    // Check if admin already exists
    const existingAdmin = await db.queryFirst(
      'SELECT id FROM administrators WHERE username = ?',
      [username]
    );
    
    if (existingAdmin) {
      console.log(`Administrator '${username}' already exists`);
      return;
    }
    
    // Create default admin
    await db.execute(
      'INSERT INTO administrators (username, password_hash) VALUES (?, ?)',
      [username, passwordHash]
    );
    
    console.log(`Created default administrator: ${username}`);
  } catch (error) {
    throw new Error(`Failed to create default admin: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Verify database schema is properly initialized
 */
export async function verifyDatabaseSchema(db: DatabaseConnection): Promise<boolean> {
  try {
    const tables = [
      'administrators',
      'workspaces', 
      'topics',
      'levels',
      'scores',
      'audit_logs'
    ];
    
    for (const table of tables) {
      const result = await db.queryFirst(
        "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
        [table]
      );
      
      if (!result) {
        console.error(`Table '${table}' not found`);
        return false;
      }
    }
    
    console.log('Database schema verification passed');
    return true;
  } catch (error) {
    console.error(`Database schema verification failed: ${error instanceof Error ? error.message : String(error)}`);
    return false;
  }
}