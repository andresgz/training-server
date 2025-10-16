/**
 * Database connection utilities for Cloudflare D1
 */

export interface DatabaseBinding {
  prepare(query: string): D1PreparedStatement;
  dump(): Promise<ArrayBuffer>;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
  exec(query: string): Promise<D1ExecResult>;
}

export interface QueryResult<T = any> {
  results: T[];
  success: boolean;
  meta: {
    duration: number;
    rows_read: number;
    rows_written: number;
  };
}

export class DatabaseConnection {
  constructor(private db: DatabaseBinding) {}

  /**
   * Execute a prepared statement and return results
   */
  async query<T = any>(sql: string, params: any[] = []): Promise<QueryResult<T>> {
    try {
      const stmt = this.db.prepare(sql);
      const result = await stmt.bind(...params).all();
      
      return {
        results: result.results as T[],
        success: result.success,
        meta: result.meta
      };
    } catch (error) {
      throw new DatabaseError(`Query failed: ${error instanceof Error ? error.message : String(error)}`, sql, params);
    }
  }

  /**
   * Execute a prepared statement and return first result
   */
  async queryFirst<T = any>(sql: string, params: any[] = []): Promise<T | null> {
    try {
      const stmt = this.db.prepare(sql);
      const result = await stmt.bind(...params).first();
      
      return result as T | null;
    } catch (error) {
      throw new DatabaseError(`Query first failed: ${error instanceof Error ? error.message : String(error)}`, sql, params);
    }
  }

  /**
   * Execute a prepared statement for insert/update/delete operations
   */
  async execute(sql: string, params: any[] = []): Promise<D1Result> {
    try {
      const stmt = this.db.prepare(sql);
      const result = await stmt.bind(...params).run();
      
      if (!result.success) {
        throw new Error('Statement execution failed');
      }
      
      return result;
    } catch (error) {
      throw new DatabaseError(`Execute failed: ${error instanceof Error ? error.message : String(error)}`, sql, params);
    }
  }

  /**
   * Execute multiple statements in a transaction
   */
  async batch(statements: Array<{ sql: string; params?: any[] }>): Promise<D1Result[]> {
    try {
      const preparedStatements = statements.map(({ sql, params = [] }) => 
        this.db.prepare(sql).bind(...params)
      );
      
      const results = await this.db.batch(preparedStatements);
      
      // Check if any statement failed
      const failedResult = results.find(result => !result.success);
      if (failedResult) {
        throw new Error(`Batch execution failed: ${failedResult.error}`);
      }
      
      return results;
    } catch (error) {
      throw new DatabaseError(`Batch execution failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Execute raw SQL (for migrations and schema operations)
   */
  async exec(sql: string): Promise<D1ExecResult> {
    try {
      return await this.db.exec(sql);
    } catch (error) {
      throw new DatabaseError(`Exec failed: ${error instanceof Error ? error.message : String(error)}`, sql);
    }
  }
}

export class DatabaseError extends Error {
  constructor(
    message: string,
    public sql?: string,
    public params?: any[]
  ) {
    super(message);
    this.name = 'DatabaseError';
  }
}

/**
 * Create a database connection instance
 */
export function createDatabaseConnection(db: DatabaseBinding): DatabaseConnection {
  return new DatabaseConnection(db);
}