import { useState, useCallback } from 'react';
import { QuizTopic, DifficultyLevel } from '@/types';
import { BatchGenerationResult, QuestionBankStats, GenerationWorkflowOptions } from '@/lib/question-manager';

/**
 * Hook state for question management operations
 */
interface QuestionManagerState {
  isGenerating: boolean;
  isLoading: boolean;
  stats: QuestionBankStats | null;
  lastGenerationResult: BatchGenerationResult | null;
  error: string | null;
}

/**
 * Options for question generation
 */
interface GenerationOptions {
  topics?: QuizTopic[];
  difficulties?: DifficultyLevel[];
  maxQuestions?: number;
  prioritizeTopics?: boolean;
  balanceDistribution?: boolean;
}

/**
 * Options for question bank cleanup
 */
interface CleanupOptions {
  minQualityScore?: number;
  minUsageCount?: number;
  maxAge?: number;
}

/**
 * React hook for managing question generation and question bank operations
 */
export function useQuestionManager() {
  const [state, setState] = useState<QuestionManagerState>({
    isGenerating: false,
    isLoading: false,
    stats: null,
    lastGenerationResult: null,
    error: null,
  });

  /**
   * Update state helper
   */
  const updateState = useCallback((updates: Partial<QuestionManagerState>) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  /**
   * Clear error state
   */
  const clearError = useCallback(() => {
    updateState({ error: null });
  }, [updateState]);

  /**
   * Load question bank statistics
   */
  const loadStats = useCallback(async () => {
    updateState({ isLoading: true, error: null });
    
    try {
      const response = await fetch('/api/question-manager', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to load statistics');
      }

      const data = await response.json();
      updateState({ 
        stats: data.stats,
        isLoading: false,
      });

      return data.stats;
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      updateState({ 
        error: `Failed to load statistics: ${errorMessage}`,
        isLoading: false,
      });
      throw error;
    }
  }, [updateState]);

  /**
   * Generate questions from content chunks
   */
  const generateQuestions = useCallback(async (options: GenerationOptions = {}) => {
    updateState({ isGenerating: true, error: null });
    
    try {
      const response = await fetch('/api/question-manager', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'generate',
          options,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Question generation failed');
      }

      updateState({ 
        lastGenerationResult: data.result,
        isGenerating: false,
      });

      // Reload stats after generation
      await loadStats();

      return data.result;
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      updateState({ 
        error: `Question generation failed: ${errorMessage}`,
        isGenerating: false,
      });
      throw error;
    }
  }, [updateState, loadStats]);

  /**
   * Generate questions for a specific topic
   */
  const generateQuestionsForTopic = useCallback(async (
    topic: QuizTopic, 
    difficulty?: DifficultyLevel,
    count: number = 5
  ) => {
    const options: GenerationOptions = {
      topics: [topic],
      maxQuestions: count,
    };

    if (difficulty) {
      options.difficulties = [difficulty];
    }

    return await generateQuestions(options);
  }, [generateQuestions]);

  /**
   * Generate a balanced set of questions across all topics
   */
  const generateBalancedQuestions = useCallback(async (
    totalQuestions: number = 20,
    difficulties?: DifficultyLevel[]
  ) => {
    const options: GenerationOptions = {
      maxQuestions: totalQuestions,
      balanceDistribution: true,
    };

    if (difficulties && difficulties.length > 0) {
      options.difficulties = difficulties;
    }

    return await generateQuestions(options);
  }, [generateQuestions]);

  /**
   * Clean up low-quality questions from the bank
   */
  const cleanupQuestionBank = useCallback(async (options: CleanupOptions = {}) => {
    updateState({ isLoading: true, error: null });
    
    try {
      const response = await fetch('/api/question-manager', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'cleanup',
          options,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Cleanup operation failed');
      }

      updateState({ isLoading: false });

      // Reload stats after cleanup
      await loadStats();

      return data.result;
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      updateState({ 
        error: `Cleanup failed: ${errorMessage}`,
        isLoading: false,
      });
      throw error;
    }
  }, [updateState, loadStats]);

  /**
   * Export question bank data
   */
  const exportQuestionBank = useCallback(async () => {
    updateState({ isLoading: true, error: null });
    
    try {
      const response = await fetch('/api/question-manager', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'export',
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Export operation failed');
      }

      updateState({ isLoading: false });

      // Create and trigger download
      const blob = new Blob([JSON.stringify(data.export, null, 2)], {
        type: 'application/json',
      });
      
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `question-bank-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      return data.export;
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      updateState({ 
        error: `Export failed: ${errorMessage}`,
        isLoading: false,
      });
      throw error;
    }
  }, [updateState]);

  /**
   * Get quality metrics for a specific question
   */
  const getQuestionQuality = useCallback(async (questionId: string) => {
    updateState({ isLoading: true, error: null });
    
    try {
      const response = await fetch('/api/question-manager', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'quality',
          options: { questionId },
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Quality analysis failed');
      }

      updateState({ isLoading: false });

      return data.qualityMetrics;
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      updateState({ 
        error: `Quality analysis failed: ${errorMessage}`,
        isLoading: false,
      });
      throw error;
    }
  }, [updateState]);

  /**
   * Check if question generation is possible (has content chunks)
   */
  const canGenerateQuestions = useCallback(() => {
    return state.stats ? state.stats.totalQuestions > 0 || 
      Object.values(state.stats.questionsByTopic).some(count => count > 0) : false;
  }, [state.stats]);

  /**
   * Get generation recommendations based on current stats
   */
  const getGenerationRecommendations = useCallback(() => {
    if (!state.stats) {
      return {
        canGenerate: false,
        recommendations: ['Load statistics first to get recommendations'],
      };
    }

    const recommendations: string[] = [];
    const { questionsByTopic, questionsByDifficulty, totalQuestions } = state.stats;

    // Check if we need more questions overall
    if (totalQuestions < 50) {
      recommendations.push(`Generate more questions (current: ${totalQuestions}, recommended: 50+)`);
    }

    // Check topic balance
    const topicCounts = Object.values(questionsByTopic);
    const minTopicCount = Math.min(...topicCounts);
    const maxTopicCount = Math.max(...topicCounts);
    
    if (maxTopicCount - minTopicCount > 10) {
      const lowTopics = Object.entries(questionsByTopic)
        .filter(([_, count]) => count === minTopicCount)
        .map(([topic, _]) => topic);
      
      recommendations.push(`Balance topics: ${lowTopics.join(', ')} need more questions`);
    }

    // Check difficulty balance
    const difficultyCounts = Object.values(questionsByDifficulty);
    const minDifficultyCount = Math.min(...difficultyCounts);
    const maxDifficultyCount = Math.max(...difficultyCounts);
    
    if (maxDifficultyCount - minDifficultyCount > 5) {
      const lowDifficulties = Object.entries(questionsByDifficulty)
        .filter(([_, count]) => count === minDifficultyCount)
        .map(([difficulty, _]) => difficulty);
      
      recommendations.push(`Balance difficulties: ${lowDifficulties.join(', ')} need more questions`);
    }

    // Check quality
    if (state.stats.averageQualityScore < 0.8) {
      recommendations.push('Consider cleaning up low-quality questions and generating new ones');
    }

    return {
      canGenerate: true,
      recommendations: recommendations.length > 0 ? recommendations : ['Question bank looks good!'],
    };
  }, [state.stats]);

  return {
    // State
    isGenerating: state.isGenerating,
    isLoading: state.isLoading,
    stats: state.stats,
    lastGenerationResult: state.lastGenerationResult,
    error: state.error,

    // Actions
    loadStats,
    generateQuestions,
    generateQuestionsForTopic,
    generateBalancedQuestions,
    cleanupQuestionBank,
    exportQuestionBank,
    getQuestionQuality,
    clearError,

    // Utilities
    canGenerateQuestions,
    getGenerationRecommendations,
  };
}