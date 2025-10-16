import { describe, it, expect } from 'vitest';
import { isValidLanguage, getValidLanguage, generateEvaluationId } from '../utils/helpers';

describe('Project Setup', () => {
  it('should validate supported languages correctly', () => {
    expect(isValidLanguage('en')).toBe(true);
    expect(isValidLanguage('es')).toBe(true);
    expect(isValidLanguage('fr')).toBe(false);
  });

  it('should return valid language or default', () => {
    expect(getValidLanguage('en')).toBe('en');
    expect(getValidLanguage('es')).toBe('es');
    expect(getValidLanguage('invalid')).toBe('en');
    expect(getValidLanguage()).toBe('en');
  });

  it('should generate evaluation IDs', () => {
    const id = generateEvaluationId('workspace1', 'topic1', 'level1', 'en');
    expect(id).toMatch(/^workspace1-topic1-level1-en-\d+$/);
  });
});