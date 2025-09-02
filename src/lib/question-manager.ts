import { Question, ContentChunk, QuizTopic, DifficultyLevel } from '@/types';
import { storage } from './storage';
import { 
  generateQuestion, 
  generateQuestions, 
  QuestionGenerationRequest,
  HuggingFaceError,
  RateLimitError,
  getAPIUsageStats
} from './huggingface';
import { ContentValidator, ValidationResult } from './content-validator';

/**
 * Configuration for question generation workflow
 */
export interface QuestionGenerationConfig {
  batchSize: number;
  maxQuestionsPerChunk: number;
  minQualityScore: number;
  delayBetweenBatches: number;
  retryAttempts: number;
  enableQualityValidation: boolean;
}

/**
 * Default configuration for question generation
 */
export const DEFAULT_GENERATION_CONFIG: QuestionGenerationConfig = {
  batchSize: 2,
  maxQuestionsPerChunk: 3,
  minQualityScore: 0.7,
  delayBetweenBatches: 3000,
  retryAttempts: 2,
  enableQualityValidation: true,
};

/**
 * Result of batch question generation
 */
export interface BatchGenerationResult {
  success: boolean;
  totalRequested: number;
  totalGenerated: number;
  totalFailed: number;
  questions: Question[];
  errors: string[];
  processingTime: number;
  apiUsage: ReturnType<typeof getAPIUsageStats>;
  qualityStats: {
    averageScore: number;
    passedValidation: number;
    failedValidation: number;
  };
}

/**
 * Question bank statistics
 */
export interface QuestionBankStats {
  totalQuestions: number;
  questionsByTopic: Record<QuizTopic, number>;
  questionsByDifficulty: Record<DifficultyLevel, number>;
  averageQualityScore: number;
  lastGenerated: Date | null;
  storageUsage: {
    used: number;
    available: number;
    percentage: number;
  };
}

/**
 * Question generation workflow options
 */
export interface GenerationWorkflowOptions {
  topics?: QuizTopic[];
  difficulties?: DifficultyLevel[];
  maxQuestions?: number;
  prioritizeTopics?: boolean;
  balanceDistribution?: boolean;
}

/**
 * Question quality metrics
 */
export interface QuestionQualityMetrics {
  questionId: string;
  qualityScore: number;
  validationResult: ValidationResult;
  usageStats: {
    timesAnswered: number;
    correctRate: number;
    averageResponseTime: number;
  };
  feedback: {
    averageRating: number;
    totalRatings: number;
    reportedIssues: string[];
  };
}

/**
 * Main question generation and management system
 */
export class QuestionManager {
  private config: QuestionGenerationConfig;
  private contentValidator: ContentValidator;

  constructor(config: QuestionGenerationConfig = DEFAULT_GENERATION_CONFIG) {
    this.config = config;
    this.contentValidator = new ContentValidator();
  }

  /**
   * Generate questions from all available content chunks
   */
  async generateQuestionsFromAllChunks(
    options: GenerationWorkflowOptions = {}
  ): Promise<BatchGenerationResult> {
    const startTime = Date.now();
    const contentChunks = storage.getContentChunks();
    
    if (contentChunks.length === 0) {
      return {
        success: false,
        totalRequested: 0,
        totalGenerated: 0,
        totalFailed: 0,
        questions: [],
        errors: ['No content chunks available for question generation'],
        processingTime: Date.now() - startTime,
        apiUsage: getAPIUsageStats(),
        qualityStats: {
          averageScore: 0,
          passedValidation: 0,
          failedValidation: 0,
        },
      };
    }

    // Filter chunks based on options
    const filteredChunks = this.filterChunks(contentChunks, options);
    
    if (filteredChunks.length === 0) {
      return {
        success: false,
        totalRequested: 0,
        totalGenerated: 0,
        totalFailed: 0,
        questions: [],
        errors: ['No content chunks match the specified criteria'],
        processingTime: Date.now() - startTime,
        apiUsage: getAPIUsageStats(),
        qualityStats: {
          averageScore: 0,
          passedValidation: 0,
          failedValidation: 0,
        },
      };
    }

    return await this.generateQuestionsFromChunks(filteredChunks, options);
  }

