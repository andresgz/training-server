import { Env } from './types/env';
import { ErrorResponse } from './types/api';
import { AuthServiceImpl } from './services/auth';
import { DatabaseService } from './database/service';
import { HTTP_STATUS, ERROR_MESSAGES } from './utils/constants';
import { AuthMiddleware, AuthContext } from './middleware/auth';
import { ServiceFactory } from './services/service-factory';

export class Router {
  private env: Env;
  private authService: AuthServiceImpl;
  private authMiddleware: AuthMiddleware;
  private databaseService: DatabaseService;
  private serviceFactory: ServiceFactory;

  constructor(env: Env, databaseService: DatabaseService) {
    this.env = env;
    this.databaseService = databaseService;
    this.authService = new AuthServiceImpl(env, databaseService);
    this.authMiddleware = new AuthMiddleware(env, databaseService);
    this.serviceFactory = new ServiceFactory(env, databaseService);
  }

  async handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    try {
      // CORS headers for all responses
      const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      };

      // Handle preflight requests
      if (method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
      }

      // Basic rate limiting based on IP (for admin routes)
      if (path.startsWith('/admin/')) {
        const clientIP = request.headers.get('CF-Connecting-IP') || 
                        request.headers.get('X-Forwarded-For') || 
                        'unknown';
        
        if (!this.authMiddleware.checkRateLimit(clientIP)) {
          return this.authMiddleware.createRateLimitResponse();
        }
      }

      // Route matching
      if (path.startsWith('/api/')) {
        return this.handleApiRoutes(request, path, method, corsHeaders);
      }

      if (path.startsWith('/admin/')) {
        return this.handleAdminRoutes(request, path, method, corsHeaders);
      }

