import { processPDFFile, validateContentChunks, filterChunksByQuality, getProcessingStats } from '../pdf-utils';
import { ContentChunk, QuizTopic, DifficultyLevel, ChunkMetadata } from '../../types';

// Mock the dependencies
jest.mock('../pdf-processor');
jest.mock('../content-validator');

describe('PDF Utils', () => {
  let mockChunks: ContentChunk[];

  beforeEach(() => {
    const mockMetadata: ChunkMetadata = {
      processedAt: new Date(),
      wordCount: 25,
      qualityScore: 0.8,
      questionCount: 0
    };

    mockChunks = [
      {
        id: 'chunk1',
        content: 'Test content 1',
        regulation: 'CAR 901.40',
        topic: QuizTopic.ALTITUDE_LIMITS,
        difficulty: DifficultyLevel.BASIC,
        keywords: ['test'],
        sourcePage: 1,
        metadata: mockMetadata
      },
      {
        id: 'chunk2',
        content: 'Test content 2',
        regulation: 'CAR 901.41',
        topic: QuizTopic.AIRSPACE,
        difficulty: DifficultyLevel.INTERMEDIATE,
        keywords: ['test'],
        sourcePage: 2,
        metadata: { ...mockMetadata, qualityScore: 0.3 }
      }
    ];

    // Mock PDF processor
    const { PDFProcessor } = require('../pdf-processor');
    PDFProcessor.mockImplementation(() => ({
      processPDF: jest.fn().mockResolvedValue({
        chunks: mockChunks,
        totalPages: 2,
        totalWords: 50,
        processingTime: 100,
        errors: []
      })
    }));

    // Mock content validator
    const { ContentValidator } = require('../content-validator');
    ContentValidator.mockImplementation(() => ({
      validateChunks: jest.fn().mockReturnValue({
        isValid: true,
        score: 0.9,
        issues: [],
        recommendations: []
      })
    }));
  });

  describe('processPDFFile', () => {
    it('should process PDF and return chunks with validation', async () => {
      const buffer = Buffer.from('mock pdf');
      const result = await processPDFFile(buffer, true);

      expect(result.chunks).toHaveLength(2);
      expect(result.processing).toBeDefined();
      expect(result.validation).toBeDefined();
    });

    it('should process PDF without validation when disabled', async () => {
      const buffer = Buffer.from('mock pdf');
      const result = await processPDFFile(buffer, false);

      expect(result.chunks).toHaveLength(2);
      expect(result.processing).toBeDefined();
      expect(result.validation).toBeUndefined();
    });
  });

  describe('validateContentChunks', () => {
    it('should validate chunks and return result', () => {
      const result = validateContentChunks(mockChunks);

      expect(result.isValid).toBe(true);
      expect(result.score).toBe(0.9);
    });
  });

  describe('filterChunksByQuality', () => {
    it('should filter chunks by quality score', () => {
      const filtered = filterChunksByQuality(mockChunks, 0.5);

      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe('chunk1');
    });

    it('should use default threshold when not specified', () => {
      const filtered = filterChunksByQuality(mockChunks);

      expect(filtered).toHaveLength(1);
    });
  });

  describe('getProcessingStats', () => {
    it('should calculate processing statistics', () => {
      const stats = getProcessingStats(mockChunks);

      expect(stats.totalChunks).toBe(2);
      expect(stats.totalWords).toBe(50);
      expect(stats.averageQuality).toBe(0.55);
      expect(stats.topicDistribution).toEqual({
        altitude_limits: 1,
        airspace: 1
      });
      expect(stats.difficultyDistribution).toEqual({
        basic: 1,
        intermediate: 1
      });
    });

    it('should handle empty chunks array', () => {
      const stats = getProcessingStats([]);

      expect(stats.totalChunks).toBe(0);
      expect(stats.totalWords).toBe(0);
      expect(stats.averageQuality).toBe(0);
      expect(stats.topicDistribution).toEqual({});
      expect(stats.difficultyDistribution).toEqual({});
    });
  });
});