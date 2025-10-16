// Export all service implementations
export { FileReaderServiceImpl, fileReaderService } from './file-reader';
export { AuthServiceImpl } from './auth';
export { EvaluationServiceImpl, createEvaluationService } from './evaluation';
export { ScoreServiceImpl, createScoreService } from './score';
export { createServices, ServiceContainer, EvaluationSystemExample } from './service-factory';
export * from './interfaces';