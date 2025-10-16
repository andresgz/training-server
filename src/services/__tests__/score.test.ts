import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ScoreServiceImpl } from '../score';
import { DatabaseService } from '../interfaces';
import { Score, ScoreFilters } from '../../types/models';

// Mock database service
const mockDatabaseService = {
  saveScore: vi.fn(),
  getScores: vi.fn(),
  getWorkspaces: vi.fn(),
  createWorkspace: vi.fn(),
  getTopicsByWorkspace: vi.fn(),
  createTopic: vi.fn(),
  updateTopic: vi.fn(),
  getLevelsByTopic: vi.fn(),
  createLevel: vi.fn(),
  getAdminByUsername: vi.fn(),
  logAuditAction: vi.fn()
};

describe('ScoreService', () => {
  let scoreService: ScoreServiceImpl;

  beforeEach(() => {
    vi.clearAllMocks();
    scoreService = new ScoreServiceImpl(mockDatabaseService);
  });

  describe('saveScore', () => {
    it('should save score with valid inputs', async () => {
      // Arrange
      vi.mocked(mockDatabaseService.saveScore).mockResolvedValue();

      // Act
      await scoreService.saveScore('John Doe', 'workspace1', 'topic1', 'level1', 85, 'en');

      // Assert
      expect(mockDatabaseService.saveScore).toHaveBeenCalledWith(
        'John Doe',
        'workspace1',
        'topic1',
        'level1',
        85,
        100, // totalQuestions - this is hardcoded for now
        'en'
      );
    });

    it('should throw error for empty participant name', async () => {
      // Act & Assert
      await expect(
        scoreService.saveScore('', 'workspace1', 'topic1', 'level1', 85, 'en')
      ).rejects.toThrow('Participant name is required');
    });

    it('should throw error for invalid score', async () => {
      // Act & Assert
      await expect(
        scoreService.saveScore('John Doe', 'workspace1', 'topic1', 'level1', 150, 'en')
      ).rejects.toThrow('Score must be a number between 0 and 100');
    });

    it('should throw error for invalid language', async () => {
      // Act & Assert
      await expect(
        scoreService.saveScore('John Doe', 'workspace1', 'topic1', 'level1', 85, 'fr')
      ).rejects.toThrow('Language must be "en" or "es"');
    });
  });

  describe('getScores', () => {
    it('should return scores sorted by completion date', async () => {
      // Arrange
      const mockScores: Score[] = [
        {
          participantName: 'John',
          workspace: 'ws1',
          topic: 't1',
          level: 'l1',
          score: 85,
          language: 'en',
          completedAt: new Date('2024-01-01')
        },
        {
          participantName: 'Jane',
          workspace: 'ws1',
          topic: 't1',
          level: 'l1',
          score: 90,
          language: 'en',
          completedAt: new Date('2024-01-02')
        }
      ];

      vi.mocked(mockDatabaseService.getScores).mockResolvedValue(mockScores);

      // Act
      const result = await scoreService.getScores();

      // Assert
      expect(result).toHaveLength(2);
      expect(result[0].participantName).toBe('Jane'); // More recent first
      expect(result[1].participantName).toBe('John');
    });
  });

  describe('getLeaderboard', () => {
    it('should return scores sorted by score descending', async () => {
      // Arrange
      const mockScores: Score[] = [
        {
          participantName: 'John',
          workspace: 'ws1',
          topic: 't1',
          level: 'l1',
          score: 85,
          language: 'en',
          completedAt: new Date('2024-01-01')
        },
        {
          participantName: 'Jane',
          workspace: 'ws1',
          topic: 't1',
          level: 'l1',
          score: 90,
          language: 'en',
          completedAt: new Date('2024-01-02')
        }
      ];

      vi.mocked(mockDatabaseService.getScores).mockResolvedValue(mockScores);

      // Act
      const result = await scoreService.getLeaderboard();

      // Assert
      expect(result).toHaveLength(2);
      expect(result[0].score).toBe(90); // Higher score first
      expect(result[1].score).toBe(85);
    });
  });

  describe('getBestScores', () => {
    it('should return best scores for participant', async () => {
      // Arrange
      const mockScores: Score[] = [
        {
          participantName: 'John Doe',
          workspace: 'ws1',
          topic: 't1',
          level: 'l1',
          score: 85,
          language: 'en',
          completedAt: new Date('2024-01-01')
        },
        {
          participantName: 'John Doe',
          workspace: 'ws1',
          topic: 't1',
          level: 'l1',
          score: 90,
          language: 'en',
          completedAt: new Date('2024-01-02')
        },
        {
          participantName: 'Jane',
          workspace: 'ws1',
          topic: 't1',
          level: 'l1',
          score: 95,
          language: 'en',
          completedAt: new Date('2024-01-01')
        }
      ];

      vi.mocked(mockDatabaseService.getScores).mockResolvedValue(mockScores);

      // Act
      const result = await scoreService.getBestScores('John Doe');

      // Assert
      expect(result).toHaveLength(1);
      expect(result[0].score).toBe(90); // Best score for John Doe
      expect(result[0].participantName).toBe('John Doe');
    });
  });

  describe('getParticipantStats', () => {
    it('should calculate participant statistics correctly', async () => {
      // Arrange
      const mockScores: Score[] = [
        {
          participantName: 'John Doe',
          workspace: 'ws1',
          topic: 't1',
          level: 'l1',
          score: 80,
          language: 'en',
          completedAt: new Date('2024-01-01')
        },
        {
          participantName: 'John Doe',
          workspace: 'ws1',
          topic: 't2',
          level: 'l1',
          score: 90,
          language: 'es',
          completedAt: new Date('2024-01-02')
        }
      ];

      vi.mocked(mockDatabaseService.getScores).mockResolvedValue(mockScores);

      // Act
      const result = await scoreService.getParticipantStats('John Doe');

      // Assert
      expect(result.totalAttempts).toBe(2);
      expect(result.averageScore).toBe(85);
      expect(result.bestScore).toBe(90);
      expect(result.completedWorkspaces.size).toBe(1);
      expect(result.completedTopics.size).toBe(2);
      expect(result.languagesUsed.size).toBe(2);
    });
  });
});