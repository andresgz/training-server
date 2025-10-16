/**
 * Database module exports
 */

// Main service
export { DatabaseService, createDatabaseService } from './service';

// Connection utilities
export { 
  DatabaseConnection, 
  createDatabaseConnection, 
  DatabaseError,
  type DatabaseBinding,
  type QueryResult 
} from './connection';

// Migration utilities
export { 
  MigrationRunner, 
  createMigration,
  type Migration 
} from './migrations';

// Initialization utilities
export { 
  initializeDatabase, 
  createDefaultAdmin, 
  verifyDatabaseSchema 
} from './init';

// Repository types and interfaces
export type {
  Administrator,
  CreateAdministratorData
} from './repositories/administrator';

export type {
  Workspace,
  CreateWorkspaceData
} from './repositories/workspace';

export type {
  Topic,
  CreateTopicData
} from './repositories/topic';

export type {
  Level,
  CreateLevelData
} from './repositories/level';

export type {
  Score,
  CreateScoreData,
  ScoreFilters,
  LeaderboardEntry
} from './repositories/score';

export type {
  AuditLog,
  CreateAuditLogData,
  AuditLogFilters
} from './repositories/audit-log';

// Base repository
export { BaseRepository, type BaseEntity } from './repositories/base';