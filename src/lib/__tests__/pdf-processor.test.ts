import { PDFProcessor, DEFAULT_PDF_CONFIG } from '../pdf-processor';
import { QuizTopic, DifficultyLevel } from '../../types';

// Mock pdf-parse
jest.mock('pdf-parse', () => {
  return jest.fn().mockImplementation((buffer: Buffer) => {
    const mockText = `
CAR 901.40 Altitude Limits

No person shall operate a remotely piloted aircraft system at an altitude greater than 400 feet AGL.

CAR 901.41 Airspace Restrictions

No person shall operate a remotely piloted aircraft system in controlled airspace unless authorized by air traffic control.

CAR 902.01 Weather Conditions

No person shall operate a remotely piloted aircraft system in weather conditions that would prevent the pilot from maintaining visual contact with the aircraft.
    `.trim();

    return Promise.resolve({
      text: mockText,
      numpages: 3
    });
  });
});

describe('PDFProcessor', () => {
  let processor: PDFProcessor;
  let mockBuffer: Buffer;

  beforeEach(() => {
    processor = new PDFProcessor();
    mockBuffer = Buffer.from('mock pdf content');
  });

  describe('processPDF', () => {
    it('should successfully process a PDF and return structured result', async () => {
      const result = await processor.processPDF(mockBuffer);

      expect(result.chunks).toHaveLength(3);
      expect(result.totalPages).toBe(3);
      expect(result.totalWords).toBeGreaterThan(0);
      expect(result.processingTime).toBeGreaterThanOrEqual(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle empty PDF gracefully', async () => {
      const pdf = require('pdf-parse');
      pdf.mockImplementationOnce(() => Promise.resolve({
        text: '',
        numpages: 0
      }));

      const result = await processor.processPDF(mockBuffer);

      expect(result.chunks).toHaveLength(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('No text content found');
    });

    it('should handle PDF parsing errors', async () => {
      const pdf = require('pdf-parse');
      pdf.mockImplementationOnce(() => Promise.reject(new Error('PDF parsing failed')));

      const result = await processor.processPDF(mockBuffer);

      expect(result.chunks).toHaveLength(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('PDF parsing failed');
    });
  });

  describe('content chunking', () => {
    it('should create chunks with proper regulation references', async () => {
      const result = await processor.processPDF(mockBuffer);

      expect(result.chunks[0].regulation).toBe('CAR 901.40');
      expect(result.chunks[1].regulation).toBe('CAR 901.41');
      expect(result.chunks[2].regulation).toBe('CAR 902.01');
    });

    it('should classify topics correctly', async () => {
      const result = await processor.processPDF(mockBuffer);

      expect(result.chunks[0].topic).toBe(QuizTopic.ALTITUDE_LIMITS);
      expect(result.chunks[1].topic).toBe(QuizTopic.AIRSPACE);
      expect(result.chunks[2].topic).toBe(QuizTopic.WEATHER);
    });

    it('should assess difficulty levels', async () => {
      const result = await processor.processPDF(mockBuffer);

      result.chunks.forEach(chunk => {
        expect(Object.values(DifficultyLevel)).toContain(chunk.difficulty);
      });
    });

    it('should extract relevant keywords', async () => {
      const result = await processor.processPDF(mockBuffer);

      expect(result.chunks[0].keywords).toContain('altitude');
      expect(result.chunks[1].keywords).toContain('airspace');
      expect(result.chunks[2].keywords).toContain('weather');
    });

    it('should generate unique chunk IDs', async () => {
      const result = await processor.processPDF(mockBuffer);

      const ids = result.chunks.map(chunk => chunk.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });

    it('should include proper metadata', async () => {
      const result = await processor.processPDF(mockBuffer);

      result.chunks.forEach(chunk => {
        expect(chunk.metadata.processedAt).toBeInstanceOf(Date);
        expect(chunk.metadata.wordCount).toBeGreaterThan(0);
        expect(chunk.metadata.qualityScore).toBeGreaterThanOrEqual(0);
        expect(chunk.metadata.qualityScore).toBeLessThanOrEqual(1);
        expect(chunk.metadata.questionCount).toBe(0);
      });
    });
  });

  describe('configuration', () => {
    it('should use custom configuration', () => {
      const customConfig = {
        maxChunkSize: 1000,
        minChunkSize: 100,
        overlapSize: 50,
        preserveSections: false
      };

      const customProcessor = new PDFProcessor(customConfig);
      expect(customProcessor['config']).toEqual(customConfig);
    });

    it('should use default configuration when none provided', () => {
      expect(processor['config']).toEqual(DEFAULT_PDF_CONFIG);
    });
  });

  describe('text processing', () => {
    it('should clean text properly', async () => {
      const pdf = require('pdf-parse');
      pdf.mockImplementationOnce(() => Promise.resolve({
        text: 'CAR 901.40    Multiple   spaces\f\nPage 1 of 3\n\nContent here with enough text to meet minimum requirements for chunk creation.',
        numpages: 1
      }));

      const result = await processor.processPDF(mockBuffer);
      
      // Should have at least one chunk
      expect(result.chunks.length).toBeGreaterThan(0);
      if (result.chunks.length > 0) {
        // Should have cleaned up excessive whitespace and page markers
        expect(result.chunks[0].content).not.toContain('Page 1 of 3');
        expect(result.chunks[0].content).not.toContain('   ');
      }
    });

    it('should handle content without CAR sections', async () => {
      const pdf = require('pdf-parse');
      pdf.mockImplementationOnce(() => Promise.resolve({
        text: 'General aviation safety information without specific CAR references.',
        numpages: 1
      }));

      const result = await processor.processPDF(mockBuffer);
      
      expect(result.chunks).toHaveLength(1);
      expect(result.chunks[0].regulation).toBe('GENERAL');
    });
  });

  describe('quality assessment', () => {
    it('should calculate quality scores', async () => {
      const result = await processor.processPDF(mockBuffer);

      result.chunks.forEach(chunk => {
        expect(chunk.metadata.qualityScore).toBeGreaterThan(0);
        expect(chunk.metadata.qualityScore).toBeLessThanOrEqual(1);
      });
    });

    it('should assign higher quality scores to well-formed content', async () => {
      const pdf = require('pdf-parse');
      pdf.mockImplementationOnce(() => Promise.resolve({
        text: 'CAR 901.40 Complete regulation with proper sentence structure and aviation terminology for pilot operations.',
        numpages: 1
      }));

      const result = await processor.processPDF(mockBuffer);
      
      expect(result.chunks[0].metadata.qualityScore).toBeGreaterThan(0.5);
    });
  });
});