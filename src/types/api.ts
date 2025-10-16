// API request and response types

export interface ErrorResponse {
  error: string;
  message: string;
  code: number;
  details?: any;
}

export interface EvaluationSubmissionRequest {
  participantName: string;
  answers: Array<{
    questionId: string;
    selectedAnswer: number;
  }>;
  evaluationId: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface CreateWorkspaceRequest {
  name: string;
  description?: string;
}

export interface CreateTopicRequest {
  id: string;
  workspaceId: string;
  name: string;
  title: string;
  questionSource?: 'database' | 'custom';
  customQuestions?: string;
}

export interface UpdateTopicRequest {
  title: string;
  questionSource: 'database' | 'custom';
  customQuestions?: string;
}

export interface CreateLevelRequest {
  id: string;
  topicId: string;
  name: string;
  orderIndex?: number;
}

export interface UpdateLevelRequest {
  name?: string;
  orderIndex?: number;
}

export interface QuestionFileFormat {
  questions: Array<{
    id: string;
    text: string;
    options: string[];
    correctAnswer: number;
    explanation?: string;
  }>;
}