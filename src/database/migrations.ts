/**
 * Database migration utilities
 */

import { DatabaseConnection } from './connection';

export interface Migration {
  version: string;
  name: string;
  sql: string;
}

export class MigrationRunner {
  constructor(private db: DatabaseConnection) {}

  /**
   * Create migrations table if it doesn't exist
   */
  private async ensureMigrationsTable(): Promise<void> {
    const sql = `
      CREATE TABLE IF NOT EXISTS migrations (
        version TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `;
    
    await this.db.exec(sql);
  }

  /**
   * Get list of applied migrations
   */
  private async getAppliedMigrations(): Promise<string[]> {
    await this.ensureMigrationsTable();
    
    const result = await this.db.query<{ version: string }>(
      'SELECT version FROM migrations ORDER BY version'
    );
    
    return result.results.map(row => row.version);
  }

  /**
   * Apply a single migration
   */
  private async applyMigration(migration: Migration): Promise<void> {
    try {
      // Execute the migration SQL
      await this.db.exec(migration.sql);
      
      // Record the migration as applied
      await this.db.execute(
        'INSERT INTO migrations (version, name) VALUES (?, ?)',
        [migration.version, migration.name]
      );
      
      console.log(`Applied migration ${migration.version}: ${migration.name}`);
    } catch (error) {
      throw new Error(`Failed to apply migration ${migration.version}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Run pending migrations
   */
  async runMigrations(migrations: Migration[]): Promise<void> {
    const appliedMigrations = await this.getAppliedMigrations();
    
    const pendingMigrations = migrations.filter(
      migration => !appliedMigrations.includes(migration.version)
    );
    
    if (pendingMigrations.length === 0) {
      console.log('No pending migrations');
      return;
    }
    
    console.log(`Running ${pendingMigrations.length} pending migrations...`);
    
    for (const migration of pendingMigrations) {
      await this.applyMigration(migration);
    }
    
    console.log('All migrations completed successfully');
  }

  /**
   * Check if database is up to date
   */
  async isUpToDate(migrations: Migration[]): Promise<boolean> {
    const appliedMigrations = await this.getAppliedMigrations();
    const latestVersion = migrations[migrations.length - 1]?.version;
    
    return appliedMigrations.includes(latestVersion);
  }
}

/**
 * Load migration from file content
 */
export function createMigration(version: string, name: string, sql: string): Migration {
  return {
    version,
    name,
    sql
  };
}