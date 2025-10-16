import { describe, it, expect, beforeEach } from 'vitest';
import { FileReaderServiceImpl } from '../file-reader';

describe('FileReaderService Integration Tests', () => {
  let fileReaderService: FileReaderServiceImpl;

  beforeEach(() => {
    fileReaderService = new FileReaderServiceImpl();
    fileReaderService.clearCache();
  });

  describe('getContent', () => {
    it('should read sample content file', async () => {
      const content = await fileReaderService.getContent('sample-workspace', 'sample-topic', 'level-1');
      
      expect(content).toContain('# Level 1: Introduction to Sample Topic');
      expect(content).toContain('## Learning Objectives');
      expect(content).toContain('First important concept');
    });

    it('should cache content after first read', async () => {
      // First read
      const content1 = await fileReaderService.getContent('sample-workspace', 'sample-topic', 'level-1');
      
      // Check cache stats
      const stats = fileReaderService.getCacheStats();
      expect(stats.contentCacheSize).toBe(1);
      
      // Second read should use cache
      const content2 = await fileReaderService.getContent('sample-workspace', 'sample-topic', 'level-1');
      expect(content1).toBe(content2);
    });
  });

  describe('getQuestions', () => {
    it('should read English questions file', async () => {
      const questions = await fileReaderService.getQuestions('sample-workspace', 'sample-topic', 'level-1', 'en');
      
      expect(questions).toHaveLength(2);
      expect(questions[0].id).toBe('q1');
      expect(questions[0].text).toContain('first important concept');
      expect(questions[0].options).toHaveLength(4);
      expect(questions[0].correctAnswer).toBe(0);
      expect(questions[0].explanation).toContain('first key point');
    });

    it('should read Spanish questions file', async () => {
      const questions = await fileReaderService.getQuestions('sample-workspace', 'sample-topic', 'level-1', 'es');
      
      expect(questions).toHaveLength(2);
      expect(questions[0].id).toBe('q1');
      expect(questions[0].text).toContain('primer concepto importante');
      expect(questions[0].options).toHaveLength(4);
      expect(questions[0].correctAnswer).toBe(0);
      expect(questions[0].explanation).toContain('primer punto clave');
    });

    it('should cache questions after first read', async () => {
      // First read
      const questions1 = await fileReaderService.getQuestions('sample-workspace', 'sample-topic', 'level-1', 'en');
      
      // Check cache stats
      const stats = fileReaderService.getCacheStats();
      expect(stats.questionCacheSize).toBe(1);
      
      // Second read should use cache
      const questions2 = await fileReaderService.getQuestions('sample-workspace', 'sample-topic', 'level-1', 'en');
      expect(questions1).toBe(questions2);
    });

    it('should validate question format from files', async () => {
      const questions = await fileReaderService.getQuestions('sample-workspace', 'sample-topic', 'level-1', 'en');
      
      expect(fileReaderService.validateQuestionFormat(questions)).toBe(true);
    });
  });

  describe('error handling', () => {
    it('should throw error for non-existent content file', async () => {
      await expect(
        fileReaderService.getContent('nonexistent', 'topic', 'level')
      ).rejects.toThrow('Failed to read content file');
    });

    it('should throw error for non-existent questions file', async () => {
      await expect(
        fileReaderService.getQuestions('nonexistent', 'topic', 'level', 'en')
      ).rejects.toThrow('Questions file not found');
    });
  });
});