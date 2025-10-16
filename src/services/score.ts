import { ScoreService } from './interfaces';
import { DatabaseService } from './interfaces';
import { Score, ScoreFilters } from '../types/models';

/**
 * Score Service Implementation
 * Handles score persistence, tracking, and leaderboard functionality
 */
export class ScoreServiceImpl implements ScoreService {
  constructor(private databaseService: DatabaseService) {}

  /**
   * Save participant score with tracking support for multiple attempts
   * Requirements: 1.3, 1.4, 1.5, 10.3
   */
  async saveScore(
    participantName: string,
    workspace: string,
    topic: string,
    level: string,
    score: number,
    lang: string
  ): Promise<void> {
    // Validate inputs
    this.validateScoreInputs(participantName, workspace, topic, level, score, lang);

    try {
      // Note: We're allowing multiple attempts by design
      // Each submission creates a new score record
      // This supports the requirement for tracking multiple evaluation attempts
      
      // For now, we'll assume totalQuestions is derived from the score
      // In a real implementation, this should be passed as a parameter
      // or calculated based on the actual questions
      const totalQuestions = 100; // This should be calculated from actual questions
      
      await this.databaseService.saveScore(
        participantName.trim(),
        workspace,
        topic,
        level,
        score,
        totalQuestions,
        lang
      );
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to save score: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Get scores with optional filtering
   * Requirements: 10.1, 10.2, 10.4, 10.5
   */
  async getScores(filters?: ScoreFilters): Promise<Score[]> {
    try {
      const scores = await this.databaseService.getScores(filters);
      
      // Sort by completion date (most recent first) by default
      return scores.sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to get scores: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Get leaderboard (scores ordered from highest to lowest)
   * Requirements: 10.1, 10.2, 10.4, 10.5
   */
  async getLeaderboard(filters?: ScoreFilters): Promise<Score[]> {
    try {
      const scores = await this.databaseService.getScores(filters);
      
      // Sort by score (highest first), then by completion date (most recent first) for ties
      return scores.sort((a, b) => {
        if (a.score !== b.score) {
          return b.score - a.score; // Higher score first
        }
        return b.completedAt.getTime() - a.completedAt.getTime(); // More recent first for ties
      });
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to get leaderboard: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Get participant's best scores (highest score per workspace/topic/level/language combination)
   */
  async getBestScores(participantName: string, filters?: ScoreFilters): Promise<Score[]> {
    try {
      // Get all scores for the participant
      const participantFilters = { ...filters };
      const allScores = await this.getScores(participantFilters);
      
      // Filter by participant name
      const participantScores = allScores.filter(
        score => score.participantName.toLowerCase() === participantName.toLowerCase()
      );

      // Group by workspace/topic/level/language combination and get best score for each
      const bestScoresMap = new Map<string, Score>();
      
      for (const score of participantScores) {
        const key = `${score.workspace}:${score.topic}:${score.level}:${score.language}`;
        const existingBest = bestScoresMap.get(key);
        
        if (!existingBest || score.score > existingBest.score || 
            (score.score === existingBest.score && score.completedAt > existingBest.completedAt)) {
          bestScoresMap.set(key, score);
        }
      }

      return Array.from(bestScoresMap.values()).sort((a, b) => b.score - a.score);
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to get best scores: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Get participant statistics
   */
  async getParticipantStats(participantName: string): Promise<{
    totalAttempts: number;
    averageScore: number;
    bestScore: number;
    completedWorkspaces: Set<string>;
    completedTopics: Set<string>;
    completedLevels: Set<string>;
    languagesUsed: Set<string>;
    firstAttempt?: Date;
    lastAttempt?: Date;
  }> {
    try {
      const allScores = await this.getScores();
      const participantScores = allScores.filter(
        score => score.participantName.toLowerCase() === participantName.toLowerCase()
      );

      if (participantScores.length === 0) {
        return {
          totalAttempts: 0,
          averageScore: 0,
          bestScore: 0,
          completedWorkspaces: new Set(),
          completedTopics: new Set(),
          completedLevels: new Set(),
          languagesUsed: new Set()
        };
      }

      const totalScore = participantScores.reduce((sum, score) => sum + score.score, 0);
      const averageScore = Math.round(totalScore / participantScores.length);
      const bestScore = Math.max(...participantScores.map(s => s.score));
      
      const sortedByDate = participantScores.sort((a, b) => a.completedAt.getTime() - b.completedAt.getTime());

      return {
        totalAttempts: participantScores.length,
        averageScore,
        bestScore,
        completedWorkspaces: new Set(participantScores.map(s => s.workspace)),
        completedTopics: new Set(participantScores.map(s => s.topic)),
        completedLevels: new Set(participantScores.map(s => s.level)),
        languagesUsed: new Set(participantScores.map(s => s.language)),
        firstAttempt: sortedByDate[0]?.completedAt,
        lastAttempt: sortedByDate[sortedByDate.length - 1]?.completedAt
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to get participant stats: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Get leaderboard with ranking information
   */
  async getLeaderboardWithRanks(filters?: ScoreFilters): Promise<Array<Score & { rank: number; tied?: boolean }>> {
    try {
      const leaderboard = await this.getLeaderboard(filters);
      const rankedLeaderboard: Array<Score & { rank: number; tied?: boolean }> = [];
      
      let currentRank = 1;
      let previousScore: number | null = null;
      let tiedCount = 0;

      for (let i = 0; i < leaderboard.length; i++) {
        const score = leaderboard[i];
        
        if (previousScore !== null && score.score < previousScore) {
          // Score changed, update rank
          currentRank = i + 1;
          tiedCount = 0;
        } else if (previousScore !== null && score.score === previousScore) {
          // Same score as previous, mark as tied
          tiedCount++;
        }

        rankedLeaderboard.push({
          ...score,
          rank: currentRank,
          tied: tiedCount > 0 || (i + 1 < leaderboard.length && leaderboard[i + 1].score === score.score)
        });

        previousScore = score.score;
      }

      return rankedLeaderboard;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to get ranked leaderboard: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Get aggregated statistics for admin dashboard
   */
  async getAggregatedStats(filters?: ScoreFilters): Promise<{
    totalParticipants: number;
    totalAttempts: number;
    averageScore: number;
    highestScore: number;
    lowestScore: number;
    scoreDistribution: { range: string; count: number }[];
    topPerformers: Array<{ participantName: string; bestScore: number; attempts: number }>;
    activityByLanguage: { language: string; attempts: number; averageScore: number }[];
  }> {
    try {
      const allScores = await this.getScores(filters);
      
      if (allScores.length === 0) {
        return {
          totalParticipants: 0,
          totalAttempts: 0,
          averageScore: 0,
          highestScore: 0,
          lowestScore: 0,
          scoreDistribution: [],
          topPerformers: [],
          activityByLanguage: []
        };
      }

      // Basic statistics
      const uniqueParticipants = new Set(allScores.map(s => s.participantName.toLowerCase()));
      const scores = allScores.map(s => s.score);
      const totalScore = scores.reduce((sum, score) => sum + score, 0);
      
      // Score distribution (0-20, 21-40, 41-60, 61-80, 81-100)
      const scoreRanges = [
        { range: '0-20', min: 0, max: 20, count: 0 },
        { range: '21-40', min: 21, max: 40, count: 0 },
        { range: '41-60', min: 41, max: 60, count: 0 },
        { range: '61-80', min: 61, max: 80, count: 0 },
        { range: '81-100', min: 81, max: 100, count: 0 }
      ];

      for (const score of scores) {
        for (const range of scoreRanges) {
          if (score >= range.min && score <= range.max) {
            range.count++;
            break;
          }
        }
      }

      // Top performers (best score per participant)
      const participantBestScores = new Map<string, { bestScore: number; attempts: number }>();
      for (const score of allScores) {
        const key = score.participantName.toLowerCase();
        const existing = participantBestScores.get(key);
        
        if (!existing) {
          participantBestScores.set(key, { bestScore: score.score, attempts: 1 });
        } else {
          existing.attempts++;
          if (score.score > existing.bestScore) {
            existing.bestScore = score.score;
          }
        }
      }

      const topPerformers = Array.from(participantBestScores.entries())
        .map(([name, stats]) => ({
          participantName: name,
          bestScore: stats.bestScore,
          attempts: stats.attempts
        }))
        .sort((a, b) => b.bestScore - a.bestScore)
        .slice(0, 10); // Top 10

      // Activity by language
      const languageStats = new Map<string, { attempts: number; totalScore: number }>();
      for (const score of allScores) {
        const existing = languageStats.get(score.language);
        if (!existing) {
          languageStats.set(score.language, { attempts: 1, totalScore: score.score });
        } else {
          existing.attempts++;
          existing.totalScore += score.score;
        }
      }

      const activityByLanguage = Array.from(languageStats.entries())
        .map(([language, stats]) => ({
          language,
          attempts: stats.attempts,
          averageScore: Math.round(stats.totalScore / stats.attempts)
        }))
        .sort((a, b) => b.attempts - a.attempts);

      return {
        totalParticipants: uniqueParticipants.size,
        totalAttempts: allScores.length,
        averageScore: Math.round(totalScore / allScores.length),
        highestScore: Math.max(...scores),
        lowestScore: Math.min(...scores),
        scoreDistribution: scoreRanges.map(r => ({ range: r.range, count: r.count })),
        topPerformers,
        activityByLanguage
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to get aggregated stats: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Validate score inputs
   */
  private validateScoreInputs(
    participantName: string,
    workspace: string,
    topic: string,
    level: string,
    score: number,
    lang: string
  ): void {
    if (!participantName || participantName.trim().length === 0) {
      throw new Error('Participant name is required');
    }

    if (participantName.trim().length > 100) {
      throw new Error('Participant name must be 100 characters or less');
    }

    if (!workspace || workspace.trim().length === 0) {
      throw new Error('Workspace is required');
    }

    if (!topic || topic.trim().length === 0) {
      throw new Error('Topic is required');
    }

    if (!level || level.trim().length === 0) {
      throw new Error('Level is required');
    }

    if (typeof score !== 'number' || isNaN(score) || score < 0 || score > 100) {
      throw new Error('Score must be a number between 0 and 100');
    }

    if (!['en', 'es'].includes(lang)) {
      throw new Error('Language must be "en" or "es"');
    }
  }
}

/**
 * Factory function to create score service with dependencies
 */
export function createScoreService(databaseService: DatabaseService): ScoreService {
  return new ScoreServiceImpl(databaseService);
}