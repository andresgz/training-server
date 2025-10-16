/**
 * Service Factory
 * Creates and wires up all services with their dependencies
 */

import { FileReaderServiceImpl } from './file-reader';
import { EvaluationServiceImpl } from './evaluation';
import { ScoreServiceImpl } from './score';
import { AuthServiceImpl } from './auth';
import { DatabaseService } from './interfaces';
import { Env } from '../types/env';

/**
 * Service container that holds all initialized services
 */
export interface ServiceContainer {
  fileReaderService: FileReaderServiceImpl;
  evaluationService: EvaluationServiceImpl;
  scoreService: ScoreServiceImpl;
  authService: AuthServiceImpl;
  databaseService: DatabaseService;
}

/**
 * Service Factory class for creating services with proper dependency injection
 */
export class ServiceFactory {
  private env: Env;
  private databaseService: DatabaseService;
  private services: Partial<ServiceContainer> = {};

  constructor(env: Env, databaseService: DatabaseService) {
    this.env = env;
    this.databaseService = databaseService;
  }

  createFileReaderService(): FileReaderServiceImpl {
    if (!this.services.fileReaderService) {
      this.services.fileReaderService = new FileReaderServiceImpl();
    }
    return this.services.fileReaderService;
  }

  createScoreService(): ScoreServiceImpl {
    if (!this.services.scoreService) {
      this.services.scoreService = new ScoreServiceImpl(this.databaseService);
    }
    return this.services.scoreService;
  }

  createEvaluationService(): EvaluationServiceImpl {
    if (!this.services.evaluationService) {
      const fileReaderService = this.createFileReaderService();
      const scoreService = this.createScoreService();
      this.services.evaluationService = new EvaluationServiceImpl(fileReaderService, scoreService);
    }
    return this.services.evaluationService;
  }

  createAuthService(): AuthServiceImpl {
    if (!this.services.authService) {
      this.services.authService = new AuthServiceImpl(this.env, this.databaseService);
    }
    return this.services.authService;
  }
}

/**
 * Create all services with proper dependency injection
 */
export function createServices(env: Env, databaseService: DatabaseService): ServiceContainer {
  // Create file reader service (no dependencies)
  const fileReaderService = new FileReaderServiceImpl();
  
  // Create score service (depends on database)
  const scoreService = new ScoreServiceImpl(databaseService);
  
  // Create evaluation service (depends on file reader and score service)
  const evaluationService = new EvaluationServiceImpl(fileReaderService, scoreService);
  
  // Create auth service (depends on env and database)
  const authService = new AuthServiceImpl(env, databaseService);

  return {
    fileReaderService,
    evaluationService,
    scoreService,
    authService,
    databaseService
  };
}

/**
 * Example usage of the evaluation system
 */
export class EvaluationSystemExample {
  constructor(private services: ServiceContainer) {}

  /**
   * Complete evaluation workflow example
   */
  async runCompleteEvaluationWorkflow(
    participantName: string,
    workspace: string,
    topic: string,
    level: string,
    language: 'en' | 'es',
    answers: Array<{ questionId: string; selectedAnswer: number }>
  ) {
    try {
      // Step 1: Get evaluation content and questions
      console.log('Getting evaluation content...');
      const evaluation = await this.services.evaluationService.getEvaluation(
        workspace, 
        topic, 
        level, 
        language
      );
      
      console.log(`Evaluation loaded: ${evaluation.questions.length} questions`);
      
      // Step 2: Submit answers and get results
      console.log('Submitting evaluation...');
      const result = await this.services.evaluationService.submitEvaluation(
        participantName,
        answers,
        evaluation.id
      );
      
      console.log(`Evaluation completed! Score: ${result.score}%`);
      console.log(`Correct answers: ${result.correctAnswers}/${result.totalQuestions}`);
      
      // Step 3: Get updated leaderboard
      console.log('Getting leaderboard...');
      const leaderboard = await this.services.scoreService.getLeaderboard({
        workspace,
        topic,
        level,
        language
      });
      
      console.log(`Leaderboard has ${leaderboard.length} entries`);
      
      // Step 4: Get participant stats
      console.log('Getting participant statistics...');
      const stats = await this.services.scoreService.getParticipantStats(participantName);
      
      console.log(`Participant stats: ${stats.totalAttempts} attempts, best score: ${stats.bestScore}%`);
      
      return {
        evaluation,
        result,
        leaderboard,
        stats
      };
    } catch (error) {
      console.error('Evaluation workflow failed:', error);
      throw error;
    }
  }

  /**
   * Admin workflow example
   */
  async runAdminWorkflow() {
    try {
      // Get aggregated statistics
      const aggregatedStats = await this.services.scoreService.getAggregatedStats();
      
      console.log('System Statistics:');
      console.log(`- Total participants: ${aggregatedStats.totalParticipants}`);
      console.log(`- Total attempts: ${aggregatedStats.totalAttempts}`);
      console.log(`- Average score: ${aggregatedStats.averageScore}%`);
      console.log(`- Top performers: ${aggregatedStats.topPerformers.length}`);
      
      // Get leaderboard with ranks
      const rankedLeaderboard = await this.services.scoreService.getLeaderboardWithRanks();
      
      console.log('\nTop 5 Leaderboard:');
      rankedLeaderboard.slice(0, 5).forEach(entry => {
        console.log(`${entry.rank}. ${entry.participantName} - ${entry.score}% ${entry.tied ? '(tied)' : ''}`);
      });
      
      return {
        aggregatedStats,
        rankedLeaderboard
      };
    } catch (error) {
      console.error('Admin workflow failed:', error);
      throw error;
    }
  }
}