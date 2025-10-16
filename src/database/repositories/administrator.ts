/**
 * Administrator repository for authentication management
 */

import { BaseRepository } from './base';
import { DatabaseConnection } from '../connection';

export interface Administrator {
  id: number;
  username: string;
  password_hash: string;
  created_at: string;
}

export interface CreateAdministratorData {
  username: string;
  password_hash: string;
}

export class AdministratorRepository extends BaseRepository<Administrator> {
  constructor(db: DatabaseConnection) {
    super(db, 'administrators');
  }

  /**
   * Find administrator by username
   */
  async findByUsername(username: string): Promise<Administrator | null> {
    return await this.db.queryFirst<Administrator>(
      'SELECT * FROM administrators WHERE username = ?',
      [username]
    );
  }

  /**
   * Create new administrator with unique username validation
   */
  async createAdministrator(data: CreateAdministratorData): Promise<Administrator> {
    // Check if username already exists
    const existing = await this.findByUsername(data.username);
    if (existing) {
      throw new Error(`Administrator with username '${data.username}' already exists`);
    }

    return await this.create(data);
  }

  /**
   * Update administrator password
   */
  async updatePassword(id: number, passwordHash: string): Promise<Administrator | null> {
    return await this.update(id, { password_hash: passwordHash });
  }

  /**
   * Validate administrator credentials
   */
  async validateCredentials(username: string, passwordHash: string): Promise<Administrator | null> {
    return await this.db.queryFirst<Administrator>(
      'SELECT * FROM administrators WHERE username = ? AND password_hash = ?',
      [username, passwordHash]
    );
  }
}