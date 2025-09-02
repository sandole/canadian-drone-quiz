import { QuizTopic, DifficultyLevel } from './enums';

/**
 * Metadata for content chunk processing and quality tracking
 */
export interface ChunkMetadata {
  processedAt: Date;
  wordCount: number;
  qualityScore: number;
  questionCount: number;
}

/**
 * Content chunk interface for regulation text storage
 */
export interface ContentChunk {
  /** Unique chunk identifier */
  id: string;
  /** Full regulation text content */
  content: string;
  /** Regulation reference (e.g., "CAR 901.40") */
  regulation: string;
  /** Associated topic category */
  topic: QuizTopic;
  /** Assessed difficulty level */
  difficulty: DifficultyLevel;
  /** Extracted keywords for search */
  keywords: string[];
  /** Original PDF page number */
  sourcePage: number;
  /** Processing and quality metadata */
  metadata: ChunkMetadata;
}