  /**
   * Generate questions from specific content chunks
   */
  async generateQuestionsFromChunks(
    chunks: ContentChunk[],
    options: GenerationWorkflowOptions = {}
  ): Promise<BatchGenerationResult> {
    const startTime = Date.now();
    const errors: string[] = [];
    const generatedQuestions: Question[] = [];
    let totalRequested = 0;
    let totalFailed = 0;
    const qualityScores: number[] = [];

    try {
      // Create generation requests
      const requests = this.createGenerationRequests(chunks, options);
      totalRequested = requests.length;

      if (totalRequested === 0) {
        return {
          success: false,
          totalRequested: 0,
          totalGenerated: 0,
          totalFailed: 0,
          questions: [],
          errors: ['No generation requests created from provided chunks'],
          processingTime: Date.now() - startTime,
          apiUsage: getAPIUsageStats(),
          qualityStats: {
            averageScore: 0,
            passedValidation: 0,
            failedValidation: 0,
          },
        };
      }

      // Process requests in batches
      const batchResults = await this.processBatchRequests(requests);
      
      // Validate and score generated questions
      for (const question of batchResults.questions) {
        try {
          const qualityResult = await this.validateAndScoreQuestion(question);
          
          if (qualityResult.isValid) {
            // Update question with quality score
            question.metadata.accuracyScore = qualityResult.score;
            generatedQuestions.push(question);
            qualityScores.push(qualityResult.score);
          } else {
            totalFailed++;
            errors.push(`Question failed quality validation: ${qualityResult.issues.map(i => i.message).join(', ')}`);
          }
        } catch (validationError) {
          totalFailed++;
          const errorMessage = validationError instanceof Error ? validationError.message : 'Unknown validation error';
          errors.push(`Question validation error: ${errorMessage}`);
        }
      }

      // Add batch processing errors
      errors.push(...batchResults.errors);
      totalFailed += batchResults.totalFailed;

      // Store generated questions
      if (generatedQuestions.length > 0) {
        const stored = storage.storeQuestions(generatedQuestions);
        if (!stored) {
          errors.push('Failed to store some questions in localStorage');
        }

        // Update content chunk metadata
        await this.updateChunkMetadata(chunks, generatedQuestions);
      }

      const averageScore = qualityScores.length > 0 
        ? qualityScores.reduce((sum, score) => sum + score, 0) / qualityScores.length 
        : 0;

      return {
        success: generatedQuestions.length > 0,
        totalRequested,
        totalGenerated: generatedQuestions.length,
        totalFailed,
        questions: generatedQuestions,
        errors: errors.length > 0 ? errors : [],
        processingTime: Date.now() - startTime,
        apiUsage: getAPIUsageStats(),
        qualityStats: {
          averageScore,
          passedValidation: generatedQuestions.length,
          failedValidation: totalFailed,
        },
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      errors.push(`Batch generation failed: ${errorMessage}`);

      return {
        success: false,
        totalRequested,
        totalGenerated: generatedQuestions.length,
        totalFailed: totalRequested - generatedQuestions.length,
        questions: generatedQuestions,
        errors,
        processingTime: Date.now() - startTime,
        apiUsage: getAPIUsageStats(),
        qualityStats: {
          averageScore: 0,
          passedValidation: generatedQuestions.length,
          failedValidation: totalRequested - generatedQuestions.length,
        },
      };
    }
  }

  /**
   * Generate questions for a specific topic and difficulty
   */
  async generateQuestionsForTopic(
    topic: QuizTopic,
    difficulty: DifficultyLevel,
    count: number = 5
  ): Promise<BatchGenerationResult> {
    const chunks = storage.getContentChunks().filter(chunk => 
      chunk.topic === topic && chunk.difficulty === difficulty
    );

    if (chunks.length === 0) {
      return {
        success: false,
        totalRequested: 0,
        totalGenerated: 0,
        totalFailed: 0,
        questions: [],
        errors: [`No content chunks found for topic ${topic} and difficulty ${difficulty}`],
        processingTime: 0,
        apiUsage: getAPIUsageStats(),
        qualityStats: {
          averageScore: 0,
          passedValidation: 0,
          failedValidation: 0,
        },
      };
    }

    return await this.generateQuestionsFromChunks(chunks, {
      topics: [topic],
      difficulties: [difficulty],
      maxQuestions: count,
    });
  }

  /**
   * Get question bank statistics
   */
  getQuestionBankStats(): QuestionBankStats {
    const questions = storage.getQuestions();
    const storageQuota = storage.getStorageQuota();
    
    // Count questions by topic
    const questionsByTopic = Object.values(QuizTopic).reduce((acc, topic) => {
      acc[topic] = questions.filter(q => q.topic === topic).length;
      return acc;
    }, {} as Record<QuizTopic, number>);

    // Count questions by difficulty
    const questionsByDifficulty = Object.values(DifficultyLevel).reduce((acc, difficulty) => {
      acc[difficulty] = questions.filter(q => q.difficulty === difficulty).length;
      return acc;
    }, {} as Record<DifficultyLevel, number>);

    // Calculate average quality score
    const averageQualityScore = questions.length > 0
      ? questions.reduce((sum, q) => sum + q.metadata.accuracyScore, 0) / questions.length
      : 0;

    // Find last generated date
    const lastGenerated = questions.length > 0
      ? questions.reduce((latest, q) => {
          const questionDate = new Date(q.metadata.createdAt);
          return questionDate > latest ? questionDate : latest;
        }, new Date(0))
      : null;

    return {
      totalQuestions: questions.length,
      questionsByTopic,
      questionsByDifficulty,
      averageQualityScore,
      lastGenerated,
      storageUsage: storageQuota,
    };
  }

  /**
   * Get quality metrics for a specific question
   */
  getQuestionQualityMetrics(questionId: string): QuestionQualityMetrics | null {
    const questions = storage.getQuestions();
    const question = questions.find(q => q.id === questionId);
    
    if (!question) {
      return null;
    }

    // Validate question quality
    const validationResult = this.validateQuestionContent(question);
    
    // Calculate usage statistics from quiz sessions
    const sessions = storage.getQuizSessions();
    const questionAnswers = sessions.flatMap(session => 
      session.answers.filter(answer => answer.questionId === questionId)
    );

    const timesAnswered = questionAnswers.length;
    const correctAnswers = questionAnswers.filter(answer => answer.isCorrect).length;
    const correctRate = timesAnswered > 0 ? (correctAnswers / timesAnswered) * 100 : 0;
    const averageResponseTime = timesAnswered > 0
      ? questionAnswers.reduce((sum, answer) => sum + answer.timeSpent, 0) / timesAnswered
      : 0;

    // Calculate feedback metrics
    const feedback = question.metadata.userFeedback;
    const averageRating = feedback.length > 0
      ? feedback.reduce((sum, rating) => sum + rating, 0) / feedback.length
      : 0;

    return {
      questionId,
      qualityScore: question.metadata.accuracyScore,
      validationResult,
      usageStats: {
        timesAnswered,
        correctRate,
        averageResponseTime,
      },
      feedback: {
        averageRating,
        totalRatings: feedback.length,
        reportedIssues: [], // Could be extended to track specific issues
      },
    };
  }

  /**
   * Update question quality based on user feedback
   */
  updateQuestionQuality(questionId: string, feedback: {
    rating?: number;
    isCorrect?: boolean;
    responseTime?: number;
    reportIssue?: string;
  }): boolean {
    try {
      const questions = storage.getQuestions();
      const questionIndex = questions.findIndex(q => q.id === questionId);
      
      if (questionIndex === -1) {
        return false;
      }

      const question = questions[questionIndex];
      
      // Update usage count
      question.metadata.usageCount++;
      
      // Update user feedback
      if (feedback.rating !== undefined) {
        question.metadata.userFeedback.push(feedback.rating);
      }
      
      // Recalculate accuracy score based on usage patterns
      if (feedback.isCorrect !== undefined) {
        const sessions = storage.getQuizSessions();
        const questionAnswers = sessions.flatMap(session => 
          session.answers.filter(answer => answer.questionId === questionId)
        );
        
        const correctRate = questionAnswers.length > 0
          ? questionAnswers.filter(answer => answer.isCorrect).length / questionAnswers.length
          : 0.5;
        
        // Adjust accuracy score based on actual performance
        const performanceAdjustment = (correctRate - 0.5) * 0.2; // ±0.1 adjustment
        question.metadata.accuracyScore = Math.max(0.1, Math.min(1.0, 
          question.metadata.accuracyScore + performanceAdjustment
        ));
      }
      
      // Update last validated timestamp
      question.metadata.lastValidated = new Date();
      
      // Store updated questions
      return storage.storeQuestions(questions);
      
    } catch (error) {
      console.error('Error updating question quality:', error);
      return false;
    }
  }

  /**
   * Remove low-quality questions from the bank
   */
  cleanupQuestionBank(options: {
    minQualityScore?: number;
    minUsageCount?: number;
    maxAge?: number; // days
  } = {}): {
    removed: number;
    remaining: number;
    errors: string[];
  } {
    const {
      minQualityScore = 0.5,
      minUsageCount = 0,
      maxAge = 90,
    } = options;

    try {
      const questions = storage.getQuestions();
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - maxAge);

      const filteredQuestions = questions.filter(question => {
        // Keep questions that meet quality criteria
        const meetsQuality = question.metadata.accuracyScore >= minQualityScore;
        const meetsUsage = question.metadata.usageCount >= minUsageCount;
        const isRecent = new Date(question.metadata.createdAt) > cutoffDate;
        
        return meetsQuality && (meetsUsage || isRecent);
      });

      const removed = questions.length - filteredQuestions.length;
      
      if (removed > 0) {
        storage.storeQuestions(filteredQuestions);
      }

      return {
        removed,
        remaining: filteredQuestions.length,
        errors: [],
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        removed: 0,
        remaining: 0,
        errors: [`Cleanup failed: ${errorMessage}`],
      };
    }
  }

