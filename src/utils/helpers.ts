import { SupportedLanguage, SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE } from './constants';

/**
 * Validates if a language code is supported
 */
export function isValidLanguage(lang: string): lang is SupportedLanguage {
  return SUPPORTED_LANGUAGES.includes(lang as SupportedLanguage);
}

/**
 * Gets a valid language or returns default
 */
export function getValidLanguage(lang?: string): SupportedLanguage {
  if (lang && isValidLanguage(lang)) {
    return lang;
  }
  return DEFAULT_LANGUAGE;
}

/**
 * Generates a unique ID for evaluations
 */
export function generateEvaluationId(workspace: string, topic: string, level: string, lang: string): string {
  const timestamp = Date.now();
  return `${workspace}-${topic}-${level}-${lang}-${timestamp}`;
}

/**
 * Validates required fields in an object
 */
export function validateRequiredFields(obj: any, fields: string[]): string[] {
  const missing: string[] = [];
  for (const field of fields) {
    if (!obj[field]) {
      missing.push(field);
    }
  }
  return missing;
}

/**
 * Sanitizes file paths to prevent directory traversal
 */
export function sanitizePath(path: string): string {
  return path.replace(/\.\./g, '').replace(/[^a-zA-Z0-9\-_\/]/g, '');
}

/**
 * Creates a standardized error response
 */
export function createErrorResponse(error: string, message: string, code: number, details?: any) {
  return {
    error,
    message,
    code,
    ...(details && { details })
  };
}