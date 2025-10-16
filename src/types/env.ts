export interface Env {
  DB: D1Database;
  JWT_SECRET: string;
  ADMIN_PASSWORD_SALT: string;
  ENVIRONMENT: string;
  LOG_LEVEL?: string;
}