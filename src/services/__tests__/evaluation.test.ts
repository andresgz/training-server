import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EvaluationServiceImpl } from '../evaluation';
import { FileReaderService, ScoreService } from '../interfaces';
import { Question, Answer } from '../../types/models';

// Mock implementations
const mockFileReaderService: FileReaderService = {
  getContent: vi.fn(),
  getQuestions: vi.fn(),
  validateQuestionFormat: vi.fn()
};

const mockScoreService: ScoreService = {
  saveScore: vi.fn(),
  getScores: vi.fn(),
  getLeaderboard: vi.fn()
};

describe('EvaluationService', () => {
  let evaluationService: EvaluationServiceImpl;

  beforeEach(() => {
    vi.clearAllMocks();
    evaluationService = new EvaluationServiceImpl(mockFileReaderService, mockScoreService);
  });

  describe('getEvaluation', () => {
    it('should return evaluation data with content and public questions', async () => {
      // Arrange
      const mockContent = '# Test Content\nThis is test content.';
      const mockQuestions: Question[] = [
        {
          id: 'q1',
          text: 'What is 2+2?',
          options: ['3', '4', '5', '6'],
          correctAnswer: 1,
          explanation: 'Basic math'
        }
      ];

      vi.mocked(mockFileReaderService.getContent).mockResolvedValue(mockContent);
      vi.mocked(mockFileReaderService.getQuestions).mockResolvedValue(mockQuestions);

      // Act
      const result = await evaluationService.getEvaluation('workspace1', 'topic1', 'level1', 'en');

      // Assert
      expect(result.content).toBe(mockContent);
      expect(result.questions).toHaveLength(1);
      expect(result.questions[0]).toEqual({
        id: 'q1',
        text: 'What is 2+2?',
        options: ['3', '4', '5', '6']
      });
      expect(result.questions[0]).not.toHaveProperty('correctAnswer');
      expect(result.id).toBeDefined();
    });

    it('should throw error for unsupported language', async () => {
      // Act & Assert
      await expect(
        evaluationService.getEvaluation('workspace1', 'topic1', 'level1', 'fr')
      ).rejects.toThrow('Unsupported language: fr');
    });
  });

  describe('submitEvaluation', () => {
    it('should calculate score and generate feedback correctly', async () => {
      // Arrange
      const mockQuestions: Question[] = [
        {
          id: 'q1',
          text: 'What is 2+2?',
          options: ['3', '4', '5', '6'],
          correctAnswer: 1,
          explanation: 'Basic math'
        },
        {
          id: 'q2',
          text: 'What is 3+3?',
          options: ['5', '6', '7', '8'],
          correctAnswer: 1
        }
      ];

      const answers: Answer[] = [
        { questionId: 'q1', selectedAnswer: 1 }, // Correct
        { questionId: 'q2', selectedAnswer: 0 }  // Incorrect
      ];

      // Mock evaluation ID parsing
      const evaluationId = Buffer.from('workspace1:topic1:level1:en:1234567890').toString('base64url');
      
      vi.mocked(mockFileReaderService.getQuestions).mockResolvedValue(mockQuestions);
      vi.mocked(mockScoreService.saveScore).mockResolvedValue();

      // Act
      const result = await evaluationService.submitEvaluation('John Doe', answers, evaluationId);

      // Assert
      expect(result.score).toBe(50); // 1 out of 2 correct = 50%
      expect(result.totalQuestions).toBe(2);
      expect(result.correctAnswers).toBe(1);
      expect(result.feedback).toHaveLength(2);
      
      expect(result.feedback[0]).toEqual({
        questionId: 'q1',
        correct: true,
        correctAnswer: 1,
        explanation: 'Basic math'
      });
      
      expect(result.feedback[1]).toEqual({
        questionId: 'q2',
        correct: false,
        correctAnswer: 1,
        explanation: undefined
      });

      // Verify score was saved
      expect(mockScoreService.saveScore).toHaveBeenCalledWith(
        'John Doe',
        'workspace1',
        'topic1',
        'level1',
        50,
        'en'
      );
    });

    it('should throw error for empty participant name', async () => {
      // Arrange
      const evaluationId = Buffer.from('workspace1:topic1:level1:en:1234567890').toString('base64url');
      
      // Act & Assert
      await expect(
        evaluationService.submitEvaluation('', [], evaluationId)
      ).rejects.toThrow('Participant name is required');
    });

    it('should throw error for invalid evaluation ID', async () => {
      // Act & Assert
      await expect(
        evaluationService.submitEvaluation('John Doe', [], 'invalid-id')
      ).rejects.toThrow('Invalid evaluation ID format');
    });
  });

  describe('calculateScore', () => {
    it('should calculate correct percentage score', () => {
      // Arrange
      const questions: Question[] = [
        { id: 'q1', text: 'Test 1', options: ['a', 'b'], correctAnswer: 0 },
        { id: 'q2', text: 'Test 2', options: ['a', 'b'], correctAnswer: 1 },
        { id: 'q3', text: 'Test 3', options: ['a', 'b'], correctAnswer: 0 }
      ];

      const answers: Answer[] = [
        { questionId: 'q1', selectedAnswer: 0 }, // Correct
        { questionId: 'q2', selectedAnswer: 0 }, // Incorrect
        { questionId: 'q3', selectedAnswer: 0 }  // Correct
      ];

      // Act
      const score = evaluationService.calculateScore(answers, questions);

      // Assert
      expect(score).toBe(67); // 2 out of 3 correct = 66.67% rounded to 67%
    });

    it('should return 0 for no questions', () => {
      // Act
      const score = evaluationService.calculateScore([], []);

      // Assert
      expect(score).toBe(0);
    });
  });
});