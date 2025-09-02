import { renderHook, act } from '@testing-library/react';
import React, { ReactNode } from 'react';
import { useStorage, useQuestions, useQuizSessions, useUserProgress } from '../useStorage';
import { storage } from '@/lib/storage';
import { Question, QuizSession } from '@/types';
import { QuizTopic, DifficultyLevel } from '@/types/enums';

// Create a wrapper component that provides necessary context
const TestWrapper = ({ children }: { children: ReactNode }) => {
  return React.createElement('div', {}, children);
};

// Mock the storage module
jest.mock('@/lib/storage', () => ({
  storage: {
    storeQuestions: jest.fn(),
    getQuestions: jest.fn(),
    getQuestionsByFilter: jest.fn(),
    storeContentChunks: jest.fn(),
    getContentChunks: jest.fn(),
    getContentChunkById: jest.fn(),
    storeQuizSession: jest.fn(),
    getQuizSessions: jest.fn(),
    getQuizSessionById: jest.fn(),
    getRecentQuizSessions: jest.fn(),
    deleteQuizSession: jest.fn(),
    cleanup: jest.fn(),
    clearAll: jest.fn(),
    exportData: jest.fn(),
    importData: jest.fn(),
    getStorageMetadata: jest.fn(),
    getStorageQuota: jest.fn(),
    storeUserProgress: jest.fn(),
    getUserProgress: jest.fn(),
    updateUserProgressFromSession: jest.fn(),
    getUserStatistics: jest.fn(),
    getMigrationInfo: jest.fn(),
    forceMigration: jest.fn(),
  },
}));

const mockStorage = storage as jest.Mocked<typeof storage>;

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

