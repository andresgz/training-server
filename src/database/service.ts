/**
 * Main database service that provides unified access to all repositories
 */

import { DatabaseConnection, createDatabaseConnection, DatabaseBinding } from './connection';
import { AdministratorRepository } from './repositories/administrator';
import { WorkspaceRepository } from './repositories/workspace';
import { TopicRepository } from './repositories/topic';
import { LevelRepository } from './repositories/level';
import { ScoreRepository } from './repositories/score';
import { AuditLogRepository } from './repositories/audit-log';
import { DatabaseService as IDatabaseService } from '../services/interfaces';
import { ScoreFilters, Score } from '../types/models';

export class DatabaseService implements IDatabaseService {
  private connection: DatabaseConnection;
  
  public readonly administrators: AdministratorRepository;
  public readonly workspaces: WorkspaceRepository;
  public readonly topics: TopicRepository;
  public readonly levels: LevelRepository;
  public readonly scores: ScoreRepository;
  public readonly auditLogs: AuditLogRepository;

  constructor(db: DatabaseBinding) {
    this.connection = createDatabaseConnection(db);
    
    // Initialize all repositories
    this.administrators = new AdministratorRepository(this.connection);
    this.workspaces = new WorkspaceRepository(this.connection);
    this.topics = new TopicRepository(this.connection);
    this.levels = new LevelRepository(this.connection);
    this.scores = new ScoreRepository(this.connection);
    this.auditLogs = new AuditLogRepository(this.connection);
  }

  /**
   * Get the underlying database connection
   */
  getConnection(): DatabaseConnection {
    return this.connection;
  }

  /**
   * Execute a transaction with multiple operations
   */
  async transaction<T>(operations: (db: DatabaseService) => Promise<T>): Promise<T> {
    // Note: Cloudflare D1 doesn't support traditional transactions
    // This is a placeholder for future transaction support
    // For now, we'll execute operations sequentially
    return await operations(this);
  }

  /**
   * Health check for database connectivity
   */
  async healthCheck(): Promise<{ status: 'healthy' | 'unhealthy'; message: string }> {
    try {
      // Simple query to test database connectivity
      await this.connection.queryFirst('SELECT 1 as test');
      return { status: 'healthy', message: 'Database connection is working' };
    } catch (error) {
      return { 
        status: 'unhealthy', 
        message: `Database connection failed: ${error instanceof Error ? error.message : 'Unknown error'}` 
      };
    }
  }

  /**
   * Get database statistics
   */
  async getStatistics(): Promise<{
    administrators: number;
    workspaces: number;
    topics: number;
    levels: number;
    scores: number;
    audit_logs: number;
  }> {
    const [
      administratorCount,
      workspaceCount,
      topicCount,
      levelCount,
      scoreCount,
      auditLogCount
    ] = await Promise.all([
      this.administrators.count(),
      this.workspaces.count(),
      this.topics.count(),
      this.levels.count(),
      this.scores.count(),
      this.auditLogs.count()
    ]);

    return {
      administrators: administratorCount,
      workspaces: workspaceCount,
      topics: topicCount,
      levels: levelCount,
      scores: scoreCount,
      audit_logs: auditLogCount
    };
  }

  /**
   * Backup database (export data)
   */
  async exportData(): Promise<{
    administrators: any[];
    workspaces: any[];
    topics: any[];
    levels: any[];
    scores: any[];
    audit_logs: any[];
  }> {
    const [
      administrators,
      workspaces,
      topics,
      levels,
      scores,
      auditLogs
    ] = await Promise.all([
      this.administrators.findAll(),
      this.workspaces.findAll(),
      this.topics.findAll(),
      this.levels.findAll(),
      this.scores.findAll(),
      this.auditLogs.findAll()
    ]);

    return {
      administrators,
      workspaces,
      topics,
      levels,
      scores,
      audit_logs: auditLogs
    };
  }

  // Interface implementation methods for services

  /**
   * Get workspaces
   */
  async getWorkspaces(): Promise<any[]> {
    return await this.workspaces.findAll();
  }

