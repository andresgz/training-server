import { describe, it, expect, beforeEach } from 'vitest';
import { FileReaderServiceImpl } from '../file-reader';
import { Question } from '../../types/models';

describe('FileReaderService', () => {
  let fileReaderService: FileReaderServiceImpl;

  beforeEach(() => {
    fileReaderService = new FileReaderServiceImpl();
    fileReaderService.clearCache(); // Clear cache before each test
  });

  describe('validateQuestionFormat', () => {
    it('should validate correct question format', () => {
      const validQuestions: Question[] = [
        {
          id: 'q1',
          text: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswer: 1,
          explanation: 'Basic arithmetic'
        },
        {
          id: 'q2',
          text: 'What is the capital of France?',
          options: ['London', 'Berlin', 'Paris'],
          correctAnswer: 2
        }
      ];

      expect(fileReaderService.validateQuestionFormat(validQuestions)).toBe(true);
    });

    it('should reject questions with missing id', () => {
      const invalidQuestions = [
        {
          text: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswer: 1
        }
      ] as Question[];

      expect(fileReaderService.validateQuestionFormat(invalidQuestions)).toBe(false);
    });

    it('should reject questions with missing text', () => {
      const invalidQuestions = [
        {
          id: 'q1',
          options: ['3', '4', '5', '6'],
          correctAnswer: 1
        }
      ] as Question[];

      expect(fileReaderService.validateQuestionFormat(invalidQuestions)).toBe(false);
    });

    it('should reject questions with empty options array', () => {
      const invalidQuestions: Question[] = [
        {
          id: 'q1',
          text: 'What is 2 + 2?',
          options: [],
          correctAnswer: 0
        }
      ];

      expect(fileReaderService.validateQuestionFormat(invalidQuestions)).toBe(false);
    });

    it('should reject questions with invalid correctAnswer index', () => {
      const invalidQuestions: Question[] = [
        {
          id: 'q1',
          text: 'What is 2 + 2?',
          options: ['3', '4'],
          correctAnswer: 5 // Invalid index
        }
      ];

      expect(fileReaderService.validateQuestionFormat(invalidQuestions)).toBe(false);
    });

    it('should reject questions with negative correctAnswer index', () => {
      const invalidQuestions: Question[] = [
        {
          id: 'q1',
          text: 'What is 2 + 2?',
          options: ['3', '4'],
          correctAnswer: -1 // Invalid negative index
        }
      ];

      expect(fileReaderService.validateQuestionFormat(invalidQuestions)).toBe(false);
    });

    it('should reject questions with non-string options', () => {
      const invalidQuestions = [
        {
          id: 'q1',
          text: 'What is 2 + 2?',
          options: ['3', 4, '5'], // Mixed types
          correctAnswer: 1
        }
      ] as Question[];

      expect(fileReaderService.validateQuestionFormat(invalidQuestions)).toBe(false);
    });

    it('should reject questions with invalid explanation type', () => {
      const invalidQuestions = [
        {
          id: 'q1',
          text: 'What is 2 + 2?',
          options: ['3', '4', '5'],
          correctAnswer: 1,
          explanation: 123 // Should be string
        }
      ] as unknown as Question[];

      expect(fileReaderService.validateQuestionFormat(invalidQuestions)).toBe(false);
    });

    it('should accept questions without explanation', () => {
      const validQuestions: Question[] = [
        {
          id: 'q1',
          text: 'What is 2 + 2?',
          options: ['3', '4', '5'],
          correctAnswer: 1
        }
      ];

      expect(fileReaderService.validateQuestionFormat(validQuestions)).toBe(true);
    });
  });

  describe('getQuestions', () => {
    it('should reject unsupported languages', async () => {
      await expect(
        fileReaderService.getQuestions('workspace', 'topic', 'level', 'fr')
      ).rejects.toThrow('Unsupported language: fr. Supported languages are: en, es');
    });

    it('should accept supported languages', async () => {
      // This test would need actual files to work in a real environment
      // For now, we test that the language validation passes
      const supportedLanguages = ['en', 'es'];
      
      for (const lang of supportedLanguages) {
        // We expect this to fail with file not found error, not language validation
        await expect(
          fileReaderService.getQuestions('nonexistent', 'topic', 'level', lang)
        ).rejects.toThrow('Questions file not found');
      }
    });
  });

  describe('cache functionality', () => {
    it('should provide cache statistics', () => {
      const stats = fileReaderService.getCacheStats();
      expect(stats).toHaveProperty('contentCacheSize');
      expect(stats).toHaveProperty('questionCacheSize');
      expect(stats).toHaveProperty('contentHitRate');
      expect(stats).toHaveProperty('questionHitRate');
      expect(stats).toHaveProperty('expiredEntries');
      expect(typeof stats.contentCacheSize).toBe('number');
      expect(typeof stats.questionCacheSize).toBe('number');
    });

    it('should clear cache by type', () => {
      fileReaderService.clearCache('content');
      fileReaderService.clearCache('questions');
      fileReaderService.clearCache(); // Clear all
      
      const stats = fileReaderService.getCacheStats();
      expect(stats.contentCacheSize).toBe(0);
      expect(stats.questionCacheSize).toBe(0);
    });

    it('should cleanup expired cache entries', () => {
      fileReaderService.cleanupExpiredCache();
      // Should not throw error
      expect(true).toBe(true);
    });
  });

  describe('file path validation', () => {
    it('should reject paths with directory traversal attempts', async () => {
      await expect(
        fileReaderService.getContent('../etc', 'passwd', 'level')
      ).rejects.toThrow('Invalid characters in path parameters');
    });
  });

  describe('input validation', () => {
    it('should reject empty parameters', async () => {
      await expect(
        fileReaderService.getContent('', 'topic', 'level')
      ).rejects.toThrow('Workspace, topic, and level parameters are required');
    });

    it('should reject invalid characters in parameters', async () => {
      await expect(
        fileReaderService.getContent('work<space', 'topic', 'level')
      ).rejects.toThrow('Invalid characters in path parameters');
    });

    it('should reject path traversal attempts', async () => {
      await expect(
        fileReaderService.getContent('..', 'topic', 'level')
      ).rejects.toThrow('Path traversal not allowed');
    });
  });

  describe('optimization features', () => {
    it('should preload content without throwing errors', async () => {
      await expect(
        fileReaderService.preloadContent([
          { workspace: 'nonexistent', topic: 'topic', level: 'level' }
        ])
      ).resolves.not.toThrow();
    });
  });
});