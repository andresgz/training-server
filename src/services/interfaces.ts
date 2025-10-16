import { 
  Question, 
  EvaluationData, 
  EvaluationResult, 
  Answer, 
  Score, 
  ScoreFilters, 
  AuthResult 
} from '../types/models';

export interface FileReaderService {
  getContent(workspace: string, topic: string, level: string): Promise<string>;
  getQuestions(workspace: string, topic: string, level: string, lang: string): Promise<Question[]>;
  validateQuestionFormat(questions: Question[]): boolean;
}

export interface EvaluationService {
  getEvaluation(workspace: string, topic: string, level: string, lang: string): Promise<EvaluationData>;
  submitEvaluation(participantName: string, answers: Answer[], evaluationId: string): Promise<EvaluationResult>;
  calculateScore(answers: Answer[], correctAnswers: Question[]): number;
}

export interface ScoreService {
  saveScore(
    participantName: string, 
    workspace: string, 
    topic: string, 
    level: string, 
    score: number, 
    lang: string
  ): Promise<void>;
  getScores(filters?: ScoreFilters): Promise<Score[]>;
  getLeaderboard(filters?: ScoreFilters): Promise<Score[]>;
}

export interface AuthService {
  authenticate(username: string, password: string): Promise<AuthResult>;
  validateToken(token: string): Promise<boolean>;
  generateToken(userId: string): string;
}

export interface DatabaseService {
  // Workspace operations
  getWorkspaces(): Promise<any[]>;
  getWorkspacesWithStats(): Promise<any[]>;
  getWorkspaceById(id: string): Promise<any>;
  createWorkspace(id: string, name: string, description?: string): Promise<any>;
  updateWorkspace(id: string, name?: string, description?: string): Promise<any>;
  deleteWorkspace(id: string): Promise<void>;
  
  // Topic operations
  getTopicsByWorkspace(workspaceId: string): Promise<any[]>;
  getTopicsByWorkspaceWithStats(workspaceId: string): Promise<any[]>;
  getTopicById(id: string): Promise<any>;
  createTopic(id: string, workspaceId: string, name: string, title: string): Promise<any>;
  updateTopic(id: string, title: string, questionSource?: string, customQuestions?: string): Promise<void>;
  deleteTopic(id: string): Promise<void>;
  
  // Level operations
  getLevelsByTopic(topicId: string): Promise<any[]>;
  getLevelsByTopicWithStats(topicId: string): Promise<any[]>;
  getLevelById(id: string): Promise<any>;
  createLevel(id: string, topicId: string, name: string, orderIndex: number): Promise<any>;
  updateLevel(id: string, name?: string, orderIndex?: number): Promise<any>;
  deleteLevel(id: string): Promise<void>;
  getNextLevelOrderIndex(topicId: string): Promise<number>;
  
  // Score operations
  saveScore(participantName: string, workspaceId: string, topicId: string, levelId: string, score: number, totalQuestions: number, language: string): Promise<void>;
  getScores(filters?: ScoreFilters): Promise<Score[]>;
  deleteScoresByTopic(topicId: string): Promise<number>;
  deleteScoresByLevel(levelId: string): Promise<number>;
  
  // Admin operations
  getAdminByUsername(username: string): Promise<any>;
  getAdminById(id: number): Promise<any>;
  createAdmin(username: string, passwordHash: string): Promise<any>;
  updateAdminPassword(id: number, passwordHash: string): Promise<any>;
  getAllAdmins(): Promise<any[]>;
  
  // Audit operations
  logAuditAction(adminId: number, action: string, resourceType: string, resourceId?: string, details?: string): Promise<void>;
}