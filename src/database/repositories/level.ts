/**
 * Level repository for managing training levels within topics
 */

import { BaseRepository } from './base';
import { DatabaseConnection } from '../connection';

export interface Level {
  id: string;
  topic_id: string;
  name: string;
  order_index: number;
  created_at: string;
}

export interface CreateLevelData {
  id: string;
  topic_id: string;
  name: string;
  order_index: number;
}

export class LevelRepository extends BaseRepository<Level> {
  constructor(db: DatabaseConnection) {
    super(db, 'levels');
  }

  /**
   * Find levels by topic ID, ordered by order_index
   */
  async findByTopicId(topicId: string): Promise<Level[]> {
    const result = await this.db.query<Level>(
      'SELECT * FROM levels WHERE topic_id = ? ORDER BY order_index ASC',
      [topicId]
    );

    return result.results;
  }

  /**
   * Find level by topic and name
   */
  async findByTopicAndName(topicId: string, name: string): Promise<Level | null> {
    return await this.db.queryFirst<Level>(
      'SELECT * FROM levels WHERE topic_id = ? AND name = ?',
      [topicId, name]
    );
  }

  /**
   * Create new level with validation
   */
  async createLevel(data: CreateLevelData): Promise<Level> {
    // Check if level ID already exists
    const existing = await this.findById(data.id);
    if (existing) {
      throw new Error(`Level with ID '${data.id}' already exists`);
    }

    // Check if order_index is already used in this topic
    const existingOrder = await this.db.queryFirst<Level>(
      'SELECT * FROM levels WHERE topic_id = ? AND order_index = ?',
      [data.topic_id, data.order_index]
    );

    if (existingOrder) {
      throw new Error(`Order index ${data.order_index} is already used in this topic`);
    }

    return await this.create(data);
  }

  /**
   * Get next available order index for a topic
   */
  async getNextOrderIndex(topicId: string): Promise<number> {
    const result = await this.db.queryFirst<{ max_order: number | null }>(
      'SELECT MAX(order_index) as max_order FROM levels WHERE topic_id = ?',
      [topicId]
    );

    return (result?.max_order || 0) + 1;
  }

  /**
   * Update level order
   */
  async updateOrder(id: string, newOrderIndex: number): Promise<Level | null> {
    const level = await this.findById(id);
    if (!level) {
      return null;
    }

    // Check if new order index conflicts with existing levels
    const conflicting = await this.db.queryFirst<Level>(
      'SELECT * FROM levels WHERE topic_id = ? AND order_index = ? AND id != ?',
      [level.topic_id, newOrderIndex, id]
    );

    if (conflicting) {
      throw new Error(`Order index ${newOrderIndex} is already used in this topic`);
    }

    return await this.update(id, { order_index: newOrderIndex });
  }

  /**
   * Reorder levels in a topic
   */
  async reorderLevels(topicId: string, levelIds: string[]): Promise<void> {
    const statements = levelIds.map((levelId, index) => ({
      sql: 'UPDATE levels SET order_index = ? WHERE id = ? AND topic_id = ?',
      params: [index + 1, levelId, topicId]
    }));

    await this.db.batch(statements);
  }

  /**
   * Delete level and all related data (cascading)
   */
  async deleteLevel(id: string): Promise<boolean> {
    return await this.delete(id);
  }

  /**
   * Get levels with score statistics
   */
  async findByTopicWithStats(topicId: string): Promise<Array<Level & { 
    total_attempts: number;
    avg_score: number;
    best_score: number;
  }>> {
    const result = await this.db.query<Level & { 
      total_attempts: number;
      avg_score: number;
      best_score: number;
    }>(`
      SELECT 
        l.*,
        COUNT(s.id) as total_attempts,
        COALESCE(AVG(s.score), 0) as avg_score,
        COALESCE(MAX(s.score), 0) as best_score
      FROM levels l
      LEFT JOIN scores s ON l.id = s.level_id
      WHERE l.topic_id = ?
      GROUP BY l.id
      ORDER BY l.order_index ASC
    `, [topicId]);

    return result.results;
  }
}