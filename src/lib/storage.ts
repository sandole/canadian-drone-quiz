import { Question, ContentChunk, QuizSession } from '@/types';

/**
 * Storage keys for different data types
 */
export const STORAGE_KEYS = {
  QUESTIONS: 'drone_quiz_questions',
  CONTENT_CHUNKS: 'drone_quiz_content_chunks',
  QUIZ_SESSIONS: 'drone_quiz_sessions',
  USER_PROGRESS: 'drone_quiz_user_progress',
  STORAGE_METADATA: 'drone_quiz_storage_metadata',
} as const;

/**
 * Storage metadata for tracking usage and cleanup
 */
interface StorageMetadata {
  lastCleanup: Date;
  totalSize: number;
  itemCounts: {
    questions: number;
    contentChunks: number;
    quizSessions: number;
  };
  version: string;
  schemaVersion: number;
  lastMigration?: Date;
}

/**
 * Migration function interface
 */
interface MigrationFunction {
  version: number;
  description: string;
  migrate: (data: any) => any;
}

/**
 * Schema migration result
 */
interface MigrationResult {
  success: boolean;
  fromVersion: number;
  toVersion: number;
  migratedItems: number;
  errors: string[];
}

/**
 * Storage quota information
 */
interface StorageQuota {
  used: number;
  available: number;
  percentage: number;
}

/**
 * Serialization utilities for complex objects
 */
class StorageSerializer {
  /**
   * Serialize data with Date object handling
   */
  static serialize<T>(data: T): string {
    return JSON.stringify(data, (key, value) => {
      if (value instanceof Date) {
        return { __type: 'Date', value: value.toISOString() };
      }
      // Handle ISO date strings that were already converted by Date.prototype.toJSON
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z$/.test(value)) {
        // Check if this is likely a date field based on the key name
        if (key && (key.includes('At') || key.includes('Time') || key.includes('Date'))) {
          return { __type: 'Date', value: value };
        }
      }
      return value;
    });
  }

  /**
   * Deserialize data with Date object restoration
   */
  static deserialize<T>(json: string): T {
    return JSON.parse(json, (key, value) => {
      if (value && typeof value === 'object' && value.__type === 'Date') {
        return new Date(value.value);
      }
      return value;
    });
  }
}

/**
 * localStorage-based storage system for the Canadian Drone Quiz App
 */
export class DroneQuizStorage {
  private static instance: DroneQuizStorage;
  private readonly maxStorageSize = 4.5 * 1024 * 1024; // 4.5MB (safe limit for 5MB localStorage)
  private readonly version = '1.0.0';
  private readonly currentSchemaVersion = 2;
  private readonly migrations: MigrationFunction[] = [
    {
      version: 1,
      description: 'Initial schema',
      migrate: (data: any) => data,
    },
    {
      version: 2,
      description: 'Add user progress tracking and enhanced metadata',
      migrate: (data: any) => {
        // Add missing metadata fields to questions
        if (data.questions) {
          data.questions = data.questions.map((question: any) => ({
            ...question,
            metadata: {
              ...question.metadata,
              usageCount: question.metadata?.usageCount || 0,
              userFeedback: question.metadata?.userFeedback || [],
            },
          }));
        }
        
        // Add progress tracking to quiz sessions
        if (data.quizSessions) {
          data.quizSessions = data.quizSessions.map((session: any) => ({
            ...session,
            progress: session.progress || {
              currentQuestionIndex: session.answers?.length || 0,
              totalQuestions: session.questions?.length || 0,
              correctAnswers: session.answers?.filter((a: any) => a.isCorrect).length || 0,
              incorrectAnswers: session.answers?.filter((a: any) => !a.isCorrect).length || 0,
              timeElapsed: 0,
              completionPercentage: session.endTime ? 100 : 0,
            },
          }));
        }
        
        return data;
      },
    },
  ];

  private constructor() {
    this.initializeStorage();
  }

