import { Question } from './question';
import { QuizTopic, DifficultyLevel } from './enums';

/**
 * User answer for a specific question
 */
export interface UserAnswer {
  questionId: string;
  selectedChoice: number;
  isCorrect: boolean;
  timeSpent: number;
  timestamp: Date;
}

/**
 * Session progress tracking
 */
export interface SessionProgress {
  currentQuestionIndex: number;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  timeElapsed: number;
  completionPercentage: number;
}

/**
 * Quiz session interface for session management
 */
export interface QuizSession {
  sessionId: string;
  /** Optional for anonymous sessions */
  userId?: string;
  topic: QuizTopic;
  difficulty: DifficultyLevel;
  questions: Question[];
  answers: UserAnswer[];
  startTime: Date;
  endTime?: Date;
  score: number;
  progress: SessionProgress;
}