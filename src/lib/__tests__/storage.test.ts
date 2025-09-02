import { DroneQuizStorage, STORAGE_KEYS } from '../storage';
import { Question, ContentChunk, QuizSession } from '@/types';
import { QuizTopic, DifficultyLevel } from '@/types/enums';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: jest.fn((key: string) => store[key] || null),
    setItem: jest.fn((key: string, value: string) => {
      // Simulate quota exceeded error for large data
      if (JSON.stringify(store).length + value.length > 100000) {
        const error = new Error('QuotaExceededError');
        error.name = 'QuotaExceededError';
        throw error;
      }
      store[key] = value;
    }),
    removeItem: jest.fn((key: string) => {
      delete store[key];
    }),
    clear: jest.fn(() => {
      store = {};
    }),
    get length() {
      return Object.keys(store).length;
    },
    key: jest.fn((index: number) => Object.keys(store)[index] || null),
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// Test data
const mockQuestion: Question = {
  id: 'test_question_1',
  topic: QuizTopic.AIRSPACE,
  difficulty: DifficultyLevel.BASIC,
  question: 'What is the maximum altitude for recreational drone flights?',
  choices: ['100 feet', '200 feet', '300 feet', '400 feet'],
  correct: 3,
  explanation: 'Recreational drones must not exceed 400 feet above ground level.',
  regulation: 'CAR 901.40',
  sourceChunkId: 'chunk_1',
  metadata: {
    createdAt: new Date('2024-01-01'),
    lastValidated: new Date('2024-01-01'),
    accuracyScore: 0.95,
    usageCount: 5,
    userFeedback: [4, 5, 4],
  },
};

const mockContentChunk: ContentChunk = {
  id: 'chunk_1',
  content: 'Recreational drone operations must not exceed 400 feet above ground level...',
  regulation: 'CAR 901.40',
  topic: QuizTopic.AIRSPACE,
  difficulty: DifficultyLevel.BASIC,
  keywords: ['altitude', 'recreational', 'drone'],
  sourcePage: 15,
  metadata: {
    processedAt: new Date('2024-01-01'),
    wordCount: 150,
    qualityScore: 0.9,
    questionCount: 3,
  },
};

const mockQuizSession: QuizSession = {
  sessionId: 'session_1',
  topic: QuizTopic.AIRSPACE,
  difficulty: DifficultyLevel.BASIC,
  questions: [mockQuestion],
  answers: [{
    questionId: 'test_question_1',
    selectedChoice: 3,
    isCorrect: true,
    timeSpent: 15000,
    timestamp: new Date('2024-01-01'),
  }],
  startTime: new Date('2024-01-01T10:00:00Z'),
  endTime: new Date('2024-01-01T10:05:00Z'),
  score: 100,
  progress: {
    currentQuestionIndex: 1,
    totalQuestions: 1,
    correctAnswers: 1,
    incorrectAnswers: 0,
    timeElapsed: 300000,
    completionPercentage: 100,
  },
};

