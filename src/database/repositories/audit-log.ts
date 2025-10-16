/**
 * Audit log repository for tracking administrative actions
 */

import { BaseRepository } from './base';
import { DatabaseConnection } from '../connection';

export interface AuditLog {
  id: number;
  admin_id: number | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  details: string | null;
  created_at: string;
}

export interface CreateAuditLogData {
  admin_id?: number;
  action: string;
  resource_type: string;
  resource_id?: string;
  details?: string | object;
}

export interface AuditLogFilters {
  admin_id?: number;
  action?: string;
  resource_type?: string;
  resource_id?: string;
  from_date?: string;
  to_date?: string;
}

export class AuditLogRepository extends BaseRepository<AuditLog> {
  constructor(db: DatabaseConnection) {
    super(db, 'audit_logs');
  }

  /**
   * Create new audit log entry
   */
  async createLog(data: CreateAuditLogData): Promise<AuditLog> {
    // Convert details object to JSON string if needed
    const logData = {
      ...data,
      admin_id: data.admin_id || null,
      resource_id: data.resource_id || null,
      details: typeof data.details === 'object' 
        ? JSON.stringify(data.details) 
        : data.details || null
    };

    return await this.create(logData);
  }

  /**
   * Log administrative action
   */
  async logAction(
    adminId: number | undefined,
    action: string,
    resourceType: string,
    resourceId?: string,
    details?: any
  ): Promise<void> {
    await this.createLog({
      admin_id: adminId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      details
    });
  }

  /**
   * Find audit logs with filters
   */
  async findWithFilters(filters: AuditLogFilters = {}): Promise<Array<AuditLog & { admin_username?: string }>> {
    let sql = `
      SELECT al.*, a.username as admin_username
      FROM audit_logs al
      LEFT JOIN administrators a ON al.admin_id = a.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (filters.admin_id) {
      sql += ' AND al.admin_id = ?';
      params.push(filters.admin_id);
    }

    if (filters.action) {
      sql += ' AND al.action = ?';
      params.push(filters.action);
    }

    if (filters.resource_type) {
      sql += ' AND al.resource_type = ?';
      params.push(filters.resource_type);
    }

    if (filters.resource_id) {
      sql += ' AND al.resource_id = ?';
      params.push(filters.resource_id);
    }

    if (filters.from_date) {
      sql += ' AND al.created_at >= ?';
      params.push(filters.from_date);
    }

    if (filters.to_date) {
      sql += ' AND al.created_at <= ?';
      params.push(filters.to_date);
    }

    sql += ' ORDER BY al.created_at DESC';

    const result = await this.db.query<AuditLog & { admin_username?: string }>(sql, params);
    return result.results;
  }

  /**
   * Get audit logs for a specific resource
   */
  async findByResource(resourceType: string, resourceId: string): Promise<Array<AuditLog & { admin_username?: string }>> {
    return await this.findWithFilters({ resource_type: resourceType, resource_id: resourceId });
  }

  /**
   * Get recent audit logs
   */
  async getRecentLogs(limit: number = 50): Promise<Array<AuditLog & { admin_username?: string }>> {
    const result = await this.db.query<AuditLog & { admin_username?: string }>(`
      SELECT al.*, a.username as admin_username
      FROM audit_logs al
      LEFT JOIN administrators a ON al.admin_id = a.id
      ORDER BY al.created_at DESC
      LIMIT ?
    `, [limit]);

    return result.results;
  }

  /**
   * Get audit log statistics
   */
  async getStatistics(days: number = 30): Promise<{
    total_actions: number;
    unique_admins: number;
    actions_by_type: Array<{ action: string; count: number }>;
    actions_by_resource: Array<{ resource_type: string; count: number }>;
  }> {
    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - days);
    const fromDateStr = fromDate.toISOString();

    // Total actions and unique admins
    const totals = await this.db.queryFirst<{ total_actions: number; unique_admins: number }>(`
      SELECT 
        COUNT(*) as total_actions,
        COUNT(DISTINCT admin_id) as unique_admins
      FROM audit_logs
      WHERE created_at >= ?
    `, [fromDateStr]);

    // Actions by type
    const actionsByType = await this.db.query<{ action: string; count: number }>(`
      SELECT action, COUNT(*) as count
      FROM audit_logs
      WHERE created_at >= ?
      GROUP BY action
      ORDER BY count DESC
    `, [fromDateStr]);

    // Actions by resource type
    const actionsByResource = await this.db.query<{ resource_type: string; count: number }>(`
      SELECT resource_type, COUNT(*) as count
      FROM audit_logs
      WHERE created_at >= ?
      GROUP BY resource_type
      ORDER BY count DESC
    `, [fromDateStr]);

    return {
      total_actions: totals?.total_actions || 0,
      unique_admins: totals?.unique_admins || 0,
      actions_by_type: actionsByType.results,
      actions_by_resource: actionsByResource.results
    };
  }

  /**
   * Clean up old audit logs
   */
  async cleanupOldLogs(daysToKeep: number = 365): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
    const cutoffDateStr = cutoffDate.toISOString();

    const result = await this.db.execute(
      'DELETE FROM audit_logs WHERE created_at < ?',
      [cutoffDateStr]
    );

    return result.meta.changes || 0;
  }
}