import { QuestionManager, DEFAULT_GENERATION_CONFIG } from '../question-manager';
import { storage } from '../storage';
import { generateQuestion, generateQuestions } from '../huggingface';
import { Question, ContentChunk, QuizTopic, DifficultyLevel } from '@/types';

// Mock dependencies
jest.mock('../storage');
jest.mock('../huggingface');
jest.mock('../content-validator');

const mockStorage = storage as jest.Mocked<typeof storage>;
const mockGenerateQuestion = generateQuestion as jest.MockedFunction<typeof generateQuestion>;
const mockGenerateQuestions = generateQuestions as jest.MockedFunction<typeof generateQuestions>;

describe('QuestionManager', () => {
  let questionManager: QuestionManager;
  let mockContentChunks: ContentChunk[];
  let mockQuestions: Question[];

  beforeEach(() => {
    questionManager = new QuestionManager();
    
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock content chunks
    mockContentChunks = [
      {
        id: 'chunk1',
        content: 'Test regulation content about altitude limits for drones.',
        regulation: 'CAR 901.40',
        topic: QuizTopic.ALTITUDE_LIMITS,
        difficulty: DifficultyLevel.BASIC,
        keywords: ['altitude', 'limits', 'drone'],
        sourcePage: 1,
        metadata: {
          processedAt: new Date(),
          wordCount: 10,
          qualityScore: 0.8,
          questionCount: 0,
        },
      },
      {
        id: 'chunk2',
        content: 'Advanced airspace regulations for commercial drone operations.',
        regulation: 'CAR 901.41',
        topic: QuizTopic.AIRSPACE,
        difficulty: DifficultyLevel.ADVANCED,
        keywords: ['airspace', 'commercial', 'operations'],
        sourcePage: 2,
        metadata: {
          processedAt: new Date(),
          wordCount: 8,
          qualityScore: 0.9,
          questionCount: 1,
        },
      },
    ];

    // Mock questions
    mockQuestions = [
      {
        id: 'q1',
        topic: QuizTopic.ALTITUDE_LIMITS,
        difficulty: DifficultyLevel.BASIC,
        question: 'What is the maximum altitude for drone operations?',
        choices: ['100 feet', '200 feet', '300 feet', '400 feet'],
        correct: 3,
        explanation: 'According to CAR 901.40, the maximum altitude is 400 feet.',
        regulation: 'CAR 901.40',
        sourceChunkId: 'chunk1',
        metadata: {
          createdAt: new Date(),
          lastValidated: new Date(),
          accuracyScore: 0.85,
          usageCount: 5,
          userFeedback: [4, 5, 4],
        },
      },
    ];

    // Setup default mock returns
    mockStorage.getContentChunks.mockReturnValue(mockContentChunks);
    mockStorage.getQuestions.mockReturnValue(mockQuestions);
    mockStorage.storeQuestions.mockReturnValue(true);
    mockStorage.storeContentChunks.mockReturnValue(true);
    mockStorage.getQuizSessions.mockReturnValue([]);
    mockStorage.getStorageQuota.mockReturnValue({
      used: 1000,
      available: 4000,
      percentage: 20,
    });
  });

  describe('generateQuestionsFromAllChunks', () => {
    it('should generate questions from all available chunks', async () => {
      const mockGeneratedQuestion: Question = {
        id: 'generated1',
        topic: QuizTopic.ALTITUDE_LIMITS,
        difficulty: DifficultyLevel.BASIC,
        question: 'Generated question about altitude limits?',
        choices: ['A', 'B', 'C', 'D'],
        correct: 0,
        explanation: 'Generated explanation with CAR 901.40 reference.',
        regulation: 'CAR 901.40',
        sourceChunkId: 'chunk1',
        metadata: {
          createdAt: new Date(),
          lastValidated: new Date(),
          accuracyScore: 0.8,
          usageCount: 0,
          userFeedback: [],
        },
      };

      mockGenerateQuestions.mockResolvedValue([mockGeneratedQuestion]);

      const result = await questionManager.generateQuestionsFromAllChunks({
        maxQuestions: 1,
      });

      expect(result.success).toBe(true);
      expect(result.totalGenerated).toBe(1);
      expect(result.questions).toHaveLength(1);
      expect(result.questions[0].id).toBe('generated1');
      expect(mockStorage.storeQuestions).toHaveBeenCalledWith([mockGeneratedQuestion]);
    });

    it('should handle empty content chunks', async () => {
      mockStorage.getContentChunks.mockReturnValue([]);

      const result = await questionManager.generateQuestionsFromAllChunks();

      expect(result.success).toBe(false);
      expect(result.totalGenerated).toBe(0);
      expect(result.errors).toContain('No content chunks available for question generation');
    });

    it('should filter chunks by topic and difficulty', async () => {
      const result = await questionManager.generateQuestionsFromAllChunks({
        topics: [QuizTopic.AIRSPACE],
        difficulties: [DifficultyLevel.ADVANCED],
      });

      // Should only process the airspace chunk
      expect(mockGenerateQuestions).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            topic: QuizTopic.AIRSPACE,
            difficulty: DifficultyLevel.ADVANCED,
          }),
        ]),
        expect.any(Number),
        expect.any(Number)
      );
    });

    it('should handle API errors gracefully', async () => {
      mockGenerateQuestions.mockRejectedValue(new Error('API Error'));

      const result = await questionManager.generateQuestionsFromAllChunks();

      expect(result.success).toBe(false);
      expect(result.totalFailed).toBeGreaterThan(0);
      expect(result.errors.some(error => error.includes('API Error'))).toBe(true);
    }, 10000);
  });

  describe('generateQuestionsForTopic', () => {
    it('should generate questions for specific topic and difficulty', async () => {
      const mockGeneratedQuestion: Question = {
        id: 'topic-specific',
        topic: QuizTopic.ALTITUDE_LIMITS,
        difficulty: DifficultyLevel.BASIC,
        question: 'Topic-specific question?',
        choices: ['A', 'B', 'C', 'D'],
        correct: 1,
        explanation: 'Topic-specific explanation.',
        regulation: 'CAR 901.40',
        sourceChunkId: 'chunk1',
        metadata: {
          createdAt: new Date(),
          lastValidated: new Date(),
          accuracyScore: 0.75,
          usageCount: 0,
          userFeedback: [],
        },
      };

      mockGenerateQuestions.mockResolvedValue([mockGeneratedQuestion]);

      const result = await questionManager.generateQuestionsForTopic(
        QuizTopic.ALTITUDE_LIMITS,
        DifficultyLevel.BASIC,
        3
      );

      expect(result.success).toBe(true);
      expect(result.questions).toHaveLength(1);
    });

    it('should handle no matching chunks', async () => {
      const result = await questionManager.generateQuestionsForTopic(
        QuizTopic.WEATHER, // No weather chunks in mock data
        DifficultyLevel.BASIC
      );

      expect(result.success).toBe(false);
      expect(result.errors).toContain(
        'No content chunks found for topic weather and difficulty basic'
      );
    });
  });

  describe('getQuestionBankStats', () => {
    it('should return comprehensive question bank statistics', () => {
      const stats = questionManager.getQuestionBankStats();

      expect(stats.totalQuestions).toBe(1);
      expect(stats.questionsByTopic[QuizTopic.ALTITUDE_LIMITS]).toBe(1);
      expect(stats.questionsByDifficulty[DifficultyLevel.BASIC]).toBe(1);
      expect(stats.averageQualityScore).toBe(0.85);
      expect(stats.storageUsage.percentage).toBe(20);
    });

    it('should handle empty question bank', () => {
      mockStorage.getQuestions.mockReturnValue([]);

      const stats = questionManager.getQuestionBankStats();

      expect(stats.totalQuestions).toBe(0);
      expect(stats.averageQualityScore).toBe(0);
      expect(stats.lastGenerated).toBeNull();
    });
  });

  describe('getQuestionQualityMetrics', () => {
    it('should return quality metrics for existing question', () => {
      const metrics = questionManager.getQuestionQualityMetrics('q1');

      expect(metrics).not.toBeNull();
      expect(metrics!.questionId).toBe('q1');
      expect(metrics!.qualityScore).toBe(0.85);
      expect(metrics!.usageStats.timesAnswered).toBe(0); // No quiz sessions in mock
      expect(metrics!.feedback.averageRating).toBe(4.333333333333333); // Average of [4, 5, 4]
    });

    it('should return null for non-existent question', () => {
      const metrics = questionManager.getQuestionQualityMetrics('nonexistent');

      expect(metrics).toBeNull();
    });
  });

  describe('updateQuestionQuality', () => {
    it('should update question quality with feedback', () => {
      const success = questionManager.updateQuestionQuality('q1', {
        rating: 5,
        isCorrect: true,
        responseTime: 15000,
      });

      expect(success).toBe(true);
      expect(mockStorage.storeQuestions).toHaveBeenCalled();
    });

    it('should handle non-existent question', () => {
      const success = questionManager.updateQuestionQuality('nonexistent', {
        rating: 3,
      });

      expect(success).toBe(false);
    });
  });

  describe('cleanupQuestionBank', () => {
    it('should remove low-quality questions', () => {
      // Add a low-quality question to mock data
      const lowQualityQuestion: Question = {
        ...mockQuestions[0],
        id: 'low-quality',
        metadata: {
          ...mockQuestions[0].metadata,
          accuracyScore: 0.3,
          usageCount: 0,
          createdAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000), // 100 days ago
        },
      };

      mockStorage.getQuestions.mockReturnValue([...mockQuestions, lowQualityQuestion]);

      const result = questionManager.cleanupQuestionBank({
        minQualityScore: 0.5,
        maxAge: 90,
      });

      expect(result.removed).toBe(1);
      expect(result.remaining).toBe(1);
      expect(mockStorage.storeQuestions).toHaveBeenCalledWith([mockQuestions[0]]);
    });

    it('should handle cleanup errors', () => {
      mockStorage.getQuestions.mockImplementation(() => {
        throw new Error('Storage error');
      });

      const result = questionManager.cleanupQuestionBank();

      expect(result.removed).toBe(0);
      expect(result.errors).toContain('Cleanup failed: Storage error');
    });
  });

  describe('exportQuestionBank', () => {
    it('should export question bank data', () => {
      const exportData = questionManager.exportQuestionBank();

      expect(exportData.questions).toEqual(mockQuestions);
      expect(exportData.stats.totalQuestions).toBe(1);
      expect(exportData.exportDate).toBeInstanceOf(Date);
      expect(exportData.metadata.version).toBe('1.0.0');
    });
  });

  describe('importQuestionBank', () => {
    it('should import new questions', () => {
      const newQuestion: Question = {
        id: 'imported1',
        topic: QuizTopic.SAFETY,
        difficulty: DifficultyLevel.INTERMEDIATE,
        question: 'Imported safety question?',
        choices: ['A', 'B', 'C', 'D'],
        correct: 2,
        explanation: 'Imported explanation.',
        regulation: 'CAR 901.50',
        sourceChunkId: 'chunk3',
        metadata: {
          createdAt: new Date(),
          lastValidated: new Date(),
          accuracyScore: 0.8,
          usageCount: 0,
          userFeedback: [],
        },
      };

      const result = questionManager.importQuestionBank([newQuestion]);

      expect(result.imported).toBe(1);
      expect(result.skipped).toBe(0);
      expect(result.errors).toHaveLength(0);
      expect(mockStorage.storeQuestions).toHaveBeenCalledWith([...mockQuestions, newQuestion]);
    });

    it('should skip duplicate questions', () => {
      const result = questionManager.importQuestionBank(mockQuestions);

      expect(result.imported).toBe(0);
      expect(result.skipped).toBe(1);
    });

    it('should handle invalid questions', () => {
      const invalidQuestion = {
        id: 'invalid',
        // Missing required fields
      } as Question;

      const result = questionManager.importQuestionBank([invalidQuestion]);

      expect(result.imported).toBe(0);
      expect(result.skipped).toBe(1);
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('quality validation', () => {
    it('should validate question quality during generation', async () => {
      const lowQualityQuestion: Question = {
        id: 'low-quality-gen',
        topic: QuizTopic.ALTITUDE_LIMITS,
        difficulty: DifficultyLevel.BASIC,
        question: 'Bad?', // Too short
        choices: ['A', 'A', 'A', 'A'], // Duplicate choices
        correct: 0,
        explanation: 'No regulation reference.', // Missing regulation
        regulation: 'CAR 901.40',
        sourceChunkId: 'chunk1',
        metadata: {
          createdAt: new Date(),
          lastValidated: new Date(),
          accuracyScore: 0.3, // Low quality
          usageCount: 0,
          userFeedback: [],
        },
      };

      mockGenerateQuestions.mockResolvedValue([lowQualityQuestion]);

      const result = await questionManager.generateQuestionsFromAllChunks({
        maxQuestions: 1,
      });

      expect(result.success).toBe(false);
      expect(result.totalGenerated).toBe(0);
      expect(result.totalFailed).toBe(1);
      expect(result.qualityStats.failedValidation).toBe(1);
    });
  });

  describe('batch processing', () => {
    it('should process generation requests in batches', async () => {
      const config = {
        ...DEFAULT_GENERATION_CONFIG,
        batchSize: 1,
        delayBetweenBatches: 100,
      };

      const customManager = new QuestionManager(config);
      
      const mockGeneratedQuestions = Array.from({ length: 3 }, (_, i) => ({
        id: `batch-${i}`,
        topic: QuizTopic.ALTITUDE_LIMITS,
        difficulty: DifficultyLevel.BASIC,
        question: `Batch question ${i}?`,
        choices: ['A', 'B', 'C', 'D'],
        correct: i % 4,
        explanation: `Batch explanation ${i} with CAR 901.40.`,
        regulation: 'CAR 901.40',
        sourceChunkId: 'chunk1',
        metadata: {
          createdAt: new Date(),
          lastValidated: new Date(),
          accuracyScore: 0.8,
          usageCount: 0,
          userFeedback: [],
        },
      }));

      mockGenerateQuestions.mockResolvedValue(mockGeneratedQuestions);

      const startTime = Date.now();
      const result = await customManager.generateQuestionsFromAllChunks({
        maxQuestions: 3,
      });
      const endTime = Date.now();

      expect(result.success).toBe(true);
      expect(result.totalGenerated).toBe(9); // 3 chunks * 3 questions each
      // Should have taken at least the batch delay time
      expect(endTime - startTime).toBeGreaterThanOrEqual(100);
    });
  });
});