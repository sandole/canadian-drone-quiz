import { 
  generateQuestionPrompt, 
  validateGeneratedQuestion, 
  generateQuestion,
  generateQuestions,
  getAPIUsageStats,
  testAPIConnection,
  HuggingFaceError,
  RateLimitError,
  type QuestionGenerationRequest 
} from '../huggingface';
import { QuizTopic, DifficultyLevel } from '@/types';

// Mock fetch globally
global.fetch = jest.fn();

// Mock environment
jest.mock('../env', () => ({
  env: {
    HUGGINGFACE_API_KEY: 'test-api-key'
  }
}));

describe('HuggingFace API Integration', () => {
  describe('generateQuestionPrompt', () => {
    it('should generate a properly formatted prompt', () => {
      const content = 'Test regulation content about altitude limits';
      const topic = QuizTopic.ALTITUDE_LIMITS;
      const difficulty = DifficultyLevel.BASIC;
      const regulation = 'CAR 901.40';

      const prompt = generateQuestionPrompt(content, topic, difficulty, regulation);

      expect(prompt).toContain('CAR 901.40');
      expect(prompt).toContain('altitude_limits');
      expect(prompt).toContain('basic');
      expect(prompt).toContain(content);
      expect(prompt).toContain('JSON format');
      expect(prompt).toContain('exactly 4 answer choices');
    });

    it('should include topic-specific context', () => {
      const prompt = generateQuestionPrompt(
        'test content',
        QuizTopic.AIRSPACE,
        DifficultyLevel.INTERMEDIATE,
        'CAR 901.20'
      );

      expect(prompt).toContain('airspace classifications');
      expect(prompt).toContain('application of the regulation');
    });
  });

  describe('validateGeneratedQuestion', () => {
    const validResponse = {
      question: 'What is the maximum altitude for drone operations?',
      choices: ['100 feet', '200 feet', '300 feet', '400 feet'],
      correct: 3,
      explanation: 'According to CAR 901.40, the maximum altitude is 400 feet.'
    };

    it('should validate a correct response', () => {
      const result = validateGeneratedQuestion(validResponse);
      
      expect(result.question).toBe(validResponse.question);
      expect(result.choices).toEqual(validResponse.choices);
      expect(result.correct).toBe(3);
      expect(result.explanation).toBe(validResponse.explanation);
    });

    it('should reject invalid question', () => {
      expect(() => validateGeneratedQuestion({
        ...validResponse,
        question: ''
      })).toThrow('Invalid question');

      expect(() => validateGeneratedQuestion({
        ...validResponse,
        question: null
      })).toThrow('Invalid question');
    });

    it('should reject invalid choices', () => {
      expect(() => validateGeneratedQuestion({
        ...validResponse,
        choices: ['A', 'B', 'C'] // Only 3 choices
      })).toThrow('Invalid choices: must be an array of exactly 4 strings');

      expect(() => validateGeneratedQuestion({
        ...validResponse,
        choices: ['A', 'B', 'C', ''] // Empty choice
      })).toThrow('Invalid choice 3');
    });

    it('should reject duplicate choices', () => {
      expect(() => validateGeneratedQuestion({
        ...validResponse,
        choices: ['A', 'B', 'A', 'D'] // Duplicate choice
      })).toThrow('Invalid choices: all choices must be unique');
    });

    it('should reject invalid correct answer index', () => {
      expect(() => validateGeneratedQuestion({
        ...validResponse,
        correct: 4 // Out of range
      })).toThrow('Invalid correct answer');

      expect(() => validateGeneratedQuestion({
        ...validResponse,
        correct: -1 // Negative
      })).toThrow('Invalid correct answer');

      expect(() => validateGeneratedQuestion({
        ...validResponse,
        correct: 1.5 // Not integer
      })).toThrow('Invalid correct answer');
    });

    it('should reject invalid explanation', () => {
      expect(() => validateGeneratedQuestion({
        ...validResponse,
        explanation: ''
      })).toThrow('Invalid explanation');

      expect(() => validateGeneratedQuestion({
        ...validResponse,
        explanation: null
      })).toThrow('Invalid explanation');
    });
  });

  describe('Error classes', () => {
    it('should create HuggingFaceError correctly', () => {
      const error = new HuggingFaceError('Test error', 500, true);
      
      expect(error.message).toBe('Test error');
      expect(error.statusCode).toBe(500);
      expect(error.retryable).toBe(true);
      expect(error.name).toBe('HuggingFaceError');
    });

    it('should create RateLimitError correctly', () => {
      const error = new RateLimitError();
      
      expect(error.message).toBe('Rate limit exceeded');
      expect(error.statusCode).toBe(429);
      expect(error.retryable).toBe(true);
      expect(error.name).toBe('RateLimitError');
    });
  });

  describe('API Usage Tracking', () => {
    it('should return usage statistics', () => {
      const stats = getAPIUsageStats();
      
      expect(stats).toHaveProperty('remainingQuota');
      expect(stats).toHaveProperty('monthlyLimit');
      expect(stats).toHaveProperty('usagePercentage');
      expect(typeof stats.remainingQuota).toBe('number');
      expect(typeof stats.monthlyLimit).toBe('number');
      expect(typeof stats.usagePercentage).toBe('number');
    });
  });

  describe('Batch Generation', () => {
    it('should handle empty request array', async () => {
      const results = await generateQuestions([]);
      expect(results).toEqual([]);
    });
  });

  describe('API Connection Test', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should detect missing API key', async () => {
      // Mock the env module to return empty API key
      const { testAPIConnection } = await import('../huggingface');
      
      // Mock the env import directly
      jest.doMock('../env', () => ({
        env: {
          HUGGINGFACE_API_KEY: ''
        }
      }));

      // Re-import to get the mocked version
      jest.resetModules();
      const { testAPIConnection: testAPIConnectionMocked } = await import('../huggingface');
      
      const result = await testAPIConnectionMocked();
      expect(result.success).toBe(false);
      expect(result.message).toContain('API key is not configured');
    });

    it('should handle API connection success', async () => {
      // Mock successful API response
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          generated_text: '{"question": "Test question?", "choices": ["A", "B", "C", "D"], "correct": 0, "explanation": "Test explanation"}'
        })
      });

      const result = await testAPIConnection();
      expect(result.success).toBe(true);
      expect(result.message).toBe('API connection successful');
      expect(result.usageStats).toBeDefined();
    });
  });
});