  /**
   * Get workspaces with statistics
   */
  async getWorkspacesWithStats(): Promise<any[]> {
    return await this.workspaces.findAllWithTopicCounts();
  }

  /**
   * Get workspace by ID
   */
  async getWorkspaceById(id: string): Promise<any> {
    return await this.workspaces.findById(id);
  }

  /**
   * Create workspace
   */
  async createWorkspace(id: string, name: string, description?: string): Promise<any> {
    const workspace = await this.workspaces.createWorkspace({ id, name, description });
    return {
      id: workspace.id,
      name: workspace.name,
      description: workspace.description,
      createdAt: new Date(workspace.created_at)
    };
  }

  /**
   * Update workspace
   */
  async updateWorkspace(id: string, name?: string, description?: string): Promise<any> {
    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    
    return await this.workspaces.updateWorkspace(id, updateData);
  }

  /**
   * Delete workspace
   */
  async deleteWorkspace(id: string): Promise<void> {
    const deleted = await this.workspaces.deleteWorkspace(id);
    if (!deleted) {
      throw new Error(`Workspace with ID '${id}' not found`);
    }
  }

  /**
   * Get topics by workspace
   */
  async getTopicsByWorkspace(workspaceId: string): Promise<any[]> {
    return await this.topics.findByWorkspaceId(workspaceId);
  }

  /**
   * Get topics by workspace with statistics
   */
  async getTopicsByWorkspaceWithStats(workspaceId: string): Promise<any[]> {
    return await this.topics.findByWorkspaceWithLevelCounts(workspaceId);
  }

  /**
   * Get topic by ID
   */
  async getTopicById(id: string): Promise<any> {
    return await this.topics.findById(id);
  }

  /**
   * Create topic
   */
  async createTopic(id: string, workspaceId: string, name: string, title: string): Promise<any> {
    const topic = await this.topics.createTopic({ 
      id, 
      workspace_id: workspaceId, 
      name, 
      title,
      question_source: 'database'
    });
    return {
      id: topic.id,
      workspaceId: topic.workspace_id,
      name: topic.name,
      title: topic.title,
      questionSource: topic.question_source,
      customQuestions: topic.custom_questions,
      createdAt: new Date(topic.created_at)
    };
  }

  /**
   * Update topic
   */
  async updateTopic(id: string, title: string, questionSource?: string, customQuestions?: string): Promise<void> {
    const updateData: any = { title };
    if (questionSource !== undefined) updateData.question_source = questionSource;
    if (customQuestions !== undefined) updateData.custom_questions = customQuestions || null;
    
    await this.topics.updateTopic(id, updateData);
  }

  /**
   * Delete topic
   */
  async deleteTopic(id: string): Promise<void> {
    const deleted = await this.topics.deleteTopic(id);
    if (!deleted) {
      throw new Error(`Topic with ID '${id}' not found`);
    }
  }

  /**
   * Get levels by topic
   */
  async getLevelsByTopic(topicId: string): Promise<any[]> {
    return await this.levels.findByTopicId(topicId);
  }

  /**
   * Get levels by topic with statistics
   */
  async getLevelsByTopicWithStats(topicId: string): Promise<any[]> {
    return await this.levels.findByTopicWithStats(topicId);
  }

  /**
   * Get level by ID
   */
  async getLevelById(id: string): Promise<any> {
    return await this.levels.findById(id);
  }

  /**
   * Create level
   */
  async createLevel(id: string, topicId: string, name: string, orderIndex: number): Promise<any> {
    const level = await this.levels.createLevel({ id, topic_id: topicId, name, order_index: orderIndex });
    return {
      id: level.id,
      topicId: level.topic_id,
      name: level.name,
      orderIndex: level.order_index,
      createdAt: new Date(level.created_at)
    };
  }

  /**
   * Update level
   */
  async updateLevel(id: string, name?: string, orderIndex?: number): Promise<any> {
    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (orderIndex !== undefined) updateData.order_index = orderIndex;
    
    return await this.levels.update(id, updateData);
  }

