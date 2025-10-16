import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AuthService } from './interfaces';
import { AuthResult, Administrator } from '../types/models';
import { Env } from '../types/env';
import { DatabaseService } from './interfaces';
import { ERROR_MESSAGES } from '../utils/constants';

export class AuthServiceImpl implements AuthService {
  private env: Env;
  private databaseService: DatabaseService;
  private loginAttempts: Map<string, { count: number; lastAttempt: number }> = new Map();
  private readonly MAX_LOGIN_ATTEMPTS = 5;
  private readonly RATE_LIMIT_WINDOW = 15 * 60 * 1000; // 15 minutes in milliseconds
  private readonly JWT_EXPIRY = '24h';

  constructor(env: Env, databaseService: DatabaseService) {
    this.env = env;
    this.databaseService = databaseService;
  }

  /**
   * Authenticate user with username and password
   */
  async authenticate(username: string, password: string): Promise<AuthResult> {
    try {
      // Check rate limiting
      if (this.isRateLimited(username)) {
        return {
          success: false,
          error: 'Too many login attempts. Please try again later.'
        };
      }

      // Get admin user from database
      const admin = await this.databaseService.getAdminByUsername(username);
      
      if (!admin) {
        this.recordFailedAttempt(username);
        return {
          success: false,
          error: ERROR_MESSAGES.INVALID_CREDENTIALS
        };
      }

      // Verify password
      const isValidPassword = await this.verifyPassword(password, admin.passwordHash);
      
      if (!isValidPassword) {
        this.recordFailedAttempt(username);
        return {
          success: false,
          error: ERROR_MESSAGES.INVALID_CREDENTIALS
        };
      }

      // Clear failed attempts on successful login
      this.clearFailedAttempts(username);

      // Generate JWT token
      const token = this.generateToken(admin.id.toString());

      return {
        success: true,
        token
      };
    } catch (error) {
      console.error('Authentication error:', error);
      return {
        success: false,
        error: 'Authentication failed'
      };
    }
  }

  /**
   * Validate JWT token
   */
  async validateToken(token: string): Promise<boolean> {
    try {
      const decoded = jwt.verify(token, this.env.JWT_SECRET) as { userId: string; exp: number };
      
      // Check if token is expired (jwt.verify should handle this, but double-check)
      if (decoded.exp && decoded.exp < Date.now() / 1000) {
        return false;
      }

      return true;
    } catch (error) {
      console.error('Token validation error:', error);
      return false;
    }
  }

  /**
   * Generate JWT token for user
   */
  generateToken(userId: string): string {
    const payload = {
      userId,
      iat: Math.floor(Date.now() / 1000)
    };

    return jwt.sign(payload, this.env.JWT_SECRET, {
      expiresIn: this.JWT_EXPIRY
    });
  }

  /**
   * Extract user ID from valid token
   */
  getUserIdFromToken(token: string): string | null {
    try {
      const decoded = jwt.verify(token, this.env.JWT_SECRET) as { userId: string };
      return decoded.userId;
    } catch (error) {
      return null;
    }
  }

  /**
   * Hash password using bcrypt
   */
  async hashPassword(password: string): Promise<string> {
    const saltRounds = 12;
    return bcrypt.hash(password, saltRounds);
  }

  /**
   * Verify password against hash
   */
  private async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Check if user is rate limited
   */
  private isRateLimited(username: string): boolean {
    const attempts = this.loginAttempts.get(username);
    
    if (!attempts) {
      return false;
    }

    const now = Date.now();
    const timeSinceLastAttempt = now - attempts.lastAttempt;

    // Reset attempts if rate limit window has passed
    if (timeSinceLastAttempt > this.RATE_LIMIT_WINDOW) {
      this.loginAttempts.delete(username);
      return false;
    }

    return attempts.count >= this.MAX_LOGIN_ATTEMPTS;
  }

  /**
   * Record failed login attempt
   */
  private recordFailedAttempt(username: string): void {
    const now = Date.now();
    const attempts = this.loginAttempts.get(username);

    if (!attempts) {
      this.loginAttempts.set(username, { count: 1, lastAttempt: now });
    } else {
      // Reset count if outside rate limit window
      if (now - attempts.lastAttempt > this.RATE_LIMIT_WINDOW) {
        this.loginAttempts.set(username, { count: 1, lastAttempt: now });
      } else {
        attempts.count++;
        attempts.lastAttempt = now;
      }
    }
  }

  /**
   * Clear failed attempts for user
   */
  private clearFailedAttempts(username: string): void {
    this.loginAttempts.delete(username);
  }

  /**
   * Clean up old rate limit entries (should be called periodically)
   */
  cleanupRateLimitEntries(): void {
    const now = Date.now();
    
    for (const [username, attempts] of this.loginAttempts.entries()) {
      if (now - attempts.lastAttempt > this.RATE_LIMIT_WINDOW) {
        this.loginAttempts.delete(username);
      }
    }
  }
}