import { NextRequest } from 'next/server';
import { GET, POST } from '../route';
import { questionManager } from '@/lib/question-manager';
import { getAPIUsageStats } from '@/lib/huggingface';
import { QuizTopic, DifficultyLevel } from '@/types';

// Mock dependencies
jest.mock('@/lib/question-manager');
jest.mock('@/lib/huggingface');

const mockQuestionManager = questionManager as jest.Mocked<typeof questionManager>;
const mockGetAPIUsageStats = getAPIUsageStats as jest.MockedFunction<typeof getAPIUsageStats>;

describe('/api/question-manager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mock returns
    mockGetAPIUsageStats.mockReturnValue({
      remainingQuota: 25000,
      monthlyLimit: 30000,
      usagePercentage: 17,
    });
  });

  describe('GET /api/question-manager', () => {
    it('should return question bank statistics', async () => {
      const mockStats = {
        totalQuestions: 50,
        questionsByTopic: {
          [QuizTopic.ALTITUDE_LIMITS]: 10,
          [QuizTopic.AIRSPACE]: 8,
          [QuizTopic.WEATHER]: 12,
          [QuizTopic.SAFETY]: 15,
          [QuizTopic.OPERATIONS]: 5,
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
        lastGenerated: '2024-01-15T00:00:00.000Z',
        storageUsage: {
          used: 2000,
          available: 3000,
          percentage: 40,
        },
      };

      mockQuestionManager.getQuestionBankStats.mockReturnValue(mockStats);

      const request = new NextRequest('http://localhost:3000/api/question-manager');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.stats).toEqual(mockStats);
      expect(data.apiUsage).toBeDefined();
      expect(data.timestamp).toBeDefined();
    });

    it('should handle errors when getting statistics', async () => {
      mockQuestionManager.getQuestionBankStats.mockImplementation(() => {
        throw new Error('Storage error');
      });

      const request = new NextRequest('http://localhost:3000/api/question-manager');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Failed to retrieve question bank statistics');
      expect(data.details).toBe('Storage error');
    });
  });

  describe('POST /api/question-manager - generate action', () => {
    it('should generate questions with valid options', async () => {
      const mockResult = {
        success: true,
        totalRequested: 5,
        totalGenerated: 4,
        totalFailed: 1,
        questions: [],
        errors: ['One question failed validation'],
        processingTime: 15000,
        apiUsage: mockGetAPIUsageStats(),
        qualityStats: {
          averageScore: 0.85,
          passedValidation: 4,
          failedValidation: 1,
        },
      };

      mockQuestionManager.generateQuestionsFromAllChunks.mockResolvedValue(mockResult);

      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'generate',
          options: {
            topics: [QuizTopic.ALTITUDE_LIMITS],
            difficulties: [DifficultyLevel.BASIC],
            maxQuestions: 5,
          },
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.result).toEqual(mockResult);
      expect(mockQuestionManager.generateQuestionsFromAllChunks).toHaveBeenCalledWith({
        topics: [QuizTopic.ALTITUDE_LIMITS],
        difficulties: [DifficultyLevel.BASIC],
        maxQuestions: 5,
      });
    });

    it('should validate topic parameters', async () => {
      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'generate',
          options: {
            topics: ['INVALID_TOPIC'],
          },
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid topics');
    });

    it('should validate difficulty parameters', async () => {
      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'generate',
          options: {
            difficulties: ['INVALID_DIFFICULTY'],
          },
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid difficulties');
    });

    it('should validate maxQuestions parameter', async () => {
      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'generate',
          options: {
            maxQuestions: 100, // Too high
          },
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('maxQuestions must be a number between 1 and 50');
    });

    it('should handle generation failures', async () => {
      mockQuestionManager.generateQuestionsFromAllChunks.mockRejectedValue(
        new Error('Generation failed')
      );

      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'generate',
          options: {},
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Question generation failed');
      expect(data.details).toBe('Generation failed');
    });
  });

  describe('POST /api/question-manager - cleanup action', () => {
    it('should cleanup question bank with valid options', async () => {
      const mockResult = {
        removed: 5,
        remaining: 45,
        errors: [],
      };

      mockQuestionManager.cleanupQuestionBank.mockReturnValue(mockResult);

      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'cleanup',
          options: {
            minQualityScore: 0.7,
            minUsageCount: 1,
            maxAge: 30,
          },
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.result).toEqual(mockResult);
      expect(mockQuestionManager.cleanupQuestionBank).toHaveBeenCalledWith({
        minQualityScore: 0.7,
        minUsageCount: 1,
        maxAge: 30,
      });
    });

    it('should validate cleanup parameters', async () => {
      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'cleanup',
          options: {
            minQualityScore: 1.5, // Invalid range
          },
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('minQualityScore must be a number between 0 and 1');
    });
  });

  describe('POST /api/question-manager - export action', () => {
    it('should export question bank data', async () => {
      const mockExportData = {
        questions: [],
        stats: {
          totalQuestions: 50,
          questionsByTopic: {},
          questionsByDifficulty: {},
          averageQualityScore: 0.8,
          lastGenerated: '2025-09-01T22:26:35.602Z',
          storageUsage: { used: 1000, available: 4000, percentage: 20 },
        },
        exportDate: '2025-09-01T22:26:35.602Z',
        metadata: {
          totalSize: 5000,
          version: '1.0.0',
        },
      };

      mockQuestionManager.exportQuestionBank.mockReturnValue(mockExportData);

      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'export',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.export).toEqual(mockExportData);
      expect(response.headers.get('Content-Disposition')).toContain('attachment');
    });
  });

  describe('POST /api/question-manager - quality action', () => {
    it('should return quality metrics for valid question ID', async () => {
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
          timesAnswered: 10,
          correctRate: 80,
          averageResponseTime: 15000,
        },
        feedback: {
          averageRating: 4.2,
          totalRatings: 5,
          reportedIssues: [],
        },
      };

      mockQuestionManager.getQuestionQualityMetrics.mockReturnValue(mockQualityMetrics);

      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'quality',
          options: {
            questionId: 'q1',
          },
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.qualityMetrics).toEqual(mockQualityMetrics);
    });

    it('should handle missing question ID', async () => {
      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'quality',
          options: {},
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('questionId is required for quality analysis');
    });

    it('should handle non-existent question', async () => {
      mockQuestionManager.getQuestionQualityMetrics.mockReturnValue(null);

      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'quality',
          options: {
            questionId: 'nonexistent',
          },
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('Question not found');
    });
  });

  describe('POST /api/question-manager - invalid action', () => {
    it('should handle unknown actions', async () => {
      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'unknown',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Unknown action: unknown');
    });

    it('should handle missing action', async () => {
      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({}),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Action is required and must be a string');
    });
  });

  describe('Error handling', () => {
    it('should handle JSON parsing errors', async () => {
      // Create a request with invalid JSON
      const request = {
        json: jest.fn().mockRejectedValue(new SyntaxError('Unexpected token in JSON at position 0')),
      } as unknown as NextRequest;

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Invalid JSON in request body');
    });

    it('should handle unexpected errors', async () => {
      mockQuestionManager.getQuestionBankStats.mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      const request = new NextRequest('http://localhost:3000/api/question-manager', {
        method: 'POST',
        body: JSON.stringify({
          action: 'stats',
        }),
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('Failed to retrieve statistics');
      expect(data.details).toBe('Unexpected error');
    });
  });
});