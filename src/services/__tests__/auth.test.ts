import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthServiceImpl } from '../auth';
import { DatabaseService } from '../interfaces';
import { Env } from '../../types/env';

// Mock environment
const mockEnv: Env = {
  DB: {} as any,
  JWT_SECRET: 'test-secret-key-for-testing-only',
  ADMIN_PASSWORD_SALT: 'test-salt',
  ENVIRONMENT: 'test'
};

// Mock database service
const mockDatabaseService = {
  getAdminByUsername: vi.fn(),
  getWorkspaces: vi.fn(),
  createWorkspace: vi.fn(),
  getTopicsByWorkspace: vi.fn(),
  createTopic: vi.fn(),
  updateTopic: vi.fn(),
  getLevelsByTopic: vi.fn(),
  createLevel: vi.fn(),
  saveScore: vi.fn(),
  getScores: vi.fn(),
  logAuditAction: vi.fn()
};

describe('AuthService', () => {
  let authService: AuthServiceImpl;

  beforeEach(() => {
    authService = new AuthServiceImpl(mockEnv, mockDatabaseService);
    vi.clearAllMocks();
  });

  describe('authenticate', () => {
    it('should return success with token for valid credentials', async () => {
      // Mock admin user
      const mockAdmin = {
        id: 1,
        username: 'admin',
        passwordHash: '$2a$12$uCE7l0MnSnK7sb9PzsCspOEYYQNfwCF.oCTNOPKh2JYwUjd6xSKBC' // 'password'
      };

      vi.mocked(mockDatabaseService.getAdminByUsername).mockResolvedValue(mockAdmin);

      const result = await authService.authenticate('admin', 'password');

      expect(result.success).toBe(true);
      expect(result.token).toBeDefined();
      expect(result.error).toBeUndefined();
    });

    it('should return error for invalid username', async () => {
      vi.mocked(mockDatabaseService.getAdminByUsername).mockResolvedValue(null);

      const result = await authService.authenticate('nonexistent', 'password');

      expect(result.success).toBe(false);
      expect(result.token).toBeUndefined();
      expect(result.error).toBe('Invalid username or password');
    });

    it('should return error for invalid password', async () => {
      const mockAdmin = {
        id: 1,
        username: 'admin',
        passwordHash: '$2a$12$uCE7l0MnSnK7sb9PzsCspOEYYQNfwCF.oCTNOPKh2JYwUjd6xSKBC' // 'password'
      };

      vi.mocked(mockDatabaseService.getAdminByUsername).mockResolvedValue(mockAdmin);

      const result = await authService.authenticate('admin', 'wrongpassword');

      expect(result.success).toBe(false);
      expect(result.token).toBeUndefined();
      expect(result.error).toBe('Invalid username or password');
    });
  });

  describe('validateToken', () => {
    it('should return true for valid token', async () => {
      const token = authService.generateToken('1');
      const isValid = await authService.validateToken(token);

      expect(isValid).toBe(true);
    });

    it('should return false for invalid token', async () => {
      const isValid = await authService.validateToken('invalid-token');

      expect(isValid).toBe(false);
    });

    it('should return false for empty token', async () => {
      const isValid = await authService.validateToken('');

      expect(isValid).toBe(false);
    });
  });

  describe('generateToken', () => {
    it('should generate a valid JWT token', () => {
      const userId = '1';
      const token = authService.generateToken(userId);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
    });
  });

  describe('getUserIdFromToken', () => {
    it('should extract user ID from valid token', () => {
      const userId = '123';
      const token = authService.generateToken(userId);
      const extractedUserId = authService.getUserIdFromToken(token);

      expect(extractedUserId).toBe(userId);
    });

    it('should return null for invalid token', () => {
      const extractedUserId = authService.getUserIdFromToken('invalid-token');

      expect(extractedUserId).toBeNull();
    });
  });

  describe('hashPassword', () => {
    it('should hash password successfully', async () => {
      const password = 'testpassword';
      const hash = await authService.hashPassword(password);

      expect(hash).toBeDefined();
      expect(hash).not.toBe(password);
      expect(hash.startsWith('$2a$')).toBe(true); // bcrypt hash format
    });
  });
});