  /**
   * Get singleton instance
   */
  static getInstance(): DroneQuizStorage {
    if (!DroneQuizStorage.instance) {
      DroneQuizStorage.instance = new DroneQuizStorage();
    }
    return DroneQuizStorage.instance;
  }

  /**
   * Initialize storage with metadata and run migrations if needed
   */
  private initializeStorage(): void {
    const existingMetadata = this.getStorageMetadata();
    
    if (!existingMetadata) {
      // First time initialization
      const metadata: StorageMetadata = {
        lastCleanup: new Date(),
        totalSize: 0,
        itemCounts: {
          questions: 0,
          contentChunks: 0,
          quizSessions: 0,
        },
        version: this.version,
        schemaVersion: this.currentSchemaVersion,
      };
      this.setItem(STORAGE_KEYS.STORAGE_METADATA, metadata);
    } else {
      // Check if migration is needed
      const currentSchemaVersion = existingMetadata.schemaVersion || 1;
      if (currentSchemaVersion < this.currentSchemaVersion) {
        this.runMigrations(currentSchemaVersion);
      }
    }
  }

  /**
   * Generic method to set item in localStorage with error handling
   */
  private setItem<T>(key: string, value: T): boolean {
    try {
      const serialized = StorageSerializer.serialize(value);
      localStorage.setItem(key, serialized);
      this.updateStorageMetadata();
      return true;
    } catch (error) {
      if (error instanceof Error && error.name === 'QuotaExceededError') {
        this.handleQuotaExceeded();
        // Try again after cleanup
        try {
          const serialized = StorageSerializer.serialize(value);
          localStorage.setItem(key, serialized);
          this.updateStorageMetadata();
          return true;
        } catch {
          console.error('Storage quota exceeded even after cleanup');
          return false;
        }
      }
      console.error('Error storing data:', error);
      return false;
    }
  }

  /**
   * Generic method to get item from localStorage with error handling
   */
  private getItem<T>(key: string): T | null {
    try {
      const item = localStorage.getItem(key);
      if (!item) return null;
      return StorageSerializer.deserialize<T>(item);
    } catch (error) {
      console.error('Error retrieving data:', error);
      return null;
    }
  }

  /**
   * Store questions in localStorage
   */
  storeQuestions(questions: Question[]): boolean {
    const existingQuestions = this.getQuestions();
    const questionMap = new Map(existingQuestions.map(q => [q.id, q]));
    
    // Merge new questions with existing ones
    questions.forEach(question => {
      questionMap.set(question.id, question);
    });

    const allQuestions = Array.from(questionMap.values());
    return this.setItem(STORAGE_KEYS.QUESTIONS, allQuestions);
  }

  /**
   * Retrieve questions from localStorage
   */
  getQuestions(): Question[] {
    return this.getItem<Question[]>(STORAGE_KEYS.QUESTIONS) || [];
  }

  /**
   * Get questions filtered by topic and/or difficulty
   */
  getQuestionsByFilter(topic?: string, difficulty?: string): Question[] {
    const questions = this.getQuestions();
    return questions.filter(question => {
      const topicMatch = !topic || question.topic === topic;
      const difficultyMatch = !difficulty || question.difficulty === difficulty;
      return topicMatch && difficultyMatch;
    });
  }

  /**
   * Store content chunks in localStorage
   */
  storeContentChunks(chunks: ContentChunk[]): boolean {
    const existingChunks = this.getContentChunks();
    const chunkMap = new Map(existingChunks.map(c => [c.id, c]));
    
    // Merge new chunks with existing ones
    chunks.forEach(chunk => {
      chunkMap.set(chunk.id, chunk);
    });

    const allChunks = Array.from(chunkMap.values());
    return this.setItem(STORAGE_KEYS.CONTENT_CHUNKS, allChunks);
  }

  /**
   * Retrieve content chunks from localStorage
   */
  getContentChunks(): ContentChunk[] {
    return this.getItem<ContentChunk[]>(STORAGE_KEYS.CONTENT_CHUNKS) || [];
  }

