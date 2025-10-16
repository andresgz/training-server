import { Env } from '../types/env';
import { ErrorResponse } from '../types/api';
import { HTTP_STATUS, ERROR_MESSAGES } from '../utils/constants';
import { AuthServiceImpl } from '../services/auth';
import { DatabaseService } from '../services/interfaces';

export interface AuthContext {
  userId?: string;
  isAuthenticated: boolean;
  isAdmin: boolean;
}

export class AuthMiddleware {
  private env: Env;
  private authService: AuthServiceImpl;

  constructor(env: Env, databaseService: DatabaseService) {
    this.env = env;
    this.authService = new AuthServiceImpl(env, databaseService);
  }

  /**
   * Middleware to protect admin routes
   */
  async authenticate(request: Request): Promise<AuthContext> {
    try {
      // Extract token from Authorization header
      const authHeader = request.headers.get('Authorization');
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return {
          isAuthenticated: false,
          isAdmin: false
        };
      }

      const token = authHeader.substring(7); // Remove 'Bearer ' prefix
      
      // Validate token
      const isValidToken = await this.authService.validateToken(token);
      
      if (!isValidToken) {
        return {
          isAuthenticated: false,
          isAdmin: false
        };
      }

      // Extract user ID from token
      const userId = this.authService.getUserIdFromToken(token);
      
      if (!userId) {
        return {
          isAuthenticated: false,
          isAdmin: false
        };
      }

      return {
        userId,
        isAuthenticated: true,
        isAdmin: true // All authenticated users are admins in this system
      };

    } catch (error) {
      console.error('Authentication middleware error:', error);
      return {
        isAuthenticated: false,
        isAdmin: false
      };
    }
  }

  /**
   * Middleware to require authentication
   */
  async requireAuth(request: Request): Promise<{ context: AuthContext; response?: Response }> {
    const context = await this.authenticate(request);
    
    if (!context.isAuthenticated) {
      return {
        context,
        response: this.createUnauthorizedResponse()
      };
    }

    return { context };
  }

  /**
   * Middleware to require admin role
   */
  async requireAdmin(request: Request): Promise<{ context: AuthContext; response?: Response }> {
    const context = await this.authenticate(request);
    
    if (!context.isAuthenticated || !context.isAdmin) {
      return {
        context,
        response: this.createUnauthorizedResponse()
      };
    }

    return { context };
  }

  /**
   * Extract auth context without requiring authentication (for optional auth)
   */
  async getAuthContext(request: Request): Promise<AuthContext> {
    return await this.authenticate(request);
  }

  /**
   * Creates an unauthorized response
   */
  createUnauthorizedResponse(): Response {
    const error: ErrorResponse = {
      error: 'Unauthorized',
      message: ERROR_MESSAGES.UNAUTHORIZED,
      code: HTTP_STATUS.UNAUTHORIZED
    };
    
    return new Response(JSON.stringify(error), {
      status: HTTP_STATUS.UNAUTHORIZED,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
      }
    });
  }

  /**
   * Creates a forbidden response (for authenticated but unauthorized users)
   */
  createForbiddenResponse(): Response {
    const error: ErrorResponse = {
      error: 'Forbidden',
      message: 'Insufficient permissions to access this resource',
      code: HTTP_STATUS.FORBIDDEN || 403
    };
    
    return new Response(JSON.stringify(error), {
      status: 403,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
      }
    });
  }

  /**
   * Validate request rate limiting (basic implementation)
   */
  private rateLimitMap = new Map<string, { count: number; resetTime: number }>();
  private readonly RATE_LIMIT_REQUESTS = 100; // requests per window
  private readonly RATE_LIMIT_WINDOW = 15 * 60 * 1000; // 15 minutes

  checkRateLimit(clientId: string): boolean {
    const now = Date.now();
    const clientData = this.rateLimitMap.get(clientId);

    if (!clientData || now > clientData.resetTime) {
      // Reset or initialize rate limit
      this.rateLimitMap.set(clientId, {
        count: 1,
        resetTime: now + this.RATE_LIMIT_WINDOW
      });
      return true;
    }

    if (clientData.count >= this.RATE_LIMIT_REQUESTS) {
      return false; // Rate limit exceeded
    }

    clientData.count++;
    return true;
  }

  /**
   * Create rate limit exceeded response
   */
  createRateLimitResponse(): Response {
    const error: ErrorResponse = {
      error: 'Rate Limit Exceeded',
      message: 'Too many requests. Please try again later.',
      code: 429
    };
    
    return new Response(JSON.stringify(error), {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Retry-After': '900' // 15 minutes
      }
    });
  }

  /**
   * Clean up expired rate limit entries
   */
  cleanupRateLimit(): void {
    const now = Date.now();
    for (const [clientId, data] of this.rateLimitMap.entries()) {
      if (now > data.resetTime) {
        this.rateLimitMap.delete(clientId);
      }
    }
  }
}