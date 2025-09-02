import { QuizTopic, DifficultyLevel } from './enums';

/**
 * Metadata for tracking question quality and usage
 */
export interface QuestionMetadata {
  createdAt: Date;
  lastValidated: Date;
  accuracyScore: number;
  usageCount: number;
  userFeedback: number[];
}

/**
 * Core question interface for quiz questions
 */
export interface Question {
  /** Unique identifier (e.g., "car901_altitude_01") */
  id: string;
  /** Topic category */
  topic: QuizTopic;
  /** Difficulty level */
  difficulty: DifficultyLevel;
  /** Question text */
  question: string;
  /** Array of 4 answer choices */
  choices: string[];
  /** Index of correct answer (0-3) */
  correct: number;
  /** Detailed explanation with context */
  explanation: string;
  /** Specific regulation citation (e.g., "CAR 901.40") */
  regulation: string;
  /** Reference to source content chunk */
  sourceChunkId: string;
  /** Additional metadata for tracking */
  metadata: QuestionMetadata;
}