  /**
   * Delete level
   */
  async deleteLevel(id: string): Promise<void> {
    const deleted = await this.levels.deleteLevel(id);
    if (!deleted) {
      throw new Error(`Level with ID '${id}' not found`);
    }
  }

  /**
   * Get next available order index for a topic
   */
  async getNextLevelOrderIndex(topicId: string): Promise<number> {
    return await this.levels.getNextOrderIndex(topicId);
  }

  /**
   * Save score
   */
  async saveScore(
    participantName: string, 
    workspaceId: string, 
    topicId: string, 
    levelId: string, 
    score: number, 
    totalQuestions: number, 
    language: string
  ): Promise<void> {
    // Validate language
    if (language !== 'en' && language !== 'es') {
      throw new Error('Language must be "en" or "es"');
    }

    await this.scores.createScore({
      participant_name: participantName,
      workspace_id: workspaceId,
      topic_id: topicId,
      level_id: levelId,
      score,
      total_questions: totalQuestions,
      language: language as 'en' | 'es'
    });
  }

  /**
   * Get scores with filters
   */
  async getScores(filters?: ScoreFilters): Promise<Score[]> {
    const dbFilters: any = {};
    if (filters) {
      if (filters.workspace) dbFilters.workspace_id = filters.workspace;
      if (filters.topic) dbFilters.topic_id = filters.topic;
      if (filters.level) dbFilters.level_id = filters.level;
      if (filters.language && (filters.language === 'en' || filters.language === 'es')) {
        dbFilters.language = filters.language;
      }
    }

    const dbScores = await this.scores.findWithFilters(dbFilters);
    
    // Convert database format to service format
    return dbScores.map(dbScore => ({
      participantName: dbScore.participant_name,
      workspace: dbScore.workspace_id,
      topic: dbScore.topic_id,
      level: dbScore.level_id,
      score: dbScore.score,
      language: dbScore.language,
      completedAt: new Date(dbScore.created_at)
    }));
  }

  /**
   * Get admin by username
   */
  async getAdminByUsername(username: string): Promise<any> {
    const admin = await this.administrators.findByUsername(username);
    if (!admin) return null;

    // Map database fields (snake_case) to model fields (camelCase)
    return {
      id: admin.id,
      username: admin.username,
      passwordHash: admin.password_hash,
      createdAt: new Date(admin.created_at)
    };
  }

  /**
   * Get admin by ID
   */
  async getAdminById(id: number): Promise<any> {
    return await this.administrators.findById(id);
  }

  /**
   * Create new admin
   */
  async createAdmin(username: string, passwordHash: string): Promise<any> {
    return await this.administrators.createAdministrator({
      username,
      password_hash: passwordHash
    });
  }

  /**
   * Update admin password
   */
  async updateAdminPassword(id: number, passwordHash: string): Promise<any> {
    return await this.administrators.updatePassword(id, passwordHash);
  }

  /**
   * Get all admins
   */
  async getAllAdmins(): Promise<any[]> {
    return await this.administrators.findAll();
  }

  /**
   * Delete scores by topic
   */
  async deleteScoresByTopic(topicId: string): Promise<number> {
    return await this.scores.deleteTopicScores(topicId);
  }

  /**
   * Delete scores by level
   */
  async deleteScoresByLevel(levelId: string): Promise<number> {
    return await this.scores.deleteLevelScores(levelId);
  }

  /**
   * Log audit action
   */
  async logAuditAction(
    adminId: number, 
    action: string, 
    resourceType: string, 
    resourceId?: string, 
    details?: string
  ): Promise<void> {
    await this.auditLogs.create({
      admin_id: adminId,
      action,
      resource_type: resourceType,
      resource_id: resourceId || null,
      details: details || null
    });
  }
}

/**
 * Create database service instance
 */
export function createDatabaseService(db: DatabaseBinding): DatabaseService {
  return new DatabaseService(db);
}

// Export all repository types for external use
export * from './repositories/administrator';
export * from './repositories/workspace';
export * from './repositories/topic';
export * from './repositories/level';
export * from './repositories/score';
export * from './repositories/audit-log';
export * from './connection';
export * from './init';