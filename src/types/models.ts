// Core data models based on the design document

export interface Question {
  id: string;
  text: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

export interface PublicQuestion {
  id: string;
  text: string;
  options: string[];
}

export interface Answer {
  questionId: string;
  selectedAnswer: number;
}

export interface EvaluationData {
  id: string;
  content: string;
  questions: PublicQuestion[];
}

export interface EvaluationResult {
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  feedback: QuestionFeedback[];
}

export interface QuestionFeedback {
  questionId: string;
  correct: boolean;
  correctAnswer: number;
  explanation?: string;
}

export interface Score {
  participantName: string;
  workspace: string;
  topic: string;
  level: string;
  score: number;
  language: string;
  completedAt: Date;
}

export interface ScoreFilters {
  workspace?: string;
  topic?: string;
  level?: string;
  language?: string;
}

export interface AuthResult {
  success: boolean;
  token?: string;
  error?: string;
}

// Database entity interfaces
export interface Administrator {
  id: number;
  username: string;
  passwordHash: string;
  createdAt: Date;
}

export interface Workspace {
  id: string;
  name: string;
  description?: string;
  createdAt: Date;
}

export interface Topic {
  id: string;
  workspaceId: string;
  name: string;
  title: string;
  questionSource?: string;
  customQuestions?: string;
  createdAt: Date;
}

export interface Level {
  id: string;
  topicId: string;
  name: string;
  orderIndex: number;
  createdAt: Date;
}

export interface AuditLog {
  id: number;
  adminId?: number;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: string;
  createdAt: Date;
}