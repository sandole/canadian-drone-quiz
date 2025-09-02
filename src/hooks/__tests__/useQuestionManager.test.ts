import { renderHook, act } from '@testing-library/react';
import React, { ReactNode } from 'react';
import { useQuestionManager } from '../useQuestionManager';
import { QuizTopic, DifficultyLevel } from '@/types';

// Create a wrapper component that provides necessary context
const TestWrapper = ({ children }: { children: ReactNode }) => {
  return React.createElement('div', {}, children);
};

// Mock fetch
global.fetch = jest.fn();
const mockFetch = fetch as jest.MockedFunction<typeof fetch>;

// Mock URL and Blob for export functionality
global.URL.createObjectURL = jest.fn(() => 'mock-url');
global.URL.revokeObjectURL = jest.fn();
global.Blob = jest.fn().mockImplementation((content, options) => ({
  size: content[0].length,
  type: options?.type || 'application/json',
})) as any;


describe('useQuestionManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetch.mockClear();
  });

  describe('loadStats', () => {
    it('should load question bank statistics successfully', async () => {
      const mockStats = {
        totalQuestions: 50,
        questionsByTopic: {
          [QuizTopic.ALTITUDE_LIMITS]: 10,
          [QuizTopic.AIRSPACE]: 15,
          [QuizTopic.WEATHER]: 12,
          [QuizTopic.SAFETY]: 13,
          [QuizTopic.OPERATIONS]: 0,
          [QuizTopic.EQUIPMENT]: 0,
          [QuizTopic.REGISTRATION]: 0,
          [QuizTopic.PILOT_CERTIFICATION]: 0,
        },
        questionsByDifficulty: {
          [DifficultyLevel.BASIC]: 20,
          [DifficultyLevel.INTERMEDIATE]: 20,
          [DifficultyLevel.ADVANCED]: 10,
        },
        averageQualityScore: 0.82,
        lastGenerated: new Date('2024-01-15'),
        storageUsage: {
          used: 2000,
          available: 3000,
          percentage: 40,
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          stats: mockStats,
          apiUsage: {
            remainingQuota: 25000,
            monthlyLimit: 30000,
            usagePercentage: 17,
          },
        }),
      } as Response);

      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      await act(async () => {
        const stats = await result.current.loadStats();
        expect(stats).toEqual(mockStats);
      });

      expect(result.current.stats).toEqual(mockStats);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(mockFetch).toHaveBeenCalledWith('/api/question-manager', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });
    });

    it('should handle API errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          error: 'Database connection failed',
        }),
      } as Response);

      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      await act(async () => {
        try {
          await result.current.loadStats();
        } catch (error) {
          // Expected to throw
        }
      });

      expect(result.current.error).toContain('Failed to load statistics');
      expect(result.current.isLoading).toBe(false);
    });
  });

  describe('generateQuestions', () => {
    it('should generate questions with options', async () => {
      const mockResult = {
        success: true,
        totalRequested: 5,
        totalGenerated: 4,
        totalFailed: 1,
        questions: [],
        errors: [],
        processingTime: 15000,
        apiUsage: {
          remainingQuota: 24000,
          monthlyLimit: 30000,
          usagePercentage: 20,
        },
        qualityStats: {
          averageScore: 0.85,
          passedValidation: 4,
          failedValidation: 1,
        },
      };

      // Mock the generation call
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          result: mockResult,
        }),
      } as Response);

      // Mock the stats reload call
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          stats: {
            totalQuestions: 54, // Updated after generation
            questionsByTopic: {},
            questionsByDifficulty: {},
            averageQualityScore: 0.83,
            lastGenerated: new Date(),
            storageUsage: { used: 2100, available: 2900, percentage: 42 },
          },
        }),
      } as Response);

      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      await act(async () => {
        const generationResult = await result.current.generateQuestions({
          topics: [QuizTopic.ALTITUDE_LIMITS],
          maxQuestions: 5,
        });
        expect(generationResult).toEqual(mockResult);
      });

      expect(result.current.lastGenerationResult).toEqual(mockResult);
      expect(result.current.isGenerating).toBe(false);
      expect(mockFetch).toHaveBeenCalledWith('/api/question-manager', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'generate',
          options: {
            topics: [QuizTopic.ALTITUDE_LIMITS],
            maxQuestions: 5,
          },
        }),
      });
    });

    it('should handle generation failures', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          error: 'Rate limit exceeded',
        }),
      } as Response);

      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      await act(async () => {
        try {
          await result.current.generateQuestions();
        } catch (error) {
          // Expected to throw
        }
      });

      expect(result.current.error).toContain('Question generation failed');
      expect(result.current.isGenerating).toBe(false);
    });
  });

  describe('generateQuestionsForTopic', () => {
    it('should generate questions for specific topic and difficulty', async () => {
      const mockResult = {
        success: true,
        totalRequested: 3,
        totalGenerated: 3,
        totalFailed: 0,
        questions: [],
        errors: [],
        processingTime: 8000,
        apiUsage: {
          remainingQuota: 23000,
          monthlyLimit: 30000,
          usagePercentage: 23,
        },
        qualityStats: {
          averageScore: 0.88,
          passedValidation: 3,
          failedValidation: 0,
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          result: mockResult,
        }),
      } as Response);

      // Mock stats reload
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, stats: {} }),
      } as Response);

      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      await act(async () => {
        const generationResult = await result.current.generateQuestionsForTopic(
          QuizTopic.SAFETY,
          DifficultyLevel.INTERMEDIATE,
          3
        );
        expect(generationResult).toEqual(mockResult);
      });

      expect(mockFetch).toHaveBeenCalledWith('/api/question-manager', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'generate',
          options: {
            topics: [QuizTopic.SAFETY],
            difficulties: [DifficultyLevel.INTERMEDIATE],
            maxQuestions: 3,
          },
        }),
      });
    });
  });

  describe('generateBalancedQuestions', () => {
    it('should generate balanced questions across topics', async () => {
      const mockResult = {
        success: true,
        totalRequested: 20,
        totalGenerated: 18,
        totalFailed: 2,
        questions: [],
        errors: [],
        processingTime: 45000,
        apiUsage: {
          remainingQuota: 20000,
          monthlyLimit: 30000,
          usagePercentage: 33,
        },
        qualityStats: {
          averageScore: 0.81,
          passedValidation: 18,
          failedValidation: 2,
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          result: mockResult,
        }),
      } as Response);

      // Mock stats reload
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, stats: {} }),
      } as Response);

      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      await act(async () => {
        const generationResult = await result.current.generateBalancedQuestions(
          20,
          [DifficultyLevel.BASIC, DifficultyLevel.INTERMEDIATE]
        );
        expect(generationResult).toEqual(mockResult);
      });

      expect(mockFetch).toHaveBeenCalledWith('/api/question-manager', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'generate',
          options: {
            maxQuestions: 20,
            balanceDistribution: true,
            difficulties: [DifficultyLevel.BASIC, DifficultyLevel.INTERMEDIATE],
          },
        }),
      });
    });
  });

  describe('cleanupQuestionBank', () => {
    it('should cleanup low-quality questions', async () => {
      const mockResult = {
        removed: 8,
        remaining: 42,
        errors: [],
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          result: mockResult,
        }),
      } as Response);

      // Mock stats reload
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, stats: {} }),
      } as Response);

      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      await act(async () => {
        const cleanupResult = await result.current.cleanupQuestionBank({
          minQualityScore: 0.7,
          maxAge: 60,
        });
        expect(cleanupResult).toEqual(mockResult);
      });

      expect(mockFetch).toHaveBeenCalledWith('/api/question-manager', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'cleanup',
          options: {
            minQualityScore: 0.7,
            maxAge: 60,
          },
        }),
      });
    });
  });

  describe('exportQuestionBank', () => {
    it('should export question bank and trigger download', async () => {
      const mockExportData = {
        questions: [],
        stats: {},
        exportDate: new Date(),
        metadata: {
          totalSize: 5000,
          version: '1.0.0',
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          export: mockExportData,
        }),
      } as Response);

      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      await act(async () => {
        const exportResult = await result.current.exportQuestionBank();
        expect(exportResult).toEqual(mockExportData);
      });

      expect(mockFetch).toHaveBeenCalledWith('/api/question-manager', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'export',
        }),
      });

      // Verify download was triggered
      expect(global.URL.createObjectURL).toHaveBeenCalled();
      expect(document.createElement).toHaveBeenCalledWith('a');
      expect(mockLink.click).toHaveBeenCalled();
      expect(global.URL.revokeObjectURL).toHaveBeenCalled();
    });
  });

  describe('getQuestionQuality', () => {
    it('should get quality metrics for a question', async () => {
      const mockQualityMetrics = {
        questionId: 'q1',
        qualityScore: 0.85,
        validationResult: {
          isValid: true,
          score: 0.85,
          issues: [],
          recommendations: [],
        },
        usageStats: {
          timesAnswered: 15,
          correctRate: 87,
          averageResponseTime: 12000,
        },
        feedback: {
          averageRating: 4.3,
          totalRatings: 8,
          reportedIssues: [],
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          qualityMetrics: mockQualityMetrics,
        }),
      } as Response);

      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      await act(async () => {
        const qualityResult = await result.current.getQuestionQuality('q1');
        expect(qualityResult).toEqual(mockQualityMetrics);
      });

      expect(mockFetch).toHaveBeenCalledWith('/api/question-manager', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'quality',
          options: { questionId: 'q1' },
        }),
      });
    });
  });

  describe('utility functions', () => {
    it('should check if questions can be generated', () => {
      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      // Initially false (no stats loaded)
      expect(result.current.canGenerateQuestions()).toBe(false);

      act(() => {
        // Simulate loading stats with questions
        result.current.loadStats();
      });

      // Mock stats with questions
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          stats: {
            totalQuestions: 10,
            questionsByTopic: {
              [QuizTopic.ALTITUDE_LIMITS]: 5,
              [QuizTopic.AIRSPACE]: 5,
            },
          },
        }),
      } as Response);
    });

    it('should provide generation recommendations', async () => {
      const mockStats = {
        totalQuestions: 25, // Below recommended 50
        questionsByTopic: {
          [QuizTopic.ALTITUDE_LIMITS]: 15, // High
          [QuizTopic.AIRSPACE]: 5, // Low
          [QuizTopic.WEATHER]: 5, // Low
          [QuizTopic.SAFETY]: 0, // Very low
          [QuizTopic.OPERATIONS]: 0,
          [QuizTopic.EQUIPMENT]: 0,
          [QuizTopic.REGISTRATION]: 0,
          [QuizTopic.PILOT_CERTIFICATION]: 0,
        },
        questionsByDifficulty: {
          [DifficultyLevel.BASIC]: 20, // High
          [DifficultyLevel.INTERMEDIATE]: 5, // Low
          [DifficultyLevel.ADVANCED]: 0, // Very low
        },
        averageQualityScore: 0.65, // Below 0.8 threshold
        lastGenerated: new Date(),
        storageUsage: { used: 1000, available: 4000, percentage: 20 },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          stats: mockStats,
        }),
      } as Response);

      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      await act(async () => {
        await result.current.loadStats();
      });

      const recommendations = result.current.getGenerationRecommendations();

      expect(recommendations.canGenerate).toBe(true);
      expect(recommendations.recommendations).toContain(
        expect.stringContaining('Generate more questions')
      );
      expect(recommendations.recommendations).toContain(
        expect.stringContaining('Balance topics')
      );
      expect(recommendations.recommendations).toContain(
        expect.stringContaining('Balance difficulties')
      );
      expect(recommendations.recommendations).toContain(
        expect.stringContaining('cleaning up low-quality questions')
      );
    });
  });

  describe('error handling', () => {
    it('should clear errors', () => {
      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      act(() => {
        // Simulate an error state
        result.current.loadStats().catch(() => {});
      });

      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'Test error' }),
      } as Response);

      act(() => {
        result.current.clearError();
      });

      expect(result.current.error).toBeNull();
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const { result } = renderHook(() => useQuestionManager(), {
        wrapper: TestWrapper,
      });

      await act(async () => {
        try {
          await result.current.loadStats();
        } catch (error) {
          // Expected to throw
        }
      });

      expect(result.current.error).toContain('Network error');
    });
  });
});