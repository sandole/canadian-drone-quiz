import { ContentValidator, ValidationIssueType } from '../content-validator';
import { ContentChunk, QuizTopic, DifficultyLevel, ChunkMetadata } from '../../types';

describe('ContentValidator', () => {
  let validator: ContentValidator;
  let validChunk: ContentChunk;
  let invalidChunk: ContentChunk;

  beforeEach(() => {
    validator = new ContentValidator();

    const validMetadata: ChunkMetadata = {
      processedAt: new Date(),
      wordCount: 33, // Correct word count for the updated test content
      qualityScore: 0.8,
      questionCount: 0
    };

    validChunk = {
      id: 'chunk_car901_test',
      content: 'No person shall operate a remotely piloted aircraft system at an altitude greater than 400 feet AGL. This regulation ensures safe operation of drones in Canadian airspace and prevents conflicts with manned aircraft operations.',
      regulation: 'CAR 901.40',
      topic: QuizTopic.ALTITUDE_LIMITS,
      difficulty: DifficultyLevel.BASIC,
      keywords: ['altitude', 'aircraft', 'system', 'feet', 'operate'],
      sourcePage: 1,
      metadata: validMetadata
    };

    const invalidMetadata: ChunkMetadata = {
      processedAt: new Date(),
      wordCount: 5, // Incorrect word count
      qualityScore: 0.4, // Low quality (below 0.5 threshold)
      questionCount: 0
    };

    invalidChunk = {
      id: 'chunk_invalid',
      content: 'Short text', // Too short
      regulation: 'invalid format 123', // Invalid format (lowercase, spaces, numbers)
      topic: QuizTopic.OPERATIONS,
      difficulty: DifficultyLevel.BASIC,
      keywords: ['nonexistent'], // Keywords not in content
      sourcePage: 1,
      metadata: invalidMetadata
    };
  });

  describe('validateChunk', () => {
    it('should validate a well-formed chunk', () => {
      const result = validator.validateChunk(validChunk);

      expect(result.isValid).toBe(true);
      expect(result.score).toBeGreaterThan(0.7);
      expect(result.issues).toHaveLength(0);
    });

    it('should identify issues in poorly formed chunk', () => {
      const result = validator.validateChunk(invalidChunk);

      expect(result.isValid).toBe(false);
      expect(result.score).toBeLessThan(0.7);
      expect(result.issues.length).toBeGreaterThan(0);
    });

    it('should detect invalid regulation references', () => {
      const result = validator.validateChunk(invalidChunk);

      const regIssues = result.issues.filter(
        issue => issue.type === ValidationIssueType.INVALID_REFERENCE
      );
      expect(regIssues).toHaveLength(1);
      expect(regIssues[0].message).toContain('Invalid regulation reference format');
    });

    it('should detect content that is too short', () => {
      const result = validator.validateChunk(invalidChunk);

      const contentIssues = result.issues.filter(
        issue => issue.type === ValidationIssueType.POOR_CHUNKING
      );
      expect(contentIssues.length).toBeGreaterThan(0);
    });

    it('should detect low quality content', () => {
      const result = validator.validateChunk(invalidChunk);

      const qualityIssues = result.issues.filter(
        issue => issue.type === ValidationIssueType.LOW_QUALITY_CONTENT
      );
      expect(qualityIssues).toHaveLength(1);
    });

    it('should detect metadata inconsistencies', () => {
      const result = validator.validateChunk(invalidChunk);

      const metadataIssues = result.issues.filter(
        issue => issue.type === ValidationIssueType.INCONSISTENT_FORMATTING
      );
      expect(metadataIssues.length).toBeGreaterThan(0);
    });
  });

  describe('validateChunks', () => {
    it('should validate multiple chunks', () => {
      const chunks = [validChunk];
      const result = validator.validateChunks(chunks);

      expect(result.isValid).toBe(true);
      expect(result.score).toBeGreaterThan(0.7);
    });

    it('should detect duplicate content', () => {
      const duplicateChunk = { ...validChunk, id: 'chunk_duplicate' };
      const chunks = [validChunk, duplicateChunk];
      
      const result = validator.validateChunks(chunks);

      const duplicateIssues = result.issues.filter(
        issue => issue.type === ValidationIssueType.POOR_CHUNKING && 
                 issue.message.includes('Duplicate content')
      );
      expect(duplicateIssues).toHaveLength(1);
    });

    it('should handle empty chunk array', () => {
      const result = validator.validateChunks([]);

      expect(result.isValid).toBe(true);
      expect(result.score).toBe(0);
      expect(result.issues).toHaveLength(0);
    });
  });

  describe('regulation reference validation', () => {
    it('should accept valid CAR references', () => {
      const validReferences = [
        'CAR 901.40',
        'CAR 901.40(a)',
        'CAR 902.01',
        'CAR 101.01(b)'
      ];

      validReferences.forEach(regulation => {
        const chunk = { ...validChunk, regulation };
        const result = validator.validateChunk(chunk);
        
        const regIssues = result.issues.filter(
          issue => issue.type === ValidationIssueType.INVALID_REFERENCE
        );
        expect(regIssues).toHaveLength(0);
      });
    });

    it('should accept general format references', () => {
      const generalReferences = [
        'GENERAL',
        'SAFETY_OVERVIEW',
        'INTRO_001'
      ];

      generalReferences.forEach(regulation => {
        const chunk = { ...validChunk, regulation };
        const result = validator.validateChunk(chunk);
        
        const regIssues = result.issues.filter(
          issue => issue.type === ValidationIssueType.INVALID_REFERENCE
        );
        expect(regIssues).toHaveLength(0);
      });
    });

    it('should reject invalid references', () => {
      const invalidReferences = [
        'car 901.40', // lowercase
        'CAR901.40', // no space
        '901.40', // missing CAR
        'invalid format with spaces and numbers 123'
      ];

      invalidReferences.forEach(regulation => {
        const chunk = { ...validChunk, regulation };
        const result = validator.validateChunk(chunk);
        
        const regIssues = result.issues.filter(
          issue => issue.type === ValidationIssueType.INVALID_REFERENCE
        );
        expect(regIssues).toHaveLength(1);
      });
    });
  });

  describe('content completeness validation', () => {
    it('should detect incomplete sentences', () => {
      const incompleteChunk = {
        ...validChunk,
        content: 'This is an incomplete sentence without proper ending'
      };

      const result = validator.validateChunk(incompleteChunk);

      const incompleteIssues = result.issues.filter(
        issue => issue.type === ValidationIssueType.INCOMPLETE_REGULATION
      );
      expect(incompleteIssues).toHaveLength(1);
    });

    it('should accept content ending with colon or semicolon', () => {
      const validEndings = [
        'This regulation states the following:',
        'The requirements include these items;'
      ];

      validEndings.forEach(content => {
        const chunk = { ...validChunk, content };
        const result = validator.validateChunk(chunk);
        
        const incompleteIssues = result.issues.filter(
          issue => issue.type === ValidationIssueType.INCOMPLETE_REGULATION
        );
        expect(incompleteIssues).toHaveLength(0);
      });
    });

    it('should detect missing regulatory context', () => {
      const noContextChunk = {
        ...validChunk,
        content: 'This is just regular text without any aviation or regulatory terms.'
      };

      const result = validator.validateChunk(noContextChunk);

      const contextIssues = result.issues.filter(
        issue => issue.type === ValidationIssueType.MISSING_CONTEXT
      );
      expect(contextIssues).toHaveLength(1);
    });
  });

  describe('recommendations generation', () => {
    it('should provide relevant recommendations', () => {
      const result = validator.validateChunk(invalidChunk);

      expect(result.recommendations.length).toBeGreaterThan(0);
      expect(result.recommendations.some(rec => 
        rec.includes('chunking strategy') || 
        rec.includes('regulation reference') ||
        rec.includes('content quality')
      )).toBe(true);
    });

    it('should not provide recommendations for valid content', () => {
      const result = validator.validateChunk(validChunk);

      expect(result.recommendations).toHaveLength(0);
    });
  });

  describe('cross-chunk consistency', () => {
    it('should detect topic inconsistency within regulation groups', () => {
      const chunk1 = {
        ...validChunk,
        regulation: 'CAR 901.40',
        topic: QuizTopic.ALTITUDE_LIMITS
      };

      const chunk2 = {
        ...validChunk,
        id: 'chunk_car901_different',
        regulation: 'CAR 901.41',
        topic: QuizTopic.WEATHER, // Different topic for same CAR section
        content: 'Different content for weather regulations.'
      };

      const chunk3 = {
        ...validChunk,
        id: 'chunk_car901_another',
        regulation: 'CAR 901.42',
        topic: QuizTopic.SAFETY // Third different topic
      };

      const result = validator.validateChunks([chunk1, chunk2, chunk3]);

      const consistencyIssues = result.issues.filter(
        issue => issue.message.includes('inconsistent topic classifications')
      );
      expect(consistencyIssues).toHaveLength(1);
    });
  });
});