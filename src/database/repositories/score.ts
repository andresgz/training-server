/**
 * Score repository for tracking participant evaluation results
 */

import { BaseRepository } from './base';
import { DatabaseConnection } from '../connection';

export interface Score {
  id: number;
  participant_name: string;
  workspace_id: string;
  topic_id: string;
  level_id: string;
  score: number;
  total_questions: number;
  language: 'en' | 'es';
  created_at: string;
}

export interface CreateScoreData {
  participant_name: string;
  workspace_id: string;
  topic_id: string;
  level_id: string;
  score: number;
  total_questions: number;
  language: 'en' | 'es';
}

export interface ScoreFilters {
  participant_name?: string;
  workspace_id?: string;
  topic_id?: string;
  level_id?: string;
  language?: 'en' | 'es';
  from_date?: string;
  to_date?: string;
}

export interface LeaderboardEntry {
  participant_name: string;
  total_score: number;
  total_attempts: number;
  avg_score: number;
  best_score: number;
  latest_attempt: string;
}

export class ScoreRepository extends BaseRepository<Score> {
  constructor(db: DatabaseConnection) {
    super(db, 'scores');
  }

  /**
   * Create new score record
   */
  async createScore(data: CreateScoreData): Promise<Score> {
    // Validate score is within valid range
    if (data.score < 0 || data.score > data.total_questions) {
      throw new Error('Score must be between 0 and total_questions');
    }

    return await this.create(data);
  }

  /**
   * Find scores with filters
   */
  async findWithFilters(filters: ScoreFilters = {}): Promise<Score[]> {
    let sql = `
      SELECT s.*, w.name as workspace_name, t.title as topic_title, l.name as level_name
      FROM scores s
      LEFT JOIN workspaces w ON s.workspace_id = w.id
      LEFT JOIN topics t ON s.topic_id = t.id
      LEFT JOIN levels l ON s.level_id = l.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (filters.participant_name) {
      sql += ' AND s.participant_name = ?';
      params.push(filters.participant_name);
    }

    if (filters.workspace_id) {
      sql += ' AND s.workspace_id = ?';
      params.push(filters.workspace_id);
    }

    if (filters.topic_id) {
      sql += ' AND s.topic_id = ?';
      params.push(filters.topic_id);
    }

    if (filters.level_id) {
      sql += ' AND s.level_id = ?';
      params.push(filters.level_id);
    }

    if (filters.language) {
      sql += ' AND s.language = ?';
      params.push(filters.language);
    }

    if (filters.from_date) {
      sql += ' AND s.completed_at >= ?';
      params.push(filters.from_date);
    }

    if (filters.to_date) {
      sql += ' AND s.completed_at <= ?';
      params.push(filters.to_date);
    }

    sql += ' ORDER BY s.completed_at DESC';

    const result = await this.db.query<Score>(sql, params);
    return result.results;
  }

  /**
   * Get leaderboard with ranking
   */
  async getLeaderboard(filters: ScoreFilters = {}): Promise<LeaderboardEntry[]> {
    let sql = `
      SELECT 
        s.participant_name,
        SUM(s.score) as total_score,
        COUNT(s.id) as total_attempts,
        AVG(s.score) as avg_score,
        MAX(s.score) as best_score,
        MAX(s.created_at) as latest_attempt
      FROM scores s
      WHERE 1=1
    `;
    const params: any[] = [];

    if (filters.workspace_id) {
      sql += ' AND s.workspace_id = ?';
      params.push(filters.workspace_id);
    }

    if (filters.topic_id) {
      sql += ' AND s.topic_id = ?';
      params.push(filters.topic_id);
    }

    if (filters.level_id) {
      sql += ' AND s.level_id = ?';
      params.push(filters.level_id);
    }

    if (filters.language) {
      sql += ' AND s.language = ?';
      params.push(filters.language);
    }

    if (filters.from_date) {
      sql += ' AND s.created_at >= ?';
      params.push(filters.from_date);
    }

    if (filters.to_date) {
      sql += ' AND s.created_at <= ?';
      params.push(filters.to_date);
    }

    sql += `
      GROUP BY s.participant_name
      ORDER BY total_score DESC, avg_score DESC, latest_attempt DESC
    `;

    const result = await this.db.query<LeaderboardEntry>(sql, params);
    return result.results;
  }

  /**
   * Get participant's best scores by level
   */
  async getParticipantBestScores(participantName: string, filters: ScoreFilters = {}): Promise<Score[]> {
    let sql = `
      SELECT s1.*
      FROM scores s1
      INNER JOIN (
        SELECT 
          participant_name, 
          workspace_id, 
          topic_id, 
          level_id, 
          language,
          MAX(score) as best_score
        FROM scores
        WHERE participant_name = ?
    `;
    const params: any[] = [participantName];

    if (filters.workspace_id) {
      sql += ' AND workspace_id = ?';
      params.push(filters.workspace_id);
    }

    if (filters.topic_id) {
      sql += ' AND topic_id = ?';
      params.push(filters.topic_id);
    }

    if (filters.level_id) {
      sql += ' AND level_id = ?';
      params.push(filters.level_id);
    }

    if (filters.language) {
      sql += ' AND language = ?';
      params.push(filters.language);
    }

    sql += `
        GROUP BY participant_name, workspace_id, topic_id, level_id, language
      ) s2 ON s1.participant_name = s2.participant_name 
        AND s1.workspace_id = s2.workspace_id
        AND s1.topic_id = s2.topic_id
        AND s1.level_id = s2.level_id
        AND s1.language = s2.language
        AND s1.score = s2.best_score
      WHERE s1.participant_name = ?
      ORDER BY s1.created_at DESC
    `;
    params.push(participantName);

    const result = await this.db.query<Score>(sql, params);
    return result.results;
  }

  /**
   * Get score statistics for a level
   */
  async getLevelStatistics(levelId: string, language?: 'en' | 'es'): Promise<{
    total_attempts: number;
    unique_participants: number;
    avg_score: number;
    best_score: number;
    worst_score: number;
  }> {
    let sql = `
      SELECT 
        COUNT(*) as total_attempts,
        COUNT(DISTINCT participant_name) as unique_participants,
        AVG(score) as avg_score,
        MAX(score) as best_score,
        MIN(score) as worst_score
      FROM scores
      WHERE level_id = ?
    `;
    const params: any[] = [levelId];

    if (language) {
      sql += ' AND language = ?';
      params.push(language);
    }

    const result = await this.db.queryFirst<{
      total_attempts: number;
      unique_participants: number;
      avg_score: number;
      best_score: number;
      worst_score: number;
    }>(sql, params);

    return result || {
      total_attempts: 0,
      unique_participants: 0,
      avg_score: 0,
      best_score: 0,
      worst_score: 0
    };
  }

  /**
   * Delete scores for a participant
   */
  async deleteParticipantScores(participantName: string): Promise<number> {
    const result = await this.db.execute(
      'DELETE FROM scores WHERE participant_name = ?',
      [participantName]
    );

    return result.meta.changes || 0;
  }

  /**
   * Delete scores for a topic
   */
  async deleteTopicScores(topicId: string): Promise<number> {
    const result = await this.db.execute(
      'DELETE FROM scores WHERE topic_id = ?',
      [topicId]
    );

    return result.meta.changes || 0;
  }

  /**
   * Delete scores for a level
   */
  async deleteLevelScores(levelId: string): Promise<number> {
    const result = await this.db.execute(
      'DELETE FROM scores WHERE level_id = ?',
      [levelId]
    );

    return result.meta.changes || 0;
  }
}