/**
 * Workspace repository for training content organization
 */

import { BaseRepository } from './base';
import { DatabaseConnection } from '../connection';

export interface Workspace {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface CreateWorkspaceData {
  id: string;
  name: string;
  description?: string;
}

export class WorkspaceRepository extends BaseRepository<Workspace> {
  constructor(db: DatabaseConnection) {
    super(db, 'workspaces');
  }

  /**
   * Find workspace by name
   */
  async findByName(name: string): Promise<Workspace | null> {
    return await this.db.queryFirst<Workspace>(
      'SELECT * FROM workspaces WHERE name = ?',
      [name]
    );
  }

  /**
   * Create new workspace with unique ID validation
   */
  async createWorkspace(data: CreateWorkspaceData): Promise<Workspace> {
    // Check if workspace ID already exists
    const existing = await this.findById(data.id);
    if (existing) {
      throw new Error(`Workspace with ID '${data.id}' already exists`);
    }

    const workspaceData = {
      ...data,
      description: data.description || null
    };
    return await this.create(workspaceData);
  }

  /**
   * Get workspaces with topic counts
   */
  async findAllWithTopicCounts(): Promise<Array<Workspace & { topic_count: number }>> {
    const result = await this.db.query<Workspace & { topic_count: number }>(`
      SELECT w.*, COUNT(t.id) as topic_count
      FROM workspaces w
      LEFT JOIN topics t ON w.id = t.workspace_id
      GROUP BY w.id
      ORDER BY w.created_at DESC
    `);

    return result.results;
  }

  /**
   * Update workspace details
   */
  async updateWorkspace(id: string, data: Partial<Pick<Workspace, 'name' | 'description'>>): Promise<Workspace | null> {
    return await this.update(id, data);
  }

  /**
   * Delete workspace and all related data (cascading)
   */
  async deleteWorkspace(id: string): Promise<boolean> {
    return await this.delete(id);
  }
}