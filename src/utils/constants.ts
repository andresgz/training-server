// Application constants

export const SUPPORTED_LANGUAGES = ['en', 'es'] as const;
export type SupportedLanguage = typeof SUPPORTED_LANGUAGES[number];

export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

export const FILE_PATHS = {
  CONTENT: 'content',
  QUESTIONS: 'questions'
} as const;

export const QUESTION_SOURCE_TYPES = {
  DATABASE: 'database',
  CUSTOM: 'custom'
} as const;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
  NOT_IMPLEMENTED: 501
} as const;

export const ERROR_MESSAGES = {
  INVALID_CREDENTIALS: 'Invalid username or password',
  UNAUTHORIZED: 'Authentication required',
  NOT_FOUND: 'Resource not found',
  INVALID_LANGUAGE: 'Unsupported language',
  INVALID_QUESTION_FORMAT: 'Invalid question format',
  MISSING_CONTENT: 'Content file not found',
  MISSING_QUESTIONS: 'Questions file not found'
} as const;