describe('useStorage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStorage.getStorageQuota.mockReturnValue({
      used: 1000,
      available: 4000000,
      percentage: 0.025,
    });
  });

  it('should initialize with storage quota', () => {
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    expect(result.current.storageQuota).toEqual({
      used: 1000,
      available: 4000000,
      percentage: 0.025,
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('should store questions successfully', async () => {
    mockStorage.storeQuestions.mockReturnValue(true);
    
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    await act(async () => {
      const success = await result.current.storeQuestions([mockQuestion]);
      expect(success).toBe(true);
    });
    
    expect(mockStorage.storeQuestions).toHaveBeenCalledWith([mockQuestion]);
    expect(result.current.error).toBeNull();
  });

  it('should handle storage errors', async () => {
    mockStorage.storeQuestions.mockReturnValue(false);
    
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    await act(async () => {
      const success = await result.current.storeQuestions([mockQuestion]);
      expect(success).toBe(false);
    });
    
    expect(result.current.error).toBe('Failed to store questions');
  });

  it('should get questions', () => {
    mockStorage.getQuestions.mockReturnValue([mockQuestion]);
    
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    const questions = result.current.getQuestions();
    expect(questions).toEqual([mockQuestion]);
    expect(mockStorage.getQuestions).toHaveBeenCalled();
  });

  it('should filter questions', () => {
    mockStorage.getQuestionsByFilter.mockReturnValue([mockQuestion]);
    
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    const filteredQuestions = result.current.getQuestionsByFilter(QuizTopic.AIRSPACE, DifficultyLevel.BASIC);
    expect(filteredQuestions).toEqual([mockQuestion]);
    expect(mockStorage.getQuestionsByFilter).toHaveBeenCalledWith(QuizTopic.AIRSPACE, DifficultyLevel.BASIC);
  });

  it('should store quiz session', async () => {
    mockStorage.storeQuizSession.mockReturnValue(true);
    
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    await act(async () => {
      const success = await result.current.storeQuizSession(mockQuizSession);
      expect(success).toBe(true);
    });
    
    expect(mockStorage.storeQuizSession).toHaveBeenCalledWith(mockQuizSession);
  });

  it('should delete quiz session', async () => {
    mockStorage.deleteQuizSession.mockReturnValue(true);
    
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    await act(async () => {
      const success = await result.current.deleteQuizSession('session_1');
      expect(success).toBe(true);
    });
    
    expect(mockStorage.deleteQuizSession).toHaveBeenCalledWith('session_1');
  });

  it('should perform cleanup', async () => {
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    await act(async () => {
      await result.current.cleanup({ daysToKeep: 30 });
    });
    
    expect(mockStorage.cleanup).toHaveBeenCalledWith({ daysToKeep: 30 });
  });

  it('should clear all data', async () => {
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    await act(async () => {
      await result.current.clearAll();
    });
    
    expect(mockStorage.clearAll).toHaveBeenCalled();
  });

  it('should export data', () => {
    const mockExportData = '{"questions":[],"sessions":[]}';
    mockStorage.exportData.mockReturnValue(mockExportData);
    
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    const exportedData = result.current.exportData();
    expect(exportedData).toBe(mockExportData);
    expect(mockStorage.exportData).toHaveBeenCalled();
  });

  it('should import data', async () => {
    mockStorage.importData.mockReturnValue(true);
    
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    await act(async () => {
      const success = await result.current.importData('{"questions":[]}');
      expect(success).toBe(true);
    });
    
    expect(mockStorage.importData).toHaveBeenCalledWith('{"questions":[]}');
  });

  it('should clear errors', async () => {
    mockStorage.storeQuestions.mockReturnValue(false);
    
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    await act(async () => {
      await result.current.storeQuestions([mockQuestion]);
    });
    
    expect(result.current.error).toBeTruthy();
    
    act(() => {
      result.current.clearError();
    });
    
    expect(result.current.error).toBeNull();
  });

  it('should handle user progress operations', async () => {
    const mockProgress = {
      totalQuestionsAnswered: 10,
      correctAnswers: 8,
      topicProgress: {},
      streakData: { current: 3, best: 5, lastActivity: new Date() },
      achievements: ['first_quiz'],
    };

    mockStorage.storeUserProgress.mockReturnValue(true);
    mockStorage.getUserProgress.mockReturnValue(mockProgress);
    
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    await act(async () => {
      const success = await result.current.storeUserProgress(mockProgress);
      expect(success).toBe(true);
    });
    
    const progress = result.current.getUserProgress();
    expect(progress).toEqual(mockProgress);
    expect(mockStorage.getUserProgress).toHaveBeenCalled();
  });

  it('should handle migration operations', async () => {
    const mockMigrationInfo = {
      currentSchemaVersion: 1,
      latestSchemaVersion: 2,
      needsMigration: true,
      availableMigrations: [{ version: 2, description: 'Test migration' }],
    };

    const mockMigrationResult = {
      success: true,
      fromVersion: 1,
      toVersion: 2,
      migratedItems: 1,
      errors: [],
    };

    mockStorage.getMigrationInfo.mockReturnValue(mockMigrationInfo);
    mockStorage.forceMigration.mockReturnValue(mockMigrationResult);
    
    const { result } = renderHook(() => useStorage(), {
      wrapper: TestWrapper,
    });
    
    const migrationInfo = result.current.getMigrationInfo();
    expect(migrationInfo).toEqual(mockMigrationInfo);
    
    await act(async () => {
      const migrationResult = await result.current.forceMigration();
      expect(migrationResult).toEqual(mockMigrationResult);
    });
  });
});

describe('useQuestions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStorage.getStorageQuota.mockReturnValue({
      used: 1000,
      available: 4000000,
      percentage: 0.025,
    });
    mockStorage.getQuestions.mockReturnValue([mockQuestion]);
  });

  it('should load questions on mount', async () => {
    const { result } = renderHook(() => useQuestions(), {
      wrapper: TestWrapper,
    });
    
    // Wait for useEffect to complete
    await act(async () => {
      // Give time for the useEffect to run
    });
    
    expect(result.current.questions).toEqual([mockQuestion]);
    expect(mockStorage.getQuestions).toHaveBeenCalled();
  });

  it('should add questions and update state', async () => {
    mockStorage.storeQuestions.mockReturnValue(true);
    const updatedQuestions = [mockQuestion, { ...mockQuestion, id: 'question_2' }];
    mockStorage.getQuestions.mockReturnValueOnce([mockQuestion]).mockReturnValueOnce(updatedQuestions);
    
    const { result } = renderHook(() => useQuestions(), {
      wrapper: TestWrapper,
    });
    
    // Wait for initial load
    await act(async () => {
      // Give time for the initial useEffect to run
    });
    
    await act(async () => {
      const success = await result.current.addQuestions([{ ...mockQuestion, id: 'question_2' }]);
      expect(success).toBe(true);
    });
    
    expect(result.current.questions).toEqual(updatedQuestions);
  });

  it('should filter questions', async () => {
    mockStorage.getQuestionsByFilter.mockReturnValue([mockQuestion]);
    
    const { result } = renderHook(() => useQuestions(), {
      wrapper: TestWrapper,
    });
    
    // Wait for initial load
    await act(async () => {
      // Give time for the initial useEffect to run
    });
    
    const filteredQuestions = result.current.filterQuestions(QuizTopic.AIRSPACE);
    expect(filteredQuestions).toEqual([mockQuestion]);
    expect(mockStorage.getQuestionsByFilter).toHaveBeenCalledWith(QuizTopic.AIRSPACE, undefined);
  });
});

