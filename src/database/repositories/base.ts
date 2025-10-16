/**
 * Base repository with common CRUD operations
 */

import { DatabaseConnection, QueryResult } from '../connection';

export interface BaseEntity {
  id: string | number;
  created_at?: string;
}

export abstract class BaseRepository<T extends BaseEntity> {
  constructor(
    protected db: DatabaseConnection,
    protected tableName: string
  ) {}

  /**
   * Find entity by ID
   */
  async findById(id: string | number): Promise<T | null> {
    return await this.db.queryFirst<T>(
      `SELECT * FROM ${this.tableName} WHERE id = ?`,
      [id]
    );
  }

  /**
   * Find all entities with optional conditions
   */
  async findAll(conditions?: Record<string, any>): Promise<T[]> {
    let sql = `SELECT * FROM ${this.tableName}`;
    const params: any[] = [];

    if (conditions && Object.keys(conditions).length > 0) {
      const whereClause = Object.keys(conditions)
        .map(key => `${key} = ?`)
        .join(' AND ');
      sql += ` WHERE ${whereClause}`;
      params.push(...Object.values(conditions));
    }

    sql += ' ORDER BY created_at DESC';

    const result = await this.db.query<T>(sql, params);
    return result.results;
  }

  /**
   * Create new entity
   */
  async create(data: Omit<T, 'id' | 'created_at'>): Promise<T> {
    const fields = Object.keys(data);
    const placeholders = fields.map(() => '?').join(', ');
    const values = Object.values(data);

    const sql = `
      INSERT INTO ${this.tableName} (${fields.join(', ')})
      VALUES (${placeholders})
    `;

    const result = await this.db.execute(sql, values);
    
    if (!result.success) {
      throw new Error(`Failed to create ${this.tableName} record`);
    }

    // For auto-increment IDs, use the lastRowId, otherwise use the provided ID
    const id = (data as any).id || result.meta.last_row_id;
    const created = await this.findById(id);
    
    if (!created) {
      throw new Error(`Failed to retrieve created ${this.tableName} record`);
    }

    return created;
  }

  /**
   * Update entity by ID
   */
  async update(id: string | number, data: Partial<Omit<T, 'id' | 'created_at'>>): Promise<T | null> {
    const fields = Object.keys(data);
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    const values = [...Object.values(data), id];

    const sql = `
      UPDATE ${this.tableName}
      SET ${setClause}
      WHERE id = ?
    `;

    const result = await this.db.execute(sql, values);
    
    if (!result.success || result.meta.changes === 0) {
      return null;
    }

    return await this.findById(id);
  }

  /**
   * Delete entity by ID
   */
  async delete(id: string | number): Promise<boolean> {
    const result = await this.db.execute(
      `DELETE FROM ${this.tableName} WHERE id = ?`,
      [id]
    );

    return result.success && result.meta.changes > 0;
  }

  /**
   * Count entities with optional conditions
   */
  async count(conditions?: Record<string, any>): Promise<number> {
    let sql = `SELECT COUNT(*) as count FROM ${this.tableName}`;
    const params: any[] = [];

    if (conditions && Object.keys(conditions).length > 0) {
      const whereClause = Object.keys(conditions)
        .map(key => `${key} = ?`)
        .join(' AND ');
      sql += ` WHERE ${whereClause}`;
      params.push(...Object.values(conditions));
    }

    const result = await this.db.queryFirst<{ count: number }>(sql, params);
    return result?.count || 0;
  }

  /**
   * Check if entity exists by ID
   */
  async exists(id: string | number): Promise<boolean> {
    const result = await this.db.queryFirst<{ count: number }>(
      `SELECT COUNT(*) as count FROM ${this.tableName} WHERE id = ?`,
      [id]
    );
    return (result?.count || 0) > 0;
  }
}