  /**
   * Export question bank for backup or analysis
   */
  exportQuestionBank(): {
    questions: Question[];
    stats: QuestionBankStats;
    exportDate: Date;
    metadata: {
      totalSize: number;
      version: string;
    };
  } {
    const questions = storage.getQuestions();
    const stats = this.getQuestionBankStats();
    const exportData = JSON.stringify(questions);
    
    return {
      questions,
      stats,
      exportDate: new Date(),
      metadata: {
        totalSize: new Blob([exportData]).size,
        version: '1.0.0',
      },
    };
  }

  /**
   * Import questions into the bank
   */
  importQuestionBank(questions: Question[]): {
    imported: number;
    skipped: number;
    errors: string[];
  } {
    const errors: string[] = [];
    let imported = 0;
    let skipped = 0;

    try {
      const existingQuestions = storage.getQuestions();
      const existingIds = new Set(existingQuestions.map(q => q.id));
      
      const newQuestions = questions.filter(question => {
        // Skip if already exists
        if (existingIds.has(question.id)) {
          skipped++;
          return false;
        }
        
        // Validate question structure
        try {
          this.validateQuestionStructure(question);
          imported++;
          return true;
        } catch (validationError) {
          skipped++;
          const errorMessage = validationError instanceof Error ? validationError.message : 'Unknown error';
          errors.push(`Question ${question.id} validation failed: ${errorMessage}`);
          return false;
        }
      });

      if (newQuestions.length > 0) {
        const success = storage.storeQuestions([...existingQuestions, ...newQuestions]);
        if (!success) {
          errors.push('Failed to store imported questions');
        }
      }

      return { imported, skipped, errors };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        imported: 0,
        skipped: questions.length,
        errors: [`Import failed: ${errorMessage}`],
      };
    }
  }

  // Private helper methods

  /**
   * Filter content chunks based on generation options
   */
  private filterChunks(chunks: ContentChunk[], options: GenerationWorkflowOptions): ContentChunk[] {
    let filtered = chunks;

    if (options.topics && options.topics.length > 0) {
      filtered = filtered.filter(chunk => options.topics!.includes(chunk.topic));
    }

    if (options.difficulties && options.difficulties.length > 0) {
      filtered = filtered.filter(chunk => options.difficulties!.includes(chunk.difficulty));
    }

    // Sort by quality score (highest first)
    filtered.sort((a, b) => b.metadata.qualityScore - a.metadata.qualityScore);

    return filtered;
  }

  /**
   * Create generation requests from content chunks
   */
  private createGenerationRequests(
    chunks: ContentChunk[], 
    options: GenerationWorkflowOptions
  ): QuestionGenerationRequest[] {
    const requests: QuestionGenerationRequest[] = [];
    const existingQuestions = storage.getQuestions();
    
    for (const chunk of chunks) {
      // Check how many questions already exist for this chunk
      const existingFromChunk = existingQuestions.filter(q => q.sourceChunkId === chunk.id);
      
      if (existingFromChunk.length >= this.config.maxQuestionsPerChunk) {
        continue; // Skip chunks that already have enough questions
      }

      const questionsToGenerate = Math.min(
        this.config.maxQuestionsPerChunk - existingFromChunk.length,
        options.maxQuestions ? Math.ceil(options.maxQuestions / chunks.length) : this.config.maxQuestionsPerChunk
      );

      for (let i = 0; i < questionsToGenerate; i++) {
        requests.push({
          content: chunk.content,
          topic: chunk.topic,
          difficulty: chunk.difficulty,
          regulation: chunk.regulation,
          sourceChunkId: chunk.id,
        });
      }

      // Respect maxQuestions limit
      if (options.maxQuestions && requests.length >= options.maxQuestions) {
        break;
      }
    }

    return requests.slice(0, options.maxQuestions || requests.length);
  }

  /**
   * Process generation requests in batches
   */
  private async processBatchRequests(requests: QuestionGenerationRequest[]): Promise<{
    questions: Question[];
    errors: string[];
    totalFailed: number;
  }> {
    const questions: Question[] = [];
    const errors: string[] = [];
    let totalFailed = 0;

    // Process in batches to respect rate limits
    for (let i = 0; i < requests.length; i += this.config.batchSize) {
      const batch = requests.slice(i, i + this.config.batchSize);
      
      try {
        const batchQuestions = await generateQuestions(
          batch, 
          this.config.batchSize, 
          this.config.delayBetweenBatches
        );
        
        questions.push(...batchQuestions);
        
      } catch (error) {
        totalFailed += batch.length;
        
        if (error instanceof RateLimitError) {
          errors.push(`Rate limit exceeded for batch ${Math.floor(i / this.config.batchSize) + 1}`);
          // Wait longer before continuing
          await new Promise(resolve => setTimeout(resolve, this.config.delayBetweenBatches * 2));
        } else if (error instanceof HuggingFaceError) {
          errors.push(`API error for batch ${Math.floor(i / this.config.batchSize) + 1}: ${error.message}`);
        } else {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          errors.push(`Batch ${Math.floor(i / this.config.batchSize) + 1} failed: ${errorMessage}`);
        }
      }

      // Wait between batches (except for the last batch)
      if (i + this.config.batchSize < requests.length) {
        await new Promise(resolve => setTimeout(resolve, this.config.delayBetweenBatches));
      }
    }

    return { questions, errors, totalFailed };
  }

  /**
   * Validate and score a generated question
   */
  private async validateAndScoreQuestion(question: Question): Promise<ValidationResult> {
    if (!this.config.enableQualityValidation) {
      return {
        isValid: true,
        score: question.metadata.accuracyScore,
        issues: [],
        recommendations: [],
      };
    }

    // Validate question structure
    this.validateQuestionStructure(question);
    
    // Calculate quality score
    const qualityScore = this.calculateQuestionQuality(question);
    
    // Check if meets minimum quality threshold
    const isValid = qualityScore >= this.config.minQualityScore;
    
    return {
      isValid,
      score: qualityScore,
      issues: isValid ? [] : [{
        type: 'low_quality',
        severity: 'medium' as const,
        message: `Question quality score ${qualityScore.toFixed(2)} below threshold ${this.config.minQualityScore}`,
      }],
      recommendations: isValid ? [] : ['Review question content and improve clarity'],
    };
  }

  /**
   * Validate question content for quality issues
   */
  private validateQuestionContent(question: Question): ValidationResult {
    const issues: any[] = [];
    let score = 1.0;

    // Check question length
    if (question.question.length < 10 || question.question.length > 200) {
      issues.push({
        type: 'length_issue',
        severity: 'low',
        message: 'Question length is not optimal (should be 10-200 characters)',
      });
      score -= 0.1;
    }

    // Check for regulation citation in explanation
    if (!question.explanation.includes(question.regulation)) {
      issues.push({
        type: 'missing_citation',
        severity: 'medium',
        message: 'Explanation does not reference the regulation',
      });
      score -= 0.2;
    }

    // Check choice diversity
    const choiceLengths = question.choices.map(c => c.length);
    const avgLength = choiceLengths.reduce((a, b) => a + b, 0) / choiceLengths.length;
    const variance = choiceLengths.reduce((sum, len) => sum + Math.pow(len - avgLength, 2), 0) / choiceLengths.length;
    
    if (variance < 10) {
      issues.push({
        type: 'poor_choices',
        severity: 'low',
        message: 'Answer choices have very similar lengths',
      });
      score -= 0.1;
    }

    return {
      isValid: score >= 0.7,
      score: Math.max(0, score),
      issues,
      recommendations: issues.length > 0 ? ['Review and improve question quality'] : [],
    };
  }

  /**
   * Validate question structure
   */
  private validateQuestionStructure(question: Question): void {
    if (!question.id || typeof question.id !== 'string') {
      throw new Error('Question must have a valid ID');
    }
    
    if (!question.question || typeof question.question !== 'string') {
      throw new Error('Question must have valid question text');
    }
    
    if (!Array.isArray(question.choices) || question.choices.length !== 4) {
      throw new Error('Question must have exactly 4 choices');
    }
    
    if (typeof question.correct !== 'number' || question.correct < 0 || question.correct > 3) {
      throw new Error('Question must have a valid correct answer index (0-3)');
    }
    
    if (!question.explanation || typeof question.explanation !== 'string') {
      throw new Error('Question must have a valid explanation');
    }
    
    if (!question.regulation || typeof question.regulation !== 'string') {
      throw new Error('Question must have a valid regulation reference');
    }
  }

  /**
   * Calculate question quality score
   */
  private calculateQuestionQuality(question: Question): number {
    let score = 0.5; // Base score
    
    // Question length appropriateness
    const questionLength = question.question.length;
    if (questionLength >= 20 && questionLength <= 150) {
      score += 0.2;
    }
    
    // Choice diversity
    const choiceLengths = question.choices.map(c => c.length);
    const avgLength = choiceLengths.reduce((a, b) => a + b, 0) / choiceLengths.length;
    const variance = choiceLengths.reduce((sum, len) => sum + Math.pow(len - avgLength, 2), 0) / choiceLengths.length;
    
    if (variance >= 20) {
      score += 0.1;
    }
    
    // Explanation quality
    if (question.explanation.includes(question.regulation)) {
      score += 0.2;
    }
    
    // Avoid vague language
    const questionText = question.question.toLowerCase();
    const hasVagueWords = ['something', 'anything', 'maybe', 'probably'].some(word => 
      questionText.includes(word)
    );
    
    if (!hasVagueWords) {
      score += 0.1;
    }
    
    return Math.min(1.0, score);
  }

  /**
   * Update content chunk metadata after question generation
   */
  private async updateChunkMetadata(chunks: ContentChunk[], questions: Question[]): Promise<void> {
    try {
      const chunkQuestionCounts = new Map<string, number>();
      
      // Count questions per chunk
      questions.forEach(question => {
        const count = chunkQuestionCounts.get(question.sourceChunkId) || 0;
        chunkQuestionCounts.set(question.sourceChunkId, count + 1);
      });
      
      // Update chunk metadata
      const updatedChunks = chunks.map(chunk => {
        const questionCount = chunkQuestionCounts.get(chunk.id) || 0;
        return {
          ...chunk,
          metadata: {
            ...chunk.metadata,
            questionCount: chunk.metadata.questionCount + questionCount,
          },
        };
      });
      
      // Store updated chunks
      storage.storeContentChunks(updatedChunks);
      
    } catch (error) {
      console.error('Error updating chunk metadata:', error);
    }
  }
}

/**
 * Singleton instance for global access
 */
export const questionManager = new QuestionManager();