describe('useQuizSessions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStorage.getStorageQuota.mockReturnValue({
      used: 1000,
      available: 4000000,
      percentage: 0.025,
    });
    mockStorage.getQuizSessions.mockReturnValue([mockQuizSession]);
    mockStorage.updateUserProgressFromSession.mockReturnValue(true);
  });

  it('should load sessions on mount', async () => {
    const { result } = renderHook(() => useQuizSessions(), {
      wrapper: TestWrapper,
    });
    
    // Wait for useEffect to complete
    await act(async () => {
      // Give time for the useEffect to run
    });
    
    expect(result.current.sessions).toEqual([mockQuizSession]);
    expect(mockStorage.getQuizSessions).toHaveBeenCalled();
  });

  it('should save session and update state', async () => {
    mockStorage.storeQuizSession.mockReturnValue(true);
    const completedSession = { ...mockQuizSession, sessionId: 'session_2', endTime: new Date() };
    const updatedSessions = [mockQuizSession, completedSession];
    mockStorage.getQuizSessions.mockReturnValueOnce([mockQuizSession]).mockReturnValueOnce(updatedSessions);
    
    const { result } = renderHook(() => useQuizSessions(), {
      wrapper: TestWrapper,
    });
    
    // Wait for initial load
    await act(async () => {
      // Give time for the initial useEffect to run
    });
    
    await act(async () => {
      const success = await result.current.saveSession(completedSession);
      expect(success).toBe(true);
    });
    
    expect(result.current.sessions).toEqual(updatedSessions);
    expect(mockStorage.updateUserProgressFromSession).toHaveBeenCalledWith(completedSession);
  });

  it('should remove session and update state', async () => {
    mockStorage.deleteQuizSession.mockReturnValue(true);
    mockStorage.getQuizSessions.mockReturnValueOnce([mockQuizSession]).mockReturnValueOnce([]);
    
    const { result } = renderHook(() => useQuizSessions(), {
      wrapper: TestWrapper,
    });
    
    // Wait for initial load
    await act(async () => {
      // Give time for the initial useEffect to run
    });
    
    await act(async () => {
      const success = await result.current.removeSession('session_1');
      expect(success).toBe(true);
    });
    
    expect(result.current.sessions).toEqual([]);
  });

  it('should get session by ID', async () => {
    mockStorage.getQuizSessionById.mockReturnValue(mockQuizSession);
    
    const { result } = renderHook(() => useQuizSessions(), {
      wrapper: TestWrapper,
    });
    
    // Wait for initial load
    await act(async () => {
      // Give time for the initial useEffect to run
    });
    
    const session = result.current.getSessionById('session_1');
    expect(session).toEqual(mockQuizSession);
    expect(mockStorage.getQuizSessionById).toHaveBeenCalledWith('session_1');
  });

  it('should get recent sessions', async () => {
    mockStorage.getRecentQuizSessions.mockReturnValue([mockQuizSession]);
    
    const { result } = renderHook(() => useQuizSessions(), {
      wrapper: TestWrapper,
    });
    
    // Wait for initial load
    await act(async () => {
      // Give time for the initial useEffect to run
    });
    
    const recentSessions = result.current.getRecentSessions(5);
    expect(recentSessions).toEqual([mockQuizSession]);
    expect(mockStorage.getRecentQuizSessions).toHaveBeenCalledWith(5);
  });
});