  /**
   * Get content chunk by ID
   */
  getContentChunkById(id: string): ContentChunk | null {
    const chunks = this.getContentChunks();
    return chunks.find(chunk => chunk.id === id) || null;
  }

  /**
   * Store quiz session
   */
  storeQuizSession(session: QuizSession): boolean {
    const sessions = this.getQuizSessions();
    const sessionIndex = sessions.findIndex(s => s.sessionId === session.sessionId);
    
    if (sessionIndex >= 0) {
      sessions[sessionIndex] = session;
    } else {
      sessions.push(session);
    }

    return this.setItem(STORAGE_KEYS.QUIZ_SESSIONS, sessions);
  }

  /**
   * Retrieve all quiz sessions
   */
  getQuizSessions(): QuizSession[] {
    return this.getItem<QuizSession[]>(STORAGE_KEYS.QUIZ_SESSIONS) || [];
  }

  /**
   * Get quiz session by ID
   */
  getQuizSessionById(sessionId: string): QuizSession | null {
    const sessions = this.getQuizSessions();
    return sessions.find(session => session.sessionId === sessionId) || null;
  }

  /**
   * Get recent quiz sessions (last 10)
   */
  getRecentQuizSessions(limit: number = 10): QuizSession[] {
    const sessions = this.getQuizSessions();
    return sessions
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())
      .slice(0, limit);
  }

  /**
   * Delete quiz session by ID
   */
  deleteQuizSession(sessionId: string): boolean {
    const sessions = this.getQuizSessions();
    const filteredSessions = sessions.filter(session => session.sessionId !== sessionId);
    return this.setItem(STORAGE_KEYS.QUIZ_SESSIONS, filteredSessions);
  }

  /**
   * Get storage quota information
   */
  getStorageQuota(): StorageQuota {
    let used = 0;
    
    // Calculate used storage
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith('drone_quiz_')) {
        const value = localStorage.getItem(key);
        if (value) {
          used += new Blob([value]).size;
        }
      }
    }

    const available = this.maxStorageSize - used;
    const percentage = (used / this.maxStorageSize) * 100;

    return {
      used,
      available,
      percentage,
    };
  }

  /**
   * Handle quota exceeded by cleaning up old data
   */
  private handleQuotaExceeded(): void {
    console.warn('Storage quota exceeded, performing cleanup...');
    
    // Remove old quiz sessions (keep only last 20)
    const sessions = this.getQuizSessions();
    if (sessions.length > 20) {
      const recentSessions = sessions
        .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())
        .slice(0, 20);
      this.setItem(STORAGE_KEYS.QUIZ_SESSIONS, recentSessions);
    }

    // Remove questions with low usage count and old creation date
    const questions = this.getQuestions();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 30); // 30 days ago
    
    const filteredQuestions = questions.filter(question => {
      const isRecent = new Date(question.metadata.createdAt) > cutoffDate;
      const isUsed = question.metadata.usageCount > 0;
      return isRecent || isUsed;
    });
    
    if (filteredQuestions.length < questions.length) {
      this.setItem(STORAGE_KEYS.QUESTIONS, filteredQuestions);
    }

    this.updateStorageMetadata();
  }

  /**
   * Manual cleanup of old data
   */
  cleanup(options: {
    removeOldSessions?: boolean;
    removeUnusedQuestions?: boolean;
    daysToKeep?: number;
  } = {}): void {
    const {
      removeOldSessions = true,
      removeUnusedQuestions = true,
      daysToKeep = 30,
    } = options;

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    if (removeOldSessions) {
      const sessions = this.getQuizSessions();
      const recentSessions = sessions.filter(
        session => new Date(session.startTime) > cutoffDate
      );
      this.setItem(STORAGE_KEYS.QUIZ_SESSIONS, recentSessions);
    }

    if (removeUnusedQuestions) {
      const questions = this.getQuestions();
      const activeQuestions = questions.filter(question => {
        const isRecent = new Date(question.metadata.createdAt) > cutoffDate;
        const isUsed = question.metadata.usageCount > 0;
        return isRecent || isUsed;
      });
      this.setItem(STORAGE_KEYS.QUESTIONS, activeQuestions);
    }

    this.updateStorageMetadata();
  }

  /**
   * Clear all stored data
   */
  clearAll(): void {
    Object.values(STORAGE_KEYS).forEach(key => {
      localStorage.removeItem(key);
    });
    this.initializeStorage();
  }

  /**
   * Update storage metadata
   */
  private updateStorageMetadata(): void {
    const questions = this.getQuestions();
    const chunks = this.getContentChunks();
    const sessions = this.getQuizSessions();
    const quota = this.getStorageQuota();
    const existingMetadata = this.getStorageMetadata();

    const metadata: StorageMetadata = {
      lastCleanup: new Date(),
      totalSize: quota.used,
      itemCounts: {
        questions: questions.length,
        contentChunks: chunks.length,
        quizSessions: sessions.length,
      },
      version: this.version,
      schemaVersion: existingMetadata?.schemaVersion || this.currentSchemaVersion,
      lastMigration: existingMetadata?.lastMigration,
    };

    try {
      localStorage.setItem(STORAGE_KEYS.STORAGE_METADATA, StorageSerializer.serialize(metadata));
    } catch (error) {
      console.error('Error updating storage metadata:', error);
    }
  }

  /**
   * Get storage metadata
   */
  getStorageMetadata(): StorageMetadata | null {
    return this.getItem<StorageMetadata>(STORAGE_KEYS.STORAGE_METADATA);
  }

  /**
   * Export all data for backup
   */
  exportData(): string {
    const data = {
      questions: this.getQuestions(),
      contentChunks: this.getContentChunks(),
      quizSessions: this.getQuizSessions(),
      metadata: this.getStorageMetadata(),
      exportDate: new Date(),
    };

    return StorageSerializer.serialize(data);
  }

  /**
   * Import data from backup
   */
  importData(jsonData: string): boolean {
    try {
      const data = StorageSerializer.deserialize<{
        questions: Question[];
        contentChunks: ContentChunk[];
        quizSessions: QuizSession[];
        metadata: StorageMetadata;
      }>(jsonData);

      // Import each data type
      this.setItem(STORAGE_KEYS.QUESTIONS, data.questions);
      this.setItem(STORAGE_KEYS.CONTENT_CHUNKS, data.contentChunks);
      this.setItem(STORAGE_KEYS.QUIZ_SESSIONS, data.quizSessions);
      
      this.updateStorageMetadata();
      return true;
    } catch (error) {
      console.error('Error importing data:', error);
      return false;
    }
  }

  /**
   * Run schema migrations from current version to latest
   */
  private runMigrations(fromVersion: number): MigrationResult {
    const result: MigrationResult = {
      success: true,
      fromVersion,
      toVersion: this.currentSchemaVersion,
      migratedItems: 0,
      errors: [],
    };

    try {
      console.log(`Running migrations from schema version ${fromVersion} to ${this.currentSchemaVersion}`);

      // Get all data that needs migration
      const questions = this.getQuestions();
      const contentChunks = this.getContentChunks();
      const quizSessions = this.getQuizSessions();

      let migratedData = {
        questions,
        contentChunks,
        quizSessions,
      };

      // Apply migrations in sequence
      for (let version = fromVersion + 1; version <= this.currentSchemaVersion; version++) {
        const migration = this.migrations.find(m => m.version === version);
        if (migration) {
          console.log(`Applying migration: ${migration.description}`);
          try {
            migratedData = migration.migrate(migratedData);
            result.migratedItems++;
          } catch (error) {
            const errorMsg = `Migration ${version} failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
            result.errors.push(errorMsg);
            console.error(errorMsg);
          }
        }
      }

      // Store migrated data
      if (result.errors.length === 0) {
        this.setItem(STORAGE_KEYS.QUESTIONS, migratedData.questions);
        this.setItem(STORAGE_KEYS.CONTENT_CHUNKS, migratedData.contentChunks);
        this.setItem(STORAGE_KEYS.QUIZ_SESSIONS, migratedData.quizSessions);

        // Update metadata with new schema version
        const metadata = this.getStorageMetadata();
        if (metadata) {
          metadata.schemaVersion = this.currentSchemaVersion;
          metadata.lastMigration = new Date();
          this.setItem(STORAGE_KEYS.STORAGE_METADATA, metadata);
        }

        console.log(`Migration completed successfully. Migrated ${result.migratedItems} schema versions.`);
      } else {
        result.success = false;
        console.error('Migration failed with errors:', result.errors);
      }
    } catch (error) {
      result.success = false;
      const errorMsg = `Migration process failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
      result.errors.push(errorMsg);
      console.error(errorMsg);
    }

    return result;
  }

  /**
   * Get migration status and information
   */
  getMigrationInfo(): {
    currentSchemaVersion: number;
    latestSchemaVersion: number;
    needsMigration: boolean;
    lastMigration?: Date;
    availableMigrations: Array<{ version: number; description: string }>;
  } {
    const metadata = this.getStorageMetadata();
    const currentSchemaVersion = metadata?.schemaVersion || 1;

    return {
      currentSchemaVersion,
      latestSchemaVersion: this.currentSchemaVersion,
      needsMigration: currentSchemaVersion < this.currentSchemaVersion,
      lastMigration: metadata?.lastMigration,
      availableMigrations: this.migrations.map(m => ({
        version: m.version,
        description: m.description,
      })),
    };
  }

  /**
   * Force run migrations (useful for testing or manual migration)
   */
  forceMigration(): MigrationResult {
    const metadata = this.getStorageMetadata();
    const currentVersion = metadata?.schemaVersion || 1;
    return this.runMigrations(currentVersion - 1); // Force re-run from previous version
  }

  /**
   * Store user progress data for persistent tracking
   */
  storeUserProgress(progress: {
    totalQuestionsAnswered: number;
    correctAnswers: number;
    topicProgress: Record<string, { answered: number; correct: number }>;
    streakData: { current: number; best: number; lastActivity: Date };
    achievements: string[];
  }): boolean {
    return this.setItem(STORAGE_KEYS.USER_PROGRESS, progress);
  }

  /**
   * Get user progress data
   */
  getUserProgress(): {
    totalQuestionsAnswered: number;
    correctAnswers: number;
    topicProgress: Record<string, { answered: number; correct: number }>;
    streakData: { current: number; best: number; lastActivity: Date };
    achievements: string[];
  } | null {
    return this.getItem(STORAGE_KEYS.USER_PROGRESS);
  }

  /**
   * Update user progress based on quiz session
   */
  updateUserProgressFromSession(session: QuizSession): boolean {
    try {
      const currentProgress = this.getUserProgress() || {
        totalQuestionsAnswered: 0,
        correctAnswers: 0,
        topicProgress: {},
        streakData: { current: 0, best: 0, lastActivity: new Date() },
        achievements: [],
      };

      // Update overall stats
      const sessionCorrectAnswers = session.answers.filter(a => a.isCorrect).length;
      currentProgress.totalQuestionsAnswered += session.answers.length;
      currentProgress.correctAnswers += sessionCorrectAnswers;

      // Update topic-specific progress
      const topicKey = session.topic;
      if (!currentProgress.topicProgress[topicKey]) {
        currentProgress.topicProgress[topicKey] = { answered: 0, correct: 0 };
      }
      currentProgress.topicProgress[topicKey].answered += session.answers.length;
      currentProgress.topicProgress[topicKey].correct += sessionCorrectAnswers;

      // Update streak data
      const today = new Date().toDateString();
      const lastActivity = new Date(currentProgress.streakData.lastActivity).toDateString();
      
      if (session.score >= 80) { // Consider 80%+ as maintaining streak
        if (today === lastActivity) {
          // Same day, don't change streak
        } else if (this.isConsecutiveDay(lastActivity, today)) {
          currentProgress.streakData.current += 1;
          currentProgress.streakData.best = Math.max(
            currentProgress.streakData.best,
            currentProgress.streakData.current
          );
        } else {
          currentProgress.streakData.current = 1; // Reset streak
        }
      } else {
        currentProgress.streakData.current = 0; // Break streak
      }
      
      currentProgress.streakData.lastActivity = new Date();

      // Check for achievements
      this.checkAndAddAchievements(currentProgress, session);

      return this.storeUserProgress(currentProgress);
    } catch (error) {
      console.error('Error updating user progress:', error);
      return false;
    }
  }

  /**
   * Check if two date strings represent consecutive days
   */
  private isConsecutiveDay(date1: string, date2: string): boolean {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    const diffTime = Math.abs(d2.getTime() - d1.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays === 1;
  }

  /**
   * Check and add achievements based on progress and session
   */
  private checkAndAddAchievements(
    progress: any,
    session: QuizSession
  ): void {
    const achievements = new Set(progress.achievements);

    // First quiz achievement
    if (progress.totalQuestionsAnswered >= 1 && !achievements.has('first_quiz')) {
      achievements.add('first_quiz');
    }

    // Perfect score achievement
    if (session.score === 100 && !achievements.has('perfect_score')) {
      achievements.add('perfect_score');
    }

    // Streak achievements
    if (progress.streakData.current >= 7 && !achievements.has('week_streak')) {
      achievements.add('week_streak');
    }
    if (progress.streakData.current >= 30 && !achievements.has('month_streak')) {
      achievements.add('month_streak');
    }

    // Question count achievements
    if (progress.totalQuestionsAnswered >= 100 && !achievements.has('century_club')) {
      achievements.add('century_club');
    }
    if (progress.totalQuestionsAnswered >= 500 && !achievements.has('quiz_master')) {
      achievements.add('quiz_master');
    }

    // Topic mastery achievements
    Object.entries(progress.topicProgress).forEach(([topic, stats]: [string, any]) => {
      const accuracy = stats.answered > 0 ? (stats.correct / stats.answered) * 100 : 0;
      if (stats.answered >= 20 && accuracy >= 90) {
        const achievementKey = `${topic}_master`;
        if (!achievements.has(achievementKey)) {
          achievements.add(achievementKey);
        }
      }
    });

    progress.achievements = Array.from(achievements);
  }

  /**
   * Get user statistics summary
   */
  getUserStatistics(): {
    overallAccuracy: number;
    totalSessions: number;
    averageScore: number;
    topicStats: Record<string, { accuracy: number; sessions: number }>;
    recentActivity: QuizSession[];
    currentStreak: number;
    bestStreak: number;
  } {
    const progress = this.getUserProgress();
    const sessions = this.getQuizSessions();
    const recentSessions = this.getRecentQuizSessions(10);

    const overallAccuracy = progress && progress.totalQuestionsAnswered > 0
      ? (progress.correctAnswers / progress.totalQuestionsAnswered) * 100
      : 0;

    const averageScore = sessions.length > 0
      ? sessions.reduce((sum, session) => sum + session.score, 0) / sessions.length
      : 0;

    // Calculate topic statistics
    const topicStats: Record<string, { accuracy: number; sessions: number }> = {};
    if (progress) {
      Object.entries(progress.topicProgress).forEach(([topic, stats]: [string, any]) => {
        const topicSessions = sessions.filter(s => s.topic === topic);
        topicStats[topic] = {
          accuracy: stats.answered > 0 ? (stats.correct / stats.answered) * 100 : 0,
          sessions: topicSessions.length,
        };
      });
    }

    return {
      overallAccuracy,
      totalSessions: sessions.length,
      averageScore,
      topicStats,
      recentActivity: recentSessions,
      currentStreak: progress?.streakData.current || 0,
      bestStreak: progress?.streakData.best || 0,
    };
  }
}

/**
 * Convenience function to get storage instance
 */
export const storage = DroneQuizStorage.getInstance();