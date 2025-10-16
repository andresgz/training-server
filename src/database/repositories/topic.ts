/**
 * Topic repository for managing training topics within workspaces
 */

import { BaseRepository } from './base';
import { DatabaseConnection } from '../connection';

export interface Topic {
  id: string;
  workspace_id: string;
  name: string;
  title: string;
  question_source: 'database' | 'custom';
  custom_questions: string | null;
  created_at: string;
}

export interface CreateTopicData {
  id: string;
  workspace_id: string;
  name: string;
  title: string;
  question_source: 'database' | 'custom';
  custom_questions?: string | null;
}

export class TopicRepository extends BaseRepository<Topic> {
  constructor(db: DatabaseConnection) {
    super(db, 'topics');
  }

  /**
   * Find topics by workspace ID
   */
  async findByWorkspaceId(workspaceId: string): Promise<Topic[]> {
    const result = await this.db.query<Topic>(
      'SELECT * FROM topics WHERE workspace_id = ? ORDER BY created_at DESC',
      [workspaceId]
    );

    return result.results;
  }

  /**
   * Find topic by workspace and name
   */
  async findByWorkspaceAndName(workspaceId: string, name: string): Promise<Topic | null> {
    return await this.db.queryFirst<Topic>(
      'SELECT * FROM topics WHERE workspace_id = ? AND name = ?',
      [workspaceId, name]
    );
  }

  /**
   * Create new topic with validation
   */
  async createTopic(data: CreateTopicData): Promise<Topic> {
    // Check if topic ID already exists
    const existing = await this.findById(data.id);
    if (existing) {
      throw new Error(`Topic with ID '${data.id}' already exists`);
    }

    // Validate custom questions JSON if provided
    if (data.question_source === 'custom' && data.custom_questions) {
      try {
        JSON.parse(data.custom_questions);
      } catch (error) {
        throw new Error('Invalid JSON format for custom questions');
      }
    }

    const topicData = {
      ...data,
      custom_questions: data.custom_questions || null
    };

    return await this.create(topicData);
  }

  /**
   * Get topics with level counts
   */
  async findByWorkspaceWithLevelCounts(workspaceId: string): Promise<Array<Topic & { level_count: number }>> {
    const result = await this.db.query<Topic & { level_count: number }>(`
      SELECT t.*, COUNT(l.id) as level_count
      FROM topics t
      LEFT JOIN levels l ON t.id = l.topic_id
      WHERE t.workspace_id = ?
      GROUP BY t.id
      ORDER BY t.created_at DESC
    `, [workspaceId]);

    return result.results;
  }

  /**
   * Update topic configuration
   */
  async updateTopic(
    id: string, 
    data: Partial<Pick<Topic, 'title' | 'question_source' | 'custom_questions'>>
  ): Promise<Topic | null> {
    // Validate custom questions JSON if provided
    if (data.custom_questions) {
      try {
        JSON.parse(data.custom_questions);
      } catch (error) {
        throw new Error('Invalid JSON format for custom questions');
      }
    }

    return await this.update(id, data);
  }

  /**
   * Get custom questions for a topic
   */
  async getCustomQuestions(id: string): Promise<any[] | null> {
    const topic = await this.findById(id);
    
    if (!topic || topic.question_source !== 'custom' || !topic.custom_questions) {
      return null;
    }

    try {
      const questions = JSON.parse(topic.custom_questions);
      return questions.questions || questions; // Support both formats
    } catch (error) {
      throw new Error('Failed to parse custom questions JSON');
    }
  }

  /**
   * Delete topic and all related data (cascading)
   */
  async deleteTopic(id: string): Promise<boolean> {
    return await this.delete(id);
  }
}