describe('DroneQuizStorage', () => {
  let storage: DroneQuizStorage;

  beforeEach(() => {
    localStorageMock.clear();
    jest.clearAllMocks();
    storage = DroneQuizStorage.getInstance();
  });

  describe('Singleton Pattern', () => {
    it('should return the same instance', () => {
      const instance1 = DroneQuizStorage.getInstance();
      const instance2 = DroneQuizStorage.getInstance();
      expect(instance1).toBe(instance2);
    });
  });

  describe('Question Storage', () => {
    it('should store and retrieve questions', () => {
      const questions = [mockQuestion];
      const result = storage.storeQuestions(questions);
      
      expect(result).toBe(true);
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        STORAGE_KEYS.QUESTIONS,
        expect.any(String)
      );

      const retrievedQuestions = storage.getQuestions();
      expect(retrievedQuestions).toHaveLength(1);
      expect(retrievedQuestions[0].id).toBe(mockQuestion.id);
      expect(retrievedQuestions[0].metadata.createdAt).toEqual(mockQuestion.metadata.createdAt);
    });

    it('should merge new questions with existing ones', () => {
      const question1 = { ...mockQuestion, id: 'question_1' };
      const question2 = { ...mockQuestion, id: 'question_2' };
      
      storage.storeQuestions([question1]);
      storage.storeQuestions([question2]);
      
      const allQuestions = storage.getQuestions();
      expect(allQuestions).toHaveLength(2);
      expect(allQuestions.map(q => q.id)).toContain('question_1');
      expect(allQuestions.map(q => q.id)).toContain('question_2');
    });

    it('should filter questions by topic and difficulty', () => {
      const questions = [
        { ...mockQuestion, id: 'q1', topic: QuizTopic.AIRSPACE, difficulty: DifficultyLevel.BASIC },
        { ...mockQuestion, id: 'q2', topic: QuizTopic.ALTITUDE, difficulty: DifficultyLevel.BASIC },
        { ...mockQuestion, id: 'q3', topic: QuizTopic.AIRSPACE, difficulty: DifficultyLevel.INTERMEDIATE },
      ];
      
      storage.storeQuestions(questions);
      
      const airspaceQuestions = storage.getQuestionsByFilter(QuizTopic.AIRSPACE);
      expect(airspaceQuestions).toHaveLength(2);
      
      const basicQuestions = storage.getQuestionsByFilter(undefined, DifficultyLevel.BASIC);
      expect(basicQuestions).toHaveLength(2);
      
      const specificQuestions = storage.getQuestionsByFilter(QuizTopic.AIRSPACE, DifficultyLevel.BASIC);
      expect(specificQuestions).toHaveLength(1);
      expect(specificQuestions[0].id).toBe('q1');
    });
  });

  describe('Content Chunk Storage', () => {
    it('should store and retrieve content chunks', () => {
      const chunks = [mockContentChunk];
      const result = storage.storeContentChunks(chunks);
      
      expect(result).toBe(true);
      
      const retrievedChunks = storage.getContentChunks();
      expect(retrievedChunks).toHaveLength(1);
      expect(retrievedChunks[0].id).toBe(mockContentChunk.id);
      expect(retrievedChunks[0].metadata.processedAt).toEqual(mockContentChunk.metadata.processedAt);
    });

    it('should retrieve content chunk by ID', () => {
      storage.storeContentChunks([mockContentChunk]);
      
      const chunk = storage.getContentChunkById('chunk_1');
      expect(chunk).not.toBeNull();
      expect(chunk?.id).toBe('chunk_1');
      
      const nonExistentChunk = storage.getContentChunkById('nonexistent');
      expect(nonExistentChunk).toBeNull();
    });
  });

  describe('Quiz Session Storage', () => {
    it('should store and retrieve quiz sessions', () => {
      const result = storage.storeQuizSession(mockQuizSession);
      
      expect(result).toBe(true);
      
      const sessions = storage.getQuizSessions();
      expect(sessions).toHaveLength(1);
      expect(sessions[0].sessionId).toBe(mockQuizSession.sessionId);
      expect(sessions[0].startTime).toEqual(mockQuizSession.startTime);
    });

    it('should update existing session', () => {
      storage.storeQuizSession(mockQuizSession);
      
      const updatedSession = {
        ...mockQuizSession,
        score: 80,
        endTime: new Date('2024-01-01T10:10:00Z'),
      };
      
      storage.storeQuizSession(updatedSession);
      
      const sessions = storage.getQuizSessions();
      expect(sessions).toHaveLength(1);
      expect(sessions[0].score).toBe(80);
    });

    it('should retrieve session by ID', () => {
      storage.storeQuizSession(mockQuizSession);
      
      const session = storage.getQuizSessionById('session_1');
      expect(session).not.toBeNull();
      expect(session?.sessionId).toBe('session_1');
      
      const nonExistentSession = storage.getQuizSessionById('nonexistent');
      expect(nonExistentSession).toBeNull();
    });

    it('should get recent sessions in correct order', () => {
      const session1 = { ...mockQuizSession, sessionId: 'session_1', startTime: new Date('2024-01-01') };
      const session2 = { ...mockQuizSession, sessionId: 'session_2', startTime: new Date('2024-01-02') };
      const session3 = { ...mockQuizSession, sessionId: 'session_3', startTime: new Date('2024-01-03') };
      
      storage.storeQuizSession(session1);
      storage.storeQuizSession(session2);
      storage.storeQuizSession(session3);
      
      const recentSessions = storage.getRecentQuizSessions(2);
      expect(recentSessions).toHaveLength(2);
      expect(recentSessions[0].sessionId).toBe('session_3');
      expect(recentSessions[1].sessionId).toBe('session_2');
    });

    it('should delete session by ID', () => {
      storage.storeQuizSession(mockQuizSession);
      expect(storage.getQuizSessions()).toHaveLength(1);
      
      const result = storage.deleteQuizSession('session_1');
      expect(result).toBe(true);
      expect(storage.getQuizSessions()).toHaveLength(0);
    });
  });

  describe('Storage Quota Management', () => {
    it('should calculate storage quota correctly', () => {
      storage.storeQuestions([mockQuestion]);
      
      const quota = storage.getStorageQuota();
      expect(quota.used).toBeGreaterThan(0);
      expect(quota.available).toBeGreaterThan(0);
      expect(quota.percentage).toBeGreaterThan(0);
      expect(quota.percentage).toBeLessThan(100);
    });

    it('should handle quota exceeded error', () => {
      // Create a large amount of data to trigger quota exceeded
      const largeQuestions = Array.from({ length: 1000 }, (_, i) => ({
        ...mockQuestion,
        id: `question_${i}`,
        question: `This is a very long question text that will consume a lot of storage space when serialized to JSON. Question number ${i}`.repeat(10),
      }));

      // This should trigger quota exceeded and cleanup
      const result = storage.storeQuestions(largeQuestions);
      
      // The storage should handle the error gracefully
      expect(typeof result).toBe('boolean');
    });
  });

  describe('Data Serialization', () => {
    it('should properly serialize and deserialize Date objects', () => {
      const testDate = new Date('2024-01-01T12:00:00Z');
      const questionWithDate = {
        ...mockQuestion,
        metadata: {
          ...mockQuestion.metadata,
          createdAt: testDate,
        },
      };

      storage.storeQuestions([questionWithDate]);
      const retrieved = storage.getQuestions()[0];
      
      expect(retrieved.metadata.createdAt).toBeInstanceOf(Date);
      expect(retrieved.metadata.createdAt.getTime()).toBe(testDate.getTime());
    });
  });

  describe('Cleanup Operations', () => {
    it('should perform manual cleanup', () => {
      // Create old sessions and questions
      const oldSession = {
        ...mockQuizSession,
        sessionId: 'old_session',
        startTime: new Date('2023-01-01'),
      };
      
      const oldQuestion = {
        ...mockQuestion,
        id: 'old_question',
        metadata: {
          ...mockQuestion.metadata,
          createdAt: new Date('2023-01-01'),
          usageCount: 0,
        },
      };

      storage.storeQuizSession(oldSession);
      storage.storeQuestions([oldQuestion]);
      
      storage.cleanup({
        removeOldSessions: true,
        removeUnusedQuestions: true,
        daysToKeep: 30,
      });
      
      const sessions = storage.getQuizSessions();
      const questions = storage.getQuestions();
      
      expect(sessions.find(s => s.sessionId === 'old_session')).toBeUndefined();
      expect(questions.find(q => q.id === 'old_question')).toBeUndefined();
    });

    it('should clear all data', () => {
      storage.storeQuestions([mockQuestion]);
      storage.storeContentChunks([mockContentChunk]);
      storage.storeQuizSession(mockQuizSession);
      
      storage.clearAll();
      
      expect(storage.getQuestions()).toHaveLength(0);
      expect(storage.getContentChunks()).toHaveLength(0);
      expect(storage.getQuizSessions()).toHaveLength(0);
    });
  });

  describe('Data Import/Export', () => {
    it('should export and import data correctly', () => {
      storage.storeQuestions([mockQuestion]);
      storage.storeContentChunks([mockContentChunk]);
      storage.storeQuizSession(mockQuizSession);
      
      const exportedData = storage.exportData();
      expect(typeof exportedData).toBe('string');
      
      storage.clearAll();
      expect(storage.getQuestions()).toHaveLength(0);
      
      const importResult = storage.importData(exportedData);
      expect(importResult).toBe(true);
      
      expect(storage.getQuestions()).toHaveLength(1);
      expect(storage.getContentChunks()).toHaveLength(1);
      expect(storage.getQuizSessions()).toHaveLength(1);
    });

    it('should handle invalid import data', () => {
      const result = storage.importData('invalid json');
      expect(result).toBe(false);
    });
  });

  describe('Storage Metadata', () => {
    it('should track storage metadata', () => {
      storage.storeQuestions([mockQuestion]);
      storage.storeContentChunks([mockContentChunk]);
      
      const metadata = storage.getStorageMetadata();
      expect(metadata).not.toBeNull();
      expect(metadata?.itemCounts.questions).toBe(1);
      expect(metadata?.itemCounts.contentChunks).toBe(1);
      expect(metadata?.version).toBe('1.0.0');
      expect(metadata?.schemaVersion).toBe(2);
    });
  });

  describe('Schema Migrations', () => {
    it('should provide migration information', () => {
      // Force initialization to ensure metadata exists
      storage.storeQuestions([]);
      
      const migrationInfo = storage.getMigrationInfo();
      
      expect(migrationInfo.currentSchemaVersion).toBe(2);
      expect(migrationInfo.latestSchemaVersion).toBe(2);
      expect(migrationInfo.needsMigration).toBe(false);
      expect(migrationInfo.availableMigrations).toHaveLength(2);
      expect(migrationInfo.availableMigrations[0].version).toBe(1);
      expect(migrationInfo.availableMigrations[1].version).toBe(2);
    });

    it('should handle force migration', () => {
      storage.storeQuestions([mockQuestion]);
      
      const result = storage.forceMigration();
      expect(result.success).toBe(true);
      expect(result.fromVersion).toBe(1);
      expect(result.toVersion).toBe(2);
    });
  });

  describe('User Progress Management', () => {
    const mockProgress = {
      totalQuestionsAnswered: 10,
      correctAnswers: 8,
      topicProgress: {
        [QuizTopic.AIRSPACE]: { answered: 5, correct: 4 },
        [QuizTopic.ALTITUDE]: { answered: 5, correct: 4 },
      },
      streakData: { current: 3, best: 5, lastActivity: new Date() },
      achievements: ['first_quiz', 'perfect_score'],
    };

    it('should store and retrieve user progress', () => {
      const result = storage.storeUserProgress(mockProgress);
      expect(result).toBe(true);
      
      const retrievedProgress = storage.getUserProgress();
      expect(retrievedProgress).not.toBeNull();
      expect(retrievedProgress?.totalQuestionsAnswered).toBe(10);
      expect(retrievedProgress?.correctAnswers).toBe(8);
      expect(retrievedProgress?.achievements).toContain('first_quiz');
    });

    it('should update user progress from quiz session', () => {
      // Clear any existing progress
      storage.storeUserProgress({
        totalQuestionsAnswered: 0,
        correctAnswers: 0,
        topicProgress: {},
        streakData: { current: 0, best: 0, lastActivity: new Date() },
        achievements: [],
      });

      const result = storage.updateUserProgressFromSession(mockQuizSession);
      expect(result).toBe(true);
      
      const progress = storage.getUserProgress();
      expect(progress?.totalQuestionsAnswered).toBe(1);
      expect(progress?.correctAnswers).toBe(1);
      expect(progress?.topicProgress[QuizTopic.AIRSPACE]).toEqual({
        answered: 1,
        correct: 1,
      });
      expect(progress?.achievements).toContain('first_quiz');
      expect(progress?.achievements).toContain('perfect_score');
    });

    it('should calculate user statistics correctly', () => {
      // Set up some test data
      storage.storeUserProgress(mockProgress);
      storage.storeQuizSession(mockQuizSession);
      
      const stats = storage.getUserStatistics();
      expect(stats.overallAccuracy).toBe(80); // 8/10 * 100
      expect(stats.totalSessions).toBe(1);
      expect(stats.averageScore).toBe(100);
      expect(stats.topicStats[QuizTopic.AIRSPACE]).toBeDefined();
      expect(stats.currentStreak).toBe(3);
      expect(stats.bestStreak).toBe(5);
    });

    it('should handle streak calculations', () => {
      // Initialize with a clean progress state with yesterday's date
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      
      storage.storeUserProgress({
        totalQuestionsAnswered: 0,
        correctAnswers: 0,
        topicProgress: {},
        streakData: { current: 0, best: 0, lastActivity: yesterday },
        achievements: [],
      });

      // Test streak start with high score (should increment from 0 to 1)
      const highScoreSession = {
        ...mockQuizSession,
        sessionId: 'high_score_session',
        score: 90,
      };
      
      storage.updateUserProgressFromSession(highScoreSession);
      const progress = storage.getUserProgress();
      expect(progress?.streakData.current).toBe(1); // Should increment to 1
      
      // Test streak breaking
      const lowScoreSession = {
        ...mockQuizSession,
        sessionId: 'low_score_session',
        score: 50,
      };
      
      storage.updateUserProgressFromSession(lowScoreSession);
      const updatedProgress = storage.getUserProgress();
      expect(updatedProgress?.streakData.current).toBe(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle localStorage errors gracefully', () => {
      // Mock localStorage to throw an error
      localStorageMock.setItem.mockImplementationOnce(() => {
        throw new Error('Storage error');
      });

      const result = storage.storeQuestions([mockQuestion]);
      expect(result).toBe(false);
    });

    it('should handle retrieval errors gracefully', () => {
      // Mock localStorage to return invalid JSON
      localStorageMock.getItem.mockReturnValueOnce('invalid json');

      const questions = storage.getQuestions();
      expect(questions).toEqual([]);
    });
  });
});