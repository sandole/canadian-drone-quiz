import { useState, useEffect, useCallback } from 'react';
import { storage } from '@/lib/storage';
import { Question, ContentChunk, QuizSession } from '@/types';

/**
 * Custom hook for managing localStorage operations with the DroneQuizStorage system
 */
export function useStorage() {
  const [storageQuota, setStorageQuota] = useState(storage.getStorageQuota());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Update storage quota information
  const updateQuota = useCallback(() => {
    setStorageQuota(storage.getStorageQuota());
  }, []);

  // Questions operations
  const storeQuestions = useCallback(async (questions: Question[]) => {
    setIsLoading(true);
    setError(null);
    try {
      const success = storage.storeQuestions(questions);
      if (!success) {
        throw new Error('Failed to store questions');
      }
      updateQuota();
      return success;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [updateQuota]);

  const getQuestions = useCallback(() => {
    try {
      return storage.getQuestions();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to retrieve questions';
      setError(errorMessage);
      return [];
    }
  }, []);

  const getQuestionsByFilter = useCallback((topic?: string, difficulty?: string) => {
    try {
      return storage.getQuestionsByFilter(topic, difficulty);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to filter questions';
      setError(errorMessage);
      return [];
    }
  }, []);

  // Content chunks operations
  const storeContentChunks = useCallback(async (chunks: ContentChunk[]) => {
    setIsLoading(true);
    setError(null);
    try {
      const success = storage.storeContentChunks(chunks);
      if (!success) {
        throw new Error('Failed to store content chunks');
      }
      updateQuota();
      return success;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [updateQuota]);

  const getContentChunks = useCallback(() => {
    try {
      return storage.getContentChunks();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to retrieve content chunks';
      setError(errorMessage);
      return [];
    }
  }, []);

  const getContentChunkById = useCallback((id: string) => {
    try {
      return storage.getContentChunkById(id);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to retrieve content chunk';
      setError(errorMessage);
      return null;
    }
  }, []);

  // Quiz session operations
  const storeQuizSession = useCallback(async (session: QuizSession) => {
    setIsLoading(true);
    setError(null);
    try {
      const success = storage.storeQuizSession(session);
      if (!success) {
        throw new Error('Failed to store quiz session');
      }
      updateQuota();
      return success;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [updateQuota]);

  const getQuizSessions = useCallback(() => {
    try {
      return storage.getQuizSessions();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to retrieve quiz sessions';
      setError(errorMessage);
      return [];
    }
  }, []);

  const getQuizSessionById = useCallback((sessionId: string) => {
    try {
      return storage.getQuizSessionById(sessionId);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to retrieve quiz session';
      setError(errorMessage);
      return null;
    }
  }, []);

  const getRecentQuizSessions = useCallback((limit: number = 10) => {
    try {
      return storage.getRecentQuizSessions(limit);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to retrieve recent sessions';
      setError(errorMessage);
      return [];
    }
  }, []);

  const deleteQuizSession = useCallback(async (sessionId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const success = storage.deleteQuizSession(sessionId);
      if (!success) {
        throw new Error('Failed to delete quiz session');
      }
      updateQuota();
      return success;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [updateQuota]);

  // Utility operations
  const cleanup = useCallback(async (options?: {
    removeOldSessions?: boolean;
    removeUnusedQuestions?: boolean;
    daysToKeep?: number;
  }) => {
    setIsLoading(true);
    setError(null);
    try {
      storage.cleanup(options);
      updateQuota();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Cleanup failed';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [updateQuota]);

  const clearAll = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      storage.clearAll();
      updateQuota();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to clear storage';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [updateQuota]);

  const exportData = useCallback(() => {
    try {
      return storage.exportData();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to export data';
      setError(errorMessage);
      return null;
    }
  }, []);

  const importData = useCallback(async (jsonData: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const success = storage.importData(jsonData);
      if (!success) {
        throw new Error('Failed to import data');
      }
      updateQuota();
      return success;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [updateQuota]);

  const getStorageMetadata = useCallback(() => {
    try {
      return storage.getStorageMetadata();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to get storage metadata';
      setError(errorMessage);
      return null;
    }
  }, []);

  // User progress operations
  const storeUserProgress = useCallback(async (progress: {
    totalQuestionsAnswered: number;
    correctAnswers: number;
    topicProgress: Record<string, { answered: number; correct: number }>;
    streakData: { current: number; best: number; lastActivity: Date };
    achievements: string[];
  }) => {
    setIsLoading(true);
    setError(null);
    try {
      const success = storage.storeUserProgress(progress);
      if (!success) {
        throw new Error('Failed to store user progress');
      }
      updateQuota();
      return success;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [updateQuota]);

  const getUserProgress = useCallback(() => {
    try {
      return storage.getUserProgress();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to get user progress';
      setError(errorMessage);
      return null;
    }
  }, []);

  const updateUserProgressFromSession = useCallback(async (session: QuizSession) => {
    setIsLoading(true);
    setError(null);
    try {
      const success = storage.updateUserProgressFromSession(session);
      if (!success) {
        throw new Error('Failed to update user progress');
      }
      updateQuota();
      return success;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [updateQuota]);

  const getUserStatistics = useCallback(() => {
    try {
      return storage.getUserStatistics();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to get user statistics';
      setError(errorMessage);
      return null;
    }
  }, []);

  // Migration operations
  const getMigrationInfo = useCallback(() => {
    try {
      return storage.getMigrationInfo();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to get migration info';
      setError(errorMessage);
      return null;
    }
  }, []);

  const forceMigration = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = storage.forceMigration();
      if (!result.success) {
        throw new Error(`Migration failed: ${result.errors.join(', ')}`);
      }
      updateQuota();
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Migration failed';
      setError(errorMessage);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [updateQuota]);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Update quota on mount
  useEffect(() => {
    updateQuota();
  }, [updateQuota]);

  return {
    // State
    storageQuota,
    isLoading,
    error,
    
    // Question operations
    storeQuestions,
    getQuestions,
    getQuestionsByFilter,
    
    // Content chunk operations
    storeContentChunks,
    getContentChunks,
    getContentChunkById,
    
    // Quiz session operations
    storeQuizSession,
    getQuizSessions,
    getQuizSessionById,
    getRecentQuizSessions,
    deleteQuizSession,
    
    // User progress operations
    storeUserProgress,
    getUserProgress,
    updateUserProgressFromSession,
    getUserStatistics,
    
    // Migration operations
    getMigrationInfo,
    forceMigration,
    
    // Utility operations
    cleanup,
    clearAll,
    exportData,
    importData,
    getStorageMetadata,
    updateQuota,
    clearError,
  };
}

/**
 * Hook specifically for question management
 */
export function useQuestions() {
  const {
    storeQuestions,
    getQuestions,
    getQuestionsByFilter,
    isLoading,
    error,
    clearError,
  } = useStorage();

  const [questions, setQuestions] = useState<Question[]>([]);

  // Load questions on mount
  useEffect(() => {
    const loadedQuestions = getQuestions();
    setQuestions(loadedQuestions);
  }, [getQuestions]);

  // Add new questions and update state
  const addQuestions = useCallback(async (newQuestions: Question[]) => {
    const success = await storeQuestions(newQuestions);
    if (success) {
      const updatedQuestions = getQuestions();
      setQuestions(updatedQuestions);
    }
    return success;
  }, [storeQuestions, getQuestions]);

  // Filter questions
  const filterQuestions = useCallback((topic?: string, difficulty?: string) => {
    return getQuestionsByFilter(topic, difficulty);
  }, [getQuestionsByFilter]);

  return {
    questions,
    addQuestions,
    filterQuestions,
    isLoading,
    error,
    clearError,
  };
}

/**
 * Hook specifically for quiz session management
 */
export function useQuizSessions() {
  const {
    storeQuizSession,
    getQuizSessions,
    getQuizSessionById,
    getRecentQuizSessions,
    deleteQuizSession,
    updateUserProgressFromSession,
    isLoading,
    error,
    clearError,
  } = useStorage();

  const [sessions, setSessions] = useState<QuizSession[]>([]);

  // Load sessions on mount
  useEffect(() => {
    const loadedSessions = getQuizSessions();
    setSessions(loadedSessions);
  }, [getQuizSessions]);

  // Save session and update state (also updates user progress)
  const saveSession = useCallback(async (session: QuizSession) => {
    const success = await storeQuizSession(session);
    if (success) {
      // Update user progress if session is completed
      if (session.endTime) {
        await updateUserProgressFromSession(session);
      }
      
      const updatedSessions = getQuizSessions();
      setSessions(updatedSessions);
    }
    return success;
  }, [storeQuizSession, getQuizSessions, updateUserProgressFromSession]);

  // Delete session and update state
  const removeSession = useCallback(async (sessionId: string) => {
    const success = await deleteQuizSession(sessionId);
    if (success) {
      const updatedSessions = getQuizSessions();
      setSessions(updatedSessions);
    }
    return success;
  }, [deleteQuizSession, getQuizSessions]);

  // Get session by ID
  const getSessionById = useCallback((sessionId: string) => {
    return getQuizSessionById(sessionId);
  }, [getQuizSessionById]);

  // Get recent sessions
  const getRecentSessions = useCallback((limit?: number) => {
    return getRecentQuizSessions(limit);
  }, [getRecentQuizSessions]);

  return {
    sessions,
    saveSession,
    removeSession,
    getSessionById,
    getRecentSessions,
    isLoading,
    error,
    clearError,
  };
}

/**
 * Hook specifically for user progress and statistics management
 */
export function useUserProgress() {
  const {
    getUserProgress,
    storeUserProgress,
    getUserStatistics,
    updateUserProgressFromSession,
    isLoading,
    error,
    clearError,
  } = useStorage();

  const [progress, setProgress] = useState<ReturnType<typeof getUserProgress>>(null);
  const [statistics, setStatistics] = useState<ReturnType<typeof getUserStatistics> | null>(null);

  // Load progress and statistics on mount
  useEffect(() => {
    const loadedProgress = getUserProgress();
    const loadedStatistics = getUserStatistics();
    setProgress(loadedProgress);
    setStatistics(loadedStatistics);
  }, [getUserProgress, getUserStatistics]);

  // Update progress from completed session
  const updateFromSession = useCallback(async (session: QuizSession) => {
    const success = await updateUserProgressFromSession(session);
    if (success) {
      // Refresh progress and statistics
      const updatedProgress = getUserProgress();
      const updatedStatistics = getUserStatistics();
      setProgress(updatedProgress);
      setStatistics(updatedStatistics);
    }
    return success;
  }, [updateUserProgressFromSession, getUserProgress, getUserStatistics]);

  // Save custom progress data
  const saveProgress = useCallback(async (progressData: Parameters<typeof storeUserProgress>[0]) => {
    const success = await storeUserProgress(progressData);
    if (success) {
      const updatedProgress = getUserProgress();
      const updatedStatistics = getUserStatistics();
      setProgress(updatedProgress);
      setStatistics(updatedStatistics);
    }
    return success;
  }, [storeUserProgress, getUserProgress, getUserStatistics]);

  // Refresh data
  const refresh = useCallback(() => {
    const updatedProgress = getUserProgress();
    const updatedStatistics = getUserStatistics();
    setProgress(updatedProgress);
    setStatistics(updatedStatistics);
  }, [getUserProgress, getUserStatistics]);

  return {
    progress,
    statistics,
    updateFromSession,
    saveProgress,
    refresh,
    isLoading,
    error,
    clearError,
  };
}