describe('useUserProgress', () => {
  const mockProgress = {
    totalQuestionsAnswered: 10,
    correctAnswers: 8,
    topicProgress: {
      [QuizTopic.AIRSPACE]: { answered: 5, correct: 4 },
    },
    streakData: { current: 3, best: 5, lastActivity: new Date() },
    achievements: ['first_quiz', 'perfect_score'],
  };

  const mockStatistics = {
    overallAccuracy: 80,
    totalSessions: 5,
    averageScore: 85,
    topicStats: {
      [QuizTopic.AIRSPACE]: { accuracy: 80, sessions: 3 },
    },
    recentActivity: [mockQuizSession],
    currentStreak: 3,
    bestStreak: 5,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockStorage.getStorageQuota.mockReturnValue({
      used: 1000,
      available: 4000000,
      percentage: 0.025,
    });
    mockStorage.getUserProgress.mockReturnValue(mockProgress);
    mockStorage.getUserStatistics.mockReturnValue(mockStatistics);
    mockStorage.updateUserProgressFromSession.mockReturnValue(true);
    mockStorage.storeUserProgress.mockReturnValue(true);
  });

  it('should load progress and statistics on mount', async () => {
    const { result } = renderHook(() => useUserProgress(), {
      wrapper: TestWrapper,
    });
    
    // Wait for useEffect to complete
    await act(async () => {
      // Give time for the useEffect to run
    });
    
    expect(result.current.progress).toEqual(mockProgress);
    expect(result.current.statistics).toEqual(mockStatistics);
    expect(mockStorage.getUserProgress).toHaveBeenCalled();
    expect(mockStorage.getUserStatistics).toHaveBeenCalled();
  });

  it('should update progress from session', async () => {
    const updatedProgress = { ...mockProgress, totalQuestionsAnswered: 11 };
    const updatedStatistics = { ...mockStatistics, totalSessions: 6 };
    
    mockStorage.getUserProgress
      .mockReturnValueOnce(mockProgress)
      .mockReturnValueOnce(updatedProgress);
    mockStorage.getUserStatistics
      .mockReturnValueOnce(mockStatistics)
      .mockReturnValueOnce(updatedStatistics);
    
    const { result } = renderHook(() => useUserProgress(), {
      wrapper: TestWrapper,
    });
    
    // Wait for initial load
    await act(async () => {
      // Give time for the initial useEffect to run
    });
    
    await act(async () => {
      const success = await result.current.updateFromSession(mockQuizSession);
      expect(success).toBe(true);
    });
    
    expect(mockStorage.updateUserProgressFromSession).toHaveBeenCalledWith(mockQuizSession);
    expect(result.current.progress).toEqual(updatedProgress);
    expect(result.current.statistics).toEqual(updatedStatistics);
  });

  it('should save custom progress data', async () => {
    const customProgress = { ...mockProgress, achievements: [...mockProgress.achievements, 'new_achievement'] };
    const updatedStatistics = { ...mockStatistics, totalSessions: 6 };
    
    mockStorage.getUserProgress
      .mockReturnValueOnce(mockProgress)
      .mockReturnValueOnce(customProgress);
    mockStorage.getUserStatistics
      .mockReturnValueOnce(mockStatistics)
      .mockReturnValueOnce(updatedStatistics);
    
    const { result } = renderHook(() => useUserProgress(), {
      wrapper: TestWrapper,
    });
    
    // Wait for initial load
    await act(async () => {
      // Give time for the initial useEffect to run
    });
    
    await act(async () => {
      const success = await result.current.saveProgress(customProgress);
      expect(success).toBe(true);
    });
    
    expect(mockStorage.storeUserProgress).toHaveBeenCalledWith(customProgress);
    expect(result.current.progress).toEqual(customProgress);
  });

  it('should refresh data', async () => {
    const refreshedProgress = { ...mockProgress, totalQuestionsAnswered: 15 };
    const refreshedStatistics = { ...mockStatistics, totalSessions: 8 };
    
    mockStorage.getUserProgress
      .mockReturnValueOnce(mockProgress)
      .mockReturnValueOnce(refreshedProgress);
    mockStorage.getUserStatistics
      .mockReturnValueOnce(mockStatistics)
      .mockReturnValueOnce(refreshedStatistics);
    
    const { result } = renderHook(() => useUserProgress(), {
      wrapper: TestWrapper,
    });
    
    // Wait for initial load
    await act(async () => {
      // Give time for the initial useEffect to run
    });
    
    act(() => {
      result.current.refresh();
    });
    
    expect(result.current.progress).toEqual(refreshedProgress);
    expect(result.current.statistics).toEqual(refreshedStatistics);
  });
});