      return this.notFound(corsHeaders);
    } catch (error) {
      return this.handleError(error);
    }
  }

  private async handleApiRoutes(request: Request, path: string, method: string, corsHeaders: Record<string, string>): Promise<Response> {
    const url = new URL(request.url);
    
    try {
      // GET /api/workspaces - List all workspaces
      if (path === '/api/workspaces' && method === 'GET') {
        return this.handleGetWorkspaces(corsHeaders);
      }

      // GET /api/workspaces/{id}/topics - List topics in workspace
      const workspaceTopicsMatch = path.match(/^\/api\/workspaces\/([^\/]+)\/topics$/);
      if (workspaceTopicsMatch && method === 'GET') {
        const workspaceId = decodeURIComponent(workspaceTopicsMatch[1]);
        return this.handleGetWorkspaceTopics(workspaceId, corsHeaders);
      }

      // GET /api/topics/{id}/levels - List levels in topic
      const topicLevelsMatch = path.match(/^\/api\/topics\/([^\/]+)\/levels$/);
      if (topicLevelsMatch && method === 'GET') {
        const topicId = decodeURIComponent(topicLevelsMatch[1]);
        return this.handleGetTopicLevels(topicId, corsHeaders);
      }

      // GET /api/evaluation/{workspace}/{topic}/{level} - Get evaluation content
      const evaluationMatch = path.match(/^\/api\/evaluation\/([^\/]+)\/([^\/]+)\/([^\/]+)$/);
      if (evaluationMatch && method === 'GET') {
        const workspace = decodeURIComponent(evaluationMatch[1]);
        const topic = decodeURIComponent(evaluationMatch[2]);
        const level = decodeURIComponent(evaluationMatch[3]);
        const lang = url.searchParams.get('lang') || 'en';
        return this.handleGetEvaluation(workspace, topic, level, lang, corsHeaders);
      }

      // POST /api/evaluation/submit - Submit evaluation answers
      if (path === '/api/evaluation/submit' && method === 'POST') {
        return this.handleSubmitEvaluation(request, corsHeaders);
      }

      // GET /api/scores - Get all scores with filtering
      if (path === '/api/scores' && method === 'GET') {
        return this.handleGetScores(url.searchParams, corsHeaders);
      }

      // GET /api/leaderboard - Get leaderboard with ranking
      if (path === '/api/leaderboard' && method === 'GET') {
        return this.handleGetLeaderboard(url.searchParams, corsHeaders);
      }

      return this.notFound(corsHeaders);
    } catch (error) {
      console.error('API route error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'An error occurred processing the request',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminRoutes(request: Request, path: string, method: string, corsHeaders: Record<string, string>): Promise<Response> {
    // Handle login endpoint (no auth required)
    if (path === '/admin/login' && method === 'POST') {
      return this.handleLogin(request, corsHeaders);
    }

    // All other admin routes require authentication
    const authResult = await this.authMiddleware.requireAdmin(request);
    if (authResult.response) {
      return authResult.response;
    }

    // Handle authenticated admin routes
    return this.handleProtectedAdminRoutes(request, path, method, corsHeaders, authResult.context);
  }

  private async handleProtectedAdminRoutes(
    request: Request, 
    path: string, 
    method: string, 
    corsHeaders: Record<string, string>,
    authContext: AuthContext
  ): Promise<Response> {
    // POST /admin/logout - Logout (invalidate token)
    if (path === '/admin/logout' && method === 'POST') {
      return this.handleLogout(request, corsHeaders);
    }

    // GET /admin/profile - Get current admin profile
    if (path === '/admin/profile' && method === 'GET') {
      return this.handleGetAdminProfile(authContext, corsHeaders);
    }

    // POST /admin/users - Create new admin user
    if (path === '/admin/users' && method === 'POST') {
      return this.handleCreateAdminUser(request, authContext, corsHeaders);
    }

    // GET /admin/users - List admin users
    if (path === '/admin/users' && method === 'GET') {
      return this.handleListAdminUsers(corsHeaders);
    }

    // PUT /admin/users/{id}/password - Update admin password
    const updatePasswordMatch = path.match(/^\/admin\/users\/(\d+)\/password$/);
    if (updatePasswordMatch && method === 'PUT') {
      const userId = parseInt(updatePasswordMatch[1]);
      return this.handleUpdateAdminPassword(request, userId, authContext, corsHeaders);
    }

    // GET /admin/workspaces - List workspaces with management info
    if (path === '/admin/workspaces' && method === 'GET') {
      return this.handleAdminGetWorkspaces(corsHeaders);
    }

    // POST /admin/workspaces - Create new workspace
    if (path === '/admin/workspaces' && method === 'POST') {
      return this.handleAdminCreateWorkspace(request, authContext, corsHeaders);
    }

    // PUT /admin/workspaces/{id} - Update workspace
    const updateWorkspaceMatch = path.match(/^\/admin\/workspaces\/([^\/]+)$/);
    if (updateWorkspaceMatch && method === 'PUT') {
      const workspaceId = decodeURIComponent(updateWorkspaceMatch[1]);
      return this.handleAdminUpdateWorkspace(request, workspaceId, authContext, corsHeaders);
    }

    // DELETE /admin/workspaces/{id} - Delete workspace
    if (updateWorkspaceMatch && method === 'DELETE') {
      const workspaceId = decodeURIComponent(updateWorkspaceMatch[1]);
      return this.handleAdminDeleteWorkspace(workspaceId, authContext, corsHeaders);
    }

    // GET /admin/workspaces/{id}/topics - List topics in workspace for admin
    const adminWorkspaceTopicsMatch = path.match(/^\/admin\/workspaces\/([^\/]+)\/topics$/);
    if (adminWorkspaceTopicsMatch && method === 'GET') {
      const workspaceId = decodeURIComponent(adminWorkspaceTopicsMatch[1]);
      return this.handleAdminGetWorkspaceTopics(workspaceId, corsHeaders);
    }

    // POST /admin/workspaces/{id}/topics - Create topic in workspace
    if (adminWorkspaceTopicsMatch && method === 'POST') {
      const workspaceId = decodeURIComponent(adminWorkspaceTopicsMatch[1]);
      return this.handleAdminCreateTopic(request, workspaceId, authContext, corsHeaders);
    }

    // POST /admin/topics - Create new topic
    if (path === '/admin/topics' && method === 'POST') {
      return this.handleAdminCreateTopicDirect(request, authContext, corsHeaders);
    }

    // PUT /admin/topics/{id} - Update topic configuration
    const updateTopicMatch = path.match(/^\/admin\/topics\/([^\/]+)$/);
    if (updateTopicMatch && method === 'PUT') {
      const topicId = decodeURIComponent(updateTopicMatch[1]);
      return this.handleAdminUpdateTopic(request, topicId, authContext, corsHeaders);
    }

    // DELETE /admin/topics/{id} - Delete topic
    if (updateTopicMatch && method === 'DELETE') {
      const topicId = decodeURIComponent(updateTopicMatch[1]);
      return this.handleAdminDeleteTopic(topicId, authContext, corsHeaders);
    }

    // GET /admin/topics/{id}/levels - List levels in topic for admin
    const adminTopicLevelsMatch = path.match(/^\/admin\/topics\/([^\/]+)\/levels$/);
    if (adminTopicLevelsMatch && method === 'GET') {
      const topicId = decodeURIComponent(adminTopicLevelsMatch[1]);
      return this.handleAdminGetTopicLevels(topicId, corsHeaders);
    }

    // POST /admin/topics/{id}/levels - Create level in topic
    if (adminTopicLevelsMatch && method === 'POST') {
      const topicId = decodeURIComponent(adminTopicLevelsMatch[1]);
      return this.handleAdminCreateLevel(request, topicId, authContext, corsHeaders);
    }

    // POST /admin/levels - Create new level
    if (path === '/admin/levels' && method === 'POST') {
      return this.handleAdminCreateLevelDirect(request, authContext, corsHeaders);
    }

    // PUT /admin/levels/{id} - Update level
    const updateLevelMatch = path.match(/^\/admin\/levels\/([^\/]+)$/);
    if (updateLevelMatch && method === 'PUT') {
      const levelId = decodeURIComponent(updateLevelMatch[1]);
      return this.handleAdminUpdateLevel(request, levelId, authContext, corsHeaders);
    }

    // DELETE /admin/levels/{id} - Delete level
    if (updateLevelMatch && method === 'DELETE') {
      const levelId = decodeURIComponent(updateLevelMatch[1]);
      return this.handleAdminDeleteLevel(levelId, authContext, corsHeaders);
    }
    
    return this.notImplemented(corsHeaders);
  }

  private async handleLogin(request: Request, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as { username?: string; password?: string };
      
      // Validate request body
      if (!body.username || !body.password) {
        const error: ErrorResponse = {
          error: 'Bad Request',
          message: 'Username and password are required',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(error), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Authenticate user
      const authResult = await this.authService.authenticate(body.username, body.password);

      if (!authResult.success) {
        const error: ErrorResponse = {
          error: 'Unauthorized',
          message: authResult.error || ERROR_MESSAGES.INVALID_CREDENTIALS,
          code: HTTP_STATUS.UNAUTHORIZED
        };
        return new Response(JSON.stringify(error), {
          status: HTTP_STATUS.UNAUTHORIZED,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Return success response with token
      const response = {
        success: true,
        token: authResult.token,
        message: 'Login successful'
      };

      return new Response(JSON.stringify(response), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Login error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Login failed due to server error',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private notFound(corsHeaders: Record<string, string>): Response {
    const error: ErrorResponse = {
      error: 'Not Found',
      message: 'The requested resource was not found',
      code: 404
    };
    return new Response(JSON.stringify(error), {
      status: 404,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders
      }
    });
  }

  private notImplemented(corsHeaders: Record<string, string>): Response {
    const error: ErrorResponse = {
      error: 'Not Implemented',
      message: 'This endpoint is not yet implemented',
      code: 501
    };
    return new Response(JSON.stringify(error), {
      status: 501,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders
      }
    });
  }

  private async handleGetWorkspaces(corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const workspaces = await this.databaseService.getWorkspaces();
      
      return new Response(JSON.stringify({
        success: true,
        data: workspaces
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Error fetching workspaces:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to fetch workspaces',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleGetWorkspaceTopics(workspaceId: string, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const topics = await this.databaseService.getTopicsByWorkspace(workspaceId);
      
      return new Response(JSON.stringify({
        success: true,
        data: topics
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Error fetching workspace topics:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to fetch topics for workspace',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleGetTopicLevels(topicId: string, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const levels = await this.databaseService.getLevelsByTopic(topicId);
      
      return new Response(JSON.stringify({
        success: true,
        data: levels
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Error fetching topic levels:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to fetch levels for topic',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleGetEvaluation(workspace: string, topic: string, level: string, lang: string, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      // Validate language parameter
      if (!['en', 'es'].includes(lang)) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Language must be either "en" or "es"',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const evaluationService = this.serviceFactory.createEvaluationService();
      const evaluation = await evaluationService.getEvaluation(workspace, topic, level, lang);
      
      return new Response(JSON.stringify({
        success: true,
        data: evaluation
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Error fetching evaluation:', error);
      
      // Handle specific error cases
      if (error instanceof Error) {
        if (error.message.includes('not found') || error.message.includes('does not exist')) {
          const errorResponse: ErrorResponse = {
            error: 'Not Found',
            message: error.message,
            code: HTTP_STATUS.NOT_FOUND
          };
          return new Response(JSON.stringify(errorResponse), {
            status: HTTP_STATUS.NOT_FOUND,
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders
            }
          });
        }
      }

      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to fetch evaluation content',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleSubmitEvaluation(request: Request, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as {
        participantName?: string;
        answers?: Array<{ questionId: string; selectedAnswer: number }>;
        evaluationId?: string;
      };

      // Validate request body
      if (!body.participantName || !body.answers || !body.evaluationId) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'participantName, answers, and evaluationId are required',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const evaluationService = this.serviceFactory.createEvaluationService();
      const result = await evaluationService.submitEvaluation(
        body.participantName,
        body.answers,
        body.evaluationId
      );
      
      return new Response(JSON.stringify({
        success: true,
        data: result
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Error submitting evaluation:', error);
      
      if (error instanceof Error) {
        if (error.message.includes('not found') || error.message.includes('Invalid evaluation')) {
          const errorResponse: ErrorResponse = {
            error: 'Bad Request',
            message: error.message,
            code: HTTP_STATUS.BAD_REQUEST
          };
          return new Response(JSON.stringify(errorResponse), {
            status: HTTP_STATUS.BAD_REQUEST,
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders
            }
          });
        }
      }

      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to submit evaluation',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleGetScores(searchParams: URLSearchParams, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const filters = {
        workspace: searchParams.get('workspace') || undefined,
        topic: searchParams.get('topic') || undefined,
        level: searchParams.get('level') || undefined,
        language: searchParams.get('language') || undefined,
        participantName: searchParams.get('participantName') || undefined
      };

      const scoreService = this.serviceFactory.createScoreService();
      const scores = await scoreService.getScores(filters);
      
      return new Response(JSON.stringify({
        success: true,
        data: scores
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Error fetching scores:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to fetch scores',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleGetLeaderboard(searchParams: URLSearchParams, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const filters = {
        workspace: searchParams.get('workspace') || undefined,
        topic: searchParams.get('topic') || undefined,
        level: searchParams.get('level') || undefined,
        language: searchParams.get('language') || undefined
      };

      const scoreService = this.serviceFactory.createScoreService();
      const leaderboard = await scoreService.getLeaderboard(filters);
      
      return new Response(JSON.stringify({
        success: true,
        data: leaderboard
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to fetch leaderboard',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleLogout(request: Request, corsHeaders: Record<string, string>): Promise<Response> {
    // In a JWT-based system, logout is typically handled client-side by removing the token
    // However, we can provide a logout endpoint for consistency and future token blacklisting
    
    try {
      const response = {
        success: true,
        message: 'Logout successful'
      };

      return new Response(JSON.stringify(response), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Logout error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Logout failed due to server error',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleGetAdminProfile(authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      if (!authContext.userId) {
        const errorResponse: ErrorResponse = {
          error: 'Unauthorized',
          message: 'Invalid authentication context',
          code: HTTP_STATUS.UNAUTHORIZED
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.UNAUTHORIZED,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const admin = await this.databaseService.getAdminById(parseInt(authContext.userId));
      
      if (!admin) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Administrator not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Return admin profile without password hash
      const profile = {
        id: admin.id,
        username: admin.username,
        created_at: admin.created_at
      };

      return new Response(JSON.stringify({
        success: true,
        data: profile
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Get admin profile error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to fetch admin profile',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleCreateAdminUser(request: Request, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as { username?: string; password?: string };
      
      // Validate request body
      if (!body.username || !body.password) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Username and password are required',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Validate password strength
      if (body.password.length < 8) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Password must be at least 8 characters long',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Hash password
      const passwordHash = await this.authService.hashPassword(body.password);

      // Create admin user
      const newAdmin = await this.databaseService.createAdmin(body.username, passwordHash);

      // Log audit action
      if (authContext.userId) {
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'CREATE',
          'administrator',
          newAdmin.id.toString(),
          `Created new administrator: ${body.username}`
        );
      }

      // Return created admin without password hash
      const adminResponse = {
        id: newAdmin.id,
        username: newAdmin.username,
        created_at: newAdmin.created_at
      };

      return new Response(JSON.stringify({
        success: true,
        data: adminResponse,
        message: 'Administrator created successfully'
      }), {
        status: HTTP_STATUS.CREATED || 201,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Create admin user error:', error);
      
      if (error instanceof Error && error.message.includes('already exists')) {
        const errorResponse: ErrorResponse = {
          error: 'Conflict',
          message: error.message,
          code: 409
        };
        return new Response(JSON.stringify(errorResponse), {
          status: 409,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to create administrator',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleListAdminUsers(corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const admins = await this.databaseService.getAllAdmins();
      
      // Return admins without password hashes
      const adminList = admins.map(admin => ({
        id: admin.id,
        username: admin.username,
        created_at: admin.created_at
      }));

      return new Response(JSON.stringify({
        success: true,
        data: adminList
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('List admin users error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to fetch administrators',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleUpdateAdminPassword(request: Request, userId: number, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as { password?: string; currentPassword?: string };
      
      // Validate request body
      if (!body.password) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'New password is required',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Validate password strength
      if (body.password.length < 8) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Password must be at least 8 characters long',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Check if admin exists
      const admin = await this.databaseService.getAdminById(userId);
      if (!admin) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Administrator not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // If updating own password, require current password
      if (authContext.userId && parseInt(authContext.userId) === userId && !body.currentPassword) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Current password is required when updating your own password',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Verify current password if provided
      if (body.currentPassword) {
        const authResult = await this.authService.authenticate(admin.username, body.currentPassword);
        if (!authResult.success) {
          const errorResponse: ErrorResponse = {
            error: 'Unauthorized',
            message: 'Current password is incorrect',
            code: HTTP_STATUS.UNAUTHORIZED
          };
          return new Response(JSON.stringify(errorResponse), {
            status: HTTP_STATUS.UNAUTHORIZED,
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders
            }
          });
        }
      }

      // Hash new password
      const passwordHash = await this.authService.hashPassword(body.password);

      // Update password
      await this.databaseService.updateAdminPassword(userId, passwordHash);

      // Log audit action
      if (authContext.userId) {
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'UPDATE',
          'administrator',
          userId.toString(),
          `Updated password for administrator: ${admin.username}`
        );
      }

      return new Response(JSON.stringify({
        success: true,
        message: 'Password updated successfully'
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Update admin password error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to update password',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminGetWorkspaces(corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const workspaces = await this.databaseService.getWorkspacesWithStats();
      
      return new Response(JSON.stringify({
        success: true,
        data: workspaces
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Admin get workspaces error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to fetch workspaces',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminCreateWorkspace(request: Request, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as { id?: string; name?: string; description?: string };
      
      // Validate request body
      if (!body.id || !body.name) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Workspace ID and name are required',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Validate ID format (should be URL-safe)
      if (!/^[a-zA-Z0-9-_]+$/.test(body.id)) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Workspace ID can only contain letters, numbers, hyphens, and underscores',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Create workspace
      const workspace = await this.databaseService.createWorkspace(body.id, body.name, body.description);

      // Log audit action
      if (authContext.userId) {
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'CREATE',
          'workspace',
          body.id,
          `Created workspace: ${body.name}`
        );
      }

      return new Response(JSON.stringify({
        success: true,
        data: workspace,
        message: 'Workspace created successfully'
      }), {
        status: HTTP_STATUS.CREATED,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Admin create workspace error:', error);
      
      if (error instanceof Error && error.message.includes('already exists')) {
        const errorResponse: ErrorResponse = {
          error: 'Conflict',
          message: error.message,
          code: 409
        };
        return new Response(JSON.stringify(errorResponse), {
          status: 409,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to create workspace',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminUpdateWorkspace(request: Request, workspaceId: string, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as { name?: string; description?: string };
      
      // Validate request body - at least one field should be provided
      if (!body.name && body.description === undefined) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'At least one field (name or description) must be provided',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Check if workspace exists
      const existingWorkspace = await this.databaseService.getWorkspaceById(workspaceId);
      if (!existingWorkspace) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Workspace not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Update workspace
      const updatedWorkspace = await this.databaseService.updateWorkspace(workspaceId, body.name, body.description);

      // Log audit action
      if (authContext.userId) {
        const changes = [];
        if (body.name) changes.push(`name: ${body.name}`);
        if (body.description !== undefined) changes.push(`description: ${body.description || 'null'}`);
        
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'UPDATE',
          'workspace',
          workspaceId,
          `Updated workspace (${changes.join(', ')})`
        );
      }

      return new Response(JSON.stringify({
        success: true,
        data: updatedWorkspace,
        message: 'Workspace updated successfully'
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Admin update workspace error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to update workspace',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminDeleteWorkspace(workspaceId: string, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      // Check if workspace exists
      const existingWorkspace = await this.databaseService.getWorkspaceById(workspaceId);
      if (!existingWorkspace) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Workspace not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Delete workspace (this will cascade to topics, levels, and scores)
      await this.databaseService.deleteWorkspace(workspaceId);

      // Log audit action
      if (authContext.userId) {
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'DELETE',
          'workspace',
          workspaceId,
          `Deleted workspace: ${existingWorkspace.name}`
        );
      }

      return new Response(JSON.stringify({
        success: true,
        message: 'Workspace deleted successfully'
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Admin delete workspace error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to delete workspace',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminGetWorkspaceTopics(workspaceId: string, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      // Check if workspace exists
      const workspace = await this.databaseService.getWorkspaceById(workspaceId);
      if (!workspace) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Workspace not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const topics = await this.databaseService.getTopicsByWorkspaceWithStats(workspaceId);
      
      return new Response(JSON.stringify({
        success: true,
        data: topics
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Admin get workspace topics error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to fetch topics',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminCreateTopic(request: Request, workspaceId: string, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as { 
        id?: string; 
        name?: string; 
        title?: string; 
        questionSource?: string; 
        customQuestions?: string; 
      };
      
      // Validate request body
      if (!body.id || !body.name || !body.title) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Topic ID, name, and title are required',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Validate ID format
      if (!/^[a-zA-Z0-9-_]+$/.test(body.id)) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Topic ID can only contain letters, numbers, hyphens, and underscores',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Check if workspace exists
      const workspace = await this.databaseService.getWorkspaceById(workspaceId);
      if (!workspace) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Workspace not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Validate custom questions if provided
      if (body.questionSource === 'custom' && body.customQuestions) {
        try {
          JSON.parse(body.customQuestions);
        } catch (error) {
          const errorResponse: ErrorResponse = {
            error: 'Bad Request',
            message: 'Invalid JSON format for custom questions',
            code: HTTP_STATUS.BAD_REQUEST
          };
          return new Response(JSON.stringify(errorResponse), {
            status: HTTP_STATUS.BAD_REQUEST,
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders
            }
          });
        }
      }

      // Create topic
      const topic = await this.databaseService.createTopic(body.id, workspaceId, body.name, body.title);

      // Update topic with additional configuration if provided
      if (body.questionSource && body.questionSource !== 'database' || body.customQuestions) {
        await this.databaseService.updateTopic(body.id, body.title, body.questionSource, body.customQuestions);
      }

      // Log audit action
      if (authContext.userId) {
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'CREATE',
          'topic',
          body.id,
          `Created topic: ${body.title} in workspace: ${workspaceId}`
        );
      }

      return new Response(JSON.stringify({
        success: true,
        data: topic,
        message: 'Topic created successfully'
      }), {
        status: HTTP_STATUS.CREATED,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Admin create topic error:', error);
      
      if (error instanceof Error && error.message.includes('already exists')) {
        const errorResponse: ErrorResponse = {
          error: 'Conflict',
          message: error.message,
          code: 409
        };
        return new Response(JSON.stringify(errorResponse), {
          status: 409,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to create topic',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminCreateTopicDirect(request: Request, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as { 
        id?: string; 
        workspaceId?: string;
        name?: string; 
        title?: string; 
        questionSource?: string; 
        customQuestions?: string; 
      };
      
      // Validate request body
      if (!body.id || !body.workspaceId || !body.name || !body.title) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Topic ID, workspace ID, name, and title are required',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Validate ID format
      if (!/^[a-zA-Z0-9-_]+$/.test(body.id)) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Topic ID can only contain letters, numbers, hyphens, and underscores',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Check if workspace exists
      const workspace = await this.databaseService.getWorkspaceById(body.workspaceId);
      if (!workspace) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Workspace not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Check for topic ID uniqueness within workspace
      const existingTopic = await this.databaseService.getTopicById(body.id);
      if (existingTopic) {
        const errorResponse: ErrorResponse = {
          error: 'Conflict',
          message: `Topic with ID '${body.id}' already exists`,
          code: 409
        };
        return new Response(JSON.stringify(errorResponse), {
          status: 409,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Validate custom questions if provided
      if (body.questionSource === 'custom' && body.customQuestions) {
        try {
          const parsedQuestions = JSON.parse(body.customQuestions);
          // Validate question format
          if (!parsedQuestions.questions || !Array.isArray(parsedQuestions.questions)) {
            throw new Error('Custom questions must have a "questions" array');
          }
          
          // Validate each question has required fields
          for (const question of parsedQuestions.questions) {
            if (!question.id || !question.text || !question.options || !Array.isArray(question.options) || 
                typeof question.correctAnswer !== 'number') {
              throw new Error('Each question must have id, text, options array, and correctAnswer number');
            }
          }
        } catch (error) {
          const errorResponse: ErrorResponse = {
            error: 'Bad Request',
            message: `Invalid custom questions format: ${error instanceof Error ? error.message : 'Unknown error'}`,
            code: HTTP_STATUS.BAD_REQUEST
          };
          return new Response(JSON.stringify(errorResponse), {
            status: HTTP_STATUS.BAD_REQUEST,
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders
            }
          });
        }
      }

      // Create topic
      const topic = await this.databaseService.createTopic(body.id, body.workspaceId, body.name, body.title);

      // Update topic with additional configuration if provided
      if (body.questionSource && body.questionSource !== 'database' || body.customQuestions) {
        await this.databaseService.updateTopic(body.id, body.title, body.questionSource, body.customQuestions);
      }

      // Log audit action
      if (authContext.userId) {
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'CREATE',
          'topic',
          body.id,
          `Created topic: ${body.title} in workspace: ${body.workspaceId}`
        );
      }

      return new Response(JSON.stringify({
        success: true,
        data: topic,
        message: 'Topic created successfully'
      }), {
        status: HTTP_STATUS.CREATED,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Admin create topic direct error:', error);
      
      if (error instanceof Error && error.message.includes('already exists')) {
        const errorResponse: ErrorResponse = {
          error: 'Conflict',
          message: error.message,
          code: 409
        };
        return new Response(JSON.stringify(errorResponse), {
          status: 409,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to create topic',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminUpdateTopic(request: Request, topicId: string, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as { 
        title?: string; 
        questionSource?: string; 
        customQuestions?: string; 
      };
      
      // Validate request body - at least one field should be provided
      if (!body.title && !body.questionSource && body.customQuestions === undefined) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'At least one field (title, questionSource, or customQuestions) must be provided',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Check if topic exists
      const existingTopic = await this.databaseService.getTopicById(topicId);
      if (!existingTopic) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Topic not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Validate custom questions if provided
      if (body.customQuestions) {
        try {
          const parsedQuestions = JSON.parse(body.customQuestions);
          // Validate question format
          if (!parsedQuestions.questions || !Array.isArray(parsedQuestions.questions)) {
            throw new Error('Custom questions must have a "questions" array');
          }
          
          // Validate each question has required fields
          for (const question of parsedQuestions.questions) {
            if (!question.id || !question.text || !question.options || !Array.isArray(question.options) || 
                typeof question.correctAnswer !== 'number') {
              throw new Error('Each question must have id, text, options array, and correctAnswer number');
            }
          }
        } catch (error) {
          const errorResponse: ErrorResponse = {
            error: 'Bad Request',
            message: `Invalid custom questions format: ${error instanceof Error ? error.message : 'Unknown error'}`,
            code: HTTP_STATUS.BAD_REQUEST
          };
          return new Response(JSON.stringify(errorResponse), {
            status: HTTP_STATUS.BAD_REQUEST,
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders
            }
          });
        }
      }

      // Update topic
      await this.databaseService.updateTopic(
        topicId, 
        body.title || existingTopic.title, 
        body.questionSource, 
        body.customQuestions
      );

      // Log audit action
      if (authContext.userId) {
        const changes = [];
        if (body.title) changes.push(`title: ${body.title}`);
        if (body.questionSource) changes.push(`questionSource: ${body.questionSource}`);
        if (body.customQuestions !== undefined) changes.push('customQuestions updated');
        
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'UPDATE',
          'topic',
          topicId,
          `Updated topic (${changes.join(', ')})`
        );
      }

      // Get updated topic to return
      const updatedTopic = await this.databaseService.getTopicById(topicId);

      return new Response(JSON.stringify({
        success: true,
        data: updatedTopic,
        message: 'Topic updated successfully'
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Admin update topic error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to update topic',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminDeleteTopic(topicId: string, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      // Check if topic exists
      const existingTopic = await this.databaseService.getTopicById(topicId);
      if (!existingTopic) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Topic not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Check for existing levels
      const existingLevels = await this.databaseService.getLevelsByTopic(topicId);
      const levelCount = existingLevels.length;

      // Get score count for this topic
      const scores = await this.databaseService.getScores({ topic: topicId });
      const scoreCount = scores.length;

      // Prepare deletion summary for audit log
      const deletionSummary = {
        topicTitle: existingTopic.title,
        levelsDeleted: levelCount,
        scoresDeleted: scoreCount,
        levelIds: existingLevels.map(level => level.id)
      };

      // Delete associated scores first
      if (scoreCount > 0) {
        await this.databaseService.deleteScoresByTopic(topicId);
      }

      // Delete topic (this will cascade to levels due to foreign key constraints)
      await this.databaseService.deleteTopic(topicId);

      // Log comprehensive audit action
      if (authContext.userId) {
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'DELETE',
          'topic',
          topicId,
          `Deleted topic: ${existingTopic.title} (${levelCount} levels, ${scoreCount} scores)`
        );

        // Log individual level deletions for audit trail
        for (const level of existingLevels) {
          await this.databaseService.logAuditAction(
            parseInt(authContext.userId),
            'DELETE',
            'level',
            level.id,
            `Deleted level: ${level.name} (cascade from topic deletion)`
          );
        }
      }

      return new Response(JSON.stringify({
        success: true,
        message: 'Topic deleted successfully',
        data: {
          deletedTopic: existingTopic.title,
          levelsDeleted: levelCount,
          scoresDeleted: scoreCount
        }
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Admin delete topic error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to delete topic',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminGetTopicLevels(topicId: string, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      // Check if topic exists
      const topic = await this.databaseService.getTopicById(topicId);
      if (!topic) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Topic not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const levels = await this.databaseService.getLevelsByTopicWithStats(topicId);
      
      return new Response(JSON.stringify({
        success: true,
        data: levels
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    } catch (error) {
      console.error('Admin get topic levels error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to fetch levels',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminCreateLevelDirect(request: Request, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as { 
        id?: string; 
        topicId?: string;
        name?: string; 
        orderIndex?: number; 
      };
      
      // Validate request body
      if (!body.id || !body.topicId || !body.name) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Level ID, topic ID, and name are required',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Validate ID format
      if (!/^[a-zA-Z0-9-_]+$/.test(body.id)) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Level ID can only contain letters, numbers, hyphens, and underscores',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Check if topic exists
      const topic = await this.databaseService.getTopicById(body.topicId);
      if (!topic) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Topic not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Get order index (use provided or get next available)
      const orderIndex = body.orderIndex !== undefined 
        ? body.orderIndex 
        : await this.databaseService.getNextLevelOrderIndex(body.topicId);

      // Create level
      const level = await this.databaseService.createLevel(body.id, body.topicId, body.name, orderIndex);

      // Log audit action
      if (authContext.userId) {
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'CREATE',
          'level',
          body.id,
          `Created level: ${body.name} in topic: ${body.topicId}`
        );
      }

      return new Response(JSON.stringify({
        success: true,
        data: level,
        message: 'Level created successfully'
      }), {
        status: HTTP_STATUS.CREATED,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Admin create level direct error:', error);
      
      if (error instanceof Error && (error.message.includes('already exists') || error.message.includes('already used'))) {
        const errorResponse: ErrorResponse = {
          error: 'Conflict',
          message: error.message,
          code: 409
        };
        return new Response(JSON.stringify(errorResponse), {
          status: 409,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to create level',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminCreateLevel(request: Request, topicId: string, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as { 
        id?: string; 
        name?: string; 
        orderIndex?: number; 
      };
      
      // Validate request body
      if (!body.id || !body.name) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Level ID and name are required',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Validate ID format
      if (!/^[a-zA-Z0-9-_]+$/.test(body.id)) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'Level ID can only contain letters, numbers, hyphens, and underscores',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Check if topic exists
      const topic = await this.databaseService.getTopicById(topicId);
      if (!topic) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Topic not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Get order index (use provided or get next available)
      const orderIndex = body.orderIndex !== undefined 
        ? body.orderIndex 
        : await this.databaseService.getNextLevelOrderIndex(topicId);

      // Create level
      const level = await this.databaseService.createLevel(body.id, topicId, body.name, orderIndex);

      // Log audit action
      if (authContext.userId) {
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'CREATE',
          'level',
          body.id,
          `Created level: ${body.name} in topic: ${topicId}`
        );
      }

      return new Response(JSON.stringify({
        success: true,
        data: level,
        message: 'Level created successfully'
      }), {
        status: HTTP_STATUS.CREATED,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Admin create level error:', error);
      
      if (error instanceof Error && (error.message.includes('already exists') || error.message.includes('already used'))) {
        const errorResponse: ErrorResponse = {
          error: 'Conflict',
          message: error.message,
          code: 409
        };
        return new Response(JSON.stringify(errorResponse), {
          status: 409,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to create level',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminUpdateLevel(request: Request, levelId: string, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      const body = await request.json() as { 
        name?: string; 
        orderIndex?: number; 
      };
      
      // Validate request body - at least one field should be provided
      if (!body.name && body.orderIndex === undefined) {
        const errorResponse: ErrorResponse = {
          error: 'Bad Request',
          message: 'At least one field (name or orderIndex) must be provided',
          code: HTTP_STATUS.BAD_REQUEST
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Check if level exists
      const existingLevel = await this.databaseService.getLevelById(levelId);
      if (!existingLevel) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Level not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Update level
      const updatedLevel = await this.databaseService.updateLevel(levelId, body.name, body.orderIndex);

      // Log audit action
      if (authContext.userId) {
        const changes = [];
        if (body.name) changes.push(`name: ${body.name}`);
        if (body.orderIndex !== undefined) changes.push(`orderIndex: ${body.orderIndex}`);
        
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'UPDATE',
          'level',
          levelId,
          `Updated level (${changes.join(', ')})`
        );
      }

      return new Response(JSON.stringify({
        success: true,
        data: updatedLevel,
        message: 'Level updated successfully'
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Admin update level error:', error);
      
      if (error instanceof Error && error.message.includes('already used')) {
        const errorResponse: ErrorResponse = {
          error: 'Conflict',
          message: error.message,
          code: 409
        };
        return new Response(JSON.stringify(errorResponse), {
          status: 409,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to update level',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private async handleAdminDeleteLevel(levelId: string, authContext: AuthContext, corsHeaders: Record<string, string>): Promise<Response> {
    try {
      // Check if level exists
      const existingLevel = await this.databaseService.getLevelById(levelId);
      if (!existingLevel) {
        const errorResponse: ErrorResponse = {
          error: 'Not Found',
          message: 'Level not found',
          code: HTTP_STATUS.NOT_FOUND
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.NOT_FOUND,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Check for existing participant scores
      const scores = await this.databaseService.getScores({ level: levelId });
      const scoreCount = scores.length;

      // Get all levels in the same topic for order index management
      const topicLevels = await this.databaseService.getLevelsByTopic(existingLevel.topic_id);
      const levelToDelete = topicLevels.find(l => l.id === levelId);
      
      if (!levelToDelete) {
        const errorResponse: ErrorResponse = {
          error: 'Internal Server Error',
          message: 'Level data inconsistency detected',
          code: HTTP_STATUS.INTERNAL_SERVER_ERROR
        };
        return new Response(JSON.stringify(errorResponse), {
          status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }

      // Delete associated scores first if any exist
      if (scoreCount > 0) {
        await this.databaseService.deleteScoresByLevel(levelId);
      }

      // Delete the level
      await this.databaseService.deleteLevel(levelId);

      // Update order indices of remaining levels in the topic
      // Get levels that had higher order indices than the deleted level
      const levelsToReorder = topicLevels
        .filter(l => l.id !== levelId && l.order_index > levelToDelete.order_index)
        .sort((a, b) => a.order_index - b.order_index);

      // Update their order indices to fill the gap
      for (const level of levelsToReorder) {
        await this.databaseService.updateLevel(level.id, undefined, level.order_index - 1);
      }

      // Log comprehensive audit action
      if (authContext.userId) {
        await this.databaseService.logAuditAction(
          parseInt(authContext.userId),
          'DELETE',
          'level',
          levelId,
          `Deleted level: ${existingLevel.name} (${scoreCount} scores deleted, ${levelsToReorder.length} levels reordered)`
        );
      }

      return new Response(JSON.stringify({
        success: true,
        message: 'Level deleted successfully',
        data: {
          deletedLevel: existingLevel.name,
          scoresDeleted: scoreCount,
          levelsReordered: levelsToReorder.length
        }
      }), {
        status: HTTP_STATUS.OK,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });

    } catch (error) {
      console.error('Admin delete level error:', error);
      const errorResponse: ErrorResponse = {
        error: 'Internal Server Error',
        message: 'Failed to delete level',
        code: HTTP_STATUS.INTERNAL_SERVER_ERROR
      };
      return new Response(JSON.stringify(errorResponse), {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
  }

  private handleError(error: any): Response {
    console.error('Router error:', error);
    const errorResponse: ErrorResponse = {
      error: 'Internal Server Error',
      message: 'An unexpected error occurred',
      code: 500
    };
    return new Response(JSON.stringify(errorResponse), {
      status: 500,
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }
}