import { EvaluationService, ScoreService } from './interfaces';
import { FileReaderService } from './interfaces';
import { 
  EvaluationData, 
  EvaluationResult, 
  Answer, 
  Question, 
  PublicQuestion, 
  QuestionFeedback 
} from '../types/models';

/**
 * Evaluation Service Implementation
 * Handles evaluation logic, scoring, and feedback generation
 */
export class EvaluationServiceImpl implements EvaluationService {
  constructor(
    private fileReaderService: FileReaderService,
    private scoreService?: ScoreService
  ) {}

  /**
   * Get evaluation content and questions for a specific workspace/topic/level/language
   * Requirements: 1.1, 1.2, 6.1, 6.2
   */
  async getEvaluation(
    workspace: string, 
    topic: string, 
    level: string, 
    lang: string
  ): Promise<EvaluationData> {
    // Validate language parameter
    if (!['en', 'es'].includes(lang)) {
      throw new Error(`Unsupported language: ${lang}. Supported languages are: en, es`);
    }

    try {
      // Get content and questions in parallel for better performance
      const [content, questions] = await Promise.all([
        this.fileReaderService.getContent(workspace, topic, level),
        this.fileReaderService.getQuestions(workspace, topic, level, lang)
      ]);

      // Generate unique evaluation ID
      const evaluationId = this.generateEvaluationId(workspace, topic, level, lang);

      // Convert questions to public format (without correct answers)
      const publicQuestions = this.convertToPublicQuestions(questions);

      return {
        id: evaluationId,
        content,
        questions: publicQuestions
      };
    } catch (error) {
      if (error instanceof Error) {
        // Re-throw with more context
        throw new Error(`Failed to get evaluation for ${workspace}/${topic}/${level} (${lang}): ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Submit evaluation answers and get immediate feedback with scores
   * Requirements: 1.2, 1.3, 6.2, 6.4
   */
  async submitEvaluation(
    participantName: string, 
    answers: Answer[], 
    evaluationId: string
  ): Promise<EvaluationResult> {
    // Validate participant name
    if (!participantName || participantName.trim().length === 0) {
      throw new Error('Participant name is required');
    }

    // Validate evaluation ID and extract components
    const evaluationComponents = this.parseEvaluationId(evaluationId);
    if (!evaluationComponents) {
      throw new Error('Invalid evaluation ID format');
    }

    const { workspace, topic, level, lang } = evaluationComponents;

    try {
      // Get the correct answers for validation
      const correctQuestions = await this.fileReaderService.getQuestions(workspace, topic, level, lang);

      // Validate submitted answers
      this.validateAnswers(answers, correctQuestions);

      // Calculate score
      const score = this.calculateScore(answers, correctQuestions);

      // Generate detailed feedback
      const feedback = this.generateFeedback(answers, correctQuestions);

      // Count correct answers
      const correctAnswers = feedback.filter(f => f.correct).length;

      // Save score if score service is available
      if (this.scoreService) {
        try {
          await this.scoreService.saveScore(
            participantName.trim(),
            workspace,
            topic,
            level,
            score,
            lang
          );
        } catch (scoreError) {
          // Log the error but don't fail the evaluation
          console.error('Failed to save score:', scoreError);
        }
      }

      return {
        score,
        totalQuestions: correctQuestions.length,
        correctAnswers,
        feedback
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to submit evaluation: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Calculate score based on correct answers
   * Requirements: 1.3
   */
  calculateScore(answers: Answer[], correctAnswers: Question[]): number {
    if (correctAnswers.length === 0) {
      return 0;
    }

    // Create a map of correct answers for quick lookup
    const correctAnswerMap = new Map<string, number>();
    correctAnswers.forEach(question => {
      correctAnswerMap.set(question.id, question.correctAnswer);
    });

    // Count correct answers
    let correctCount = 0;
    for (const answer of answers) {
      const correctAnswer = correctAnswerMap.get(answer.questionId);
      if (correctAnswer !== undefined && answer.selectedAnswer === correctAnswer) {
        correctCount++;
      }
    }

    // Calculate percentage score (0-100)
    const score = Math.round((correctCount / correctAnswers.length) * 100);
    return score;
  }

  /**
   * Generate unique evaluation ID
   */
  private generateEvaluationId(workspace: string, topic: string, level: string, lang: string): string {
    const timestamp = Date.now();
    const components = [workspace, topic, level, lang, timestamp].join(':');
    return Buffer.from(components).toString('base64url');
  }

  /**
   * Parse evaluation ID to extract components
   */
  private parseEvaluationId(evaluationId: string): {
    workspace: string;
    topic: string;
    level: string;
    lang: string;
    timestamp: number;
  } | null {
    try {
      const decoded = Buffer.from(evaluationId, 'base64url').toString();
      const parts = decoded.split(':');
      
      if (parts.length !== 5) {
        return null;
      }

      const [workspace, topic, level, lang, timestampStr] = parts;
      const timestamp = parseInt(timestampStr, 10);

      if (isNaN(timestamp)) {
        return null;
      }

      return { workspace, topic, level, lang, timestamp };
    } catch {
      return null;
    }
  }

  /**
   * Convert questions to public format (without correct answers)
   */
  private convertToPublicQuestions(questions: Question[]): PublicQuestion[] {
    return questions.map(question => ({
      id: question.id,
      text: question.text,
      options: [...question.options] // Create a copy to avoid mutation
    }));
  }

  /**
   * Validate submitted answers against questions
   */
  private validateAnswers(answers: Answer[], questions: Question[]): void {
    // Create a set of valid question IDs
    const validQuestionIds = new Set(questions.map(q => q.id));

    // Validate each answer
    for (const answer of answers) {
      // Check if question ID exists
      if (!validQuestionIds.has(answer.questionId)) {
        throw new Error(`Invalid question ID: ${answer.questionId}`);
      }

      // Find the corresponding question to validate answer range
      const question = questions.find(q => q.id === answer.questionId);
      if (!question) {
        throw new Error(`Question not found: ${answer.questionId}`);
      }

      // Validate selected answer is within valid range
      if (typeof answer.selectedAnswer !== 'number' || 
          answer.selectedAnswer < 0 || 
          answer.selectedAnswer >= question.options.length) {
        throw new Error(`Invalid answer for question ${answer.questionId}: must be between 0 and ${question.options.length - 1}`);
      }
    }

    // Check for duplicate answers
    const answerQuestionIds = answers.map(a => a.questionId);
    const uniqueQuestionIds = new Set(answerQuestionIds);
    if (answerQuestionIds.length !== uniqueQuestionIds.size) {
      throw new Error('Duplicate answers for the same question are not allowed');
    }

    // Optionally, we could require answers for all questions
    // For now, we'll allow partial submissions
  }

  /**
   * Generate detailed feedback for each question
   */
  private generateFeedback(answers: Answer[], questions: Question[]): QuestionFeedback[] {
    const feedback: QuestionFeedback[] = [];
    
    // Create a map of submitted answers for quick lookup
    const answerMap = new Map<string, number>();
    answers.forEach(answer => {
      answerMap.set(answer.questionId, answer.selectedAnswer);
    });

    // Generate feedback for each question
    for (const question of questions) {
      const submittedAnswer = answerMap.get(question.id);
      const isCorrect = submittedAnswer !== undefined && submittedAnswer === question.correctAnswer;

      feedback.push({
        questionId: question.id,
        correct: isCorrect,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation
      });
    }

    return feedback;
  }
}

/**
 * Factory function to create evaluation service with dependencies
 */
export function createEvaluationService(
  fileReaderService: FileReaderService, 
  scoreService?: ScoreService
): EvaluationService {
  return new EvaluationServiceImpl(fileReaderService, scoreService);
}