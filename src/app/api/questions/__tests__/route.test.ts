import { GET } from '../route';
import { NextRequest } from 'next/server';
import { storage } from '@/lib/storage';
import { Question, QuizTopic, DifficultyLevel } from '@/types';

// Mock the storage module
jest.mock('@/lib/storage', () => ({
  storage: {
    getQuestions: jest.fn(),
    getQuestionsByFilter: jest.fn(),
    storeQuestions: jest.fn(),
  },
}));

const mockStorage = storage as jest.Mocked<typeof storage>;

// Sample test questions
const sampleQuestions: Question[] = [
  {
    id: 'test_question_1',
    topic: QuizTopic.AIRSPACE,
    difficulty: DifficultyLevel.BASIC,
    question: 'What is the maximum altitude for recreational drone flights?',
    choices: ['100 feet', '200 feet', '400 feet', '500 feet'],
    correct: 2,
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
  },
  {
    id: 'test_question_2',
    topic: QuizTopic.SAFETY,
    difficulty: DifficultyLevel.INTERMEDIATE,
    question: 'What should you do if your drone loses GPS signal?',
    choices: ['Continue flying', 'Land immediately', 'Switch to manual mode', 'Return to home'],
    correct: 1,
    explanation: 'When GPS signal is lost, the safest action is to land immediately.',
    regulation: 'CAR 901.73',
    sourceChunkId: 'chunk_2',
    metadata: {
      createdAt: new Date('2024-01-02'),
      lastValidated: new Date('2024-01-02'),
      accuracyScore: 0.92,
      usageCount: 3,
      userFeedback: [5, 4],
    },
  },
  {
    id: 'test_question_3',
    topic: QuizTopic.AIRSPACE,
    difficulty: DifficultyLevel.ADVANCED,
    question: 'Which airspace class requires special authorization for drone operations?',
    choices: ['Class G', 'Class E', 'Class D', 'Class C'],
    correct: 2,
    explanation: 'Class D airspace requires special authorization for drone operations.',
    regulation: 'CAR 901.41',
    sourceChunkId: 'chunk_3',
    metadata: {
      createdAt: new Date('2024-01-03'),
      lastValidated: new Date('2024-01-03'),
      accuracyScore: 0.88,
      usageCount: 1,
      userFeedback: [4],
    },
  },
];

describe('/api/questions GET endpoint', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Deep clone sample questions to prevent mutation between tests
    const freshQuestions = JSON.parse(JSON.stringify(sampleQuestions)).map((q: any) => ({
      ...q,
      metadata: {
        ...q.metadata,
        createdAt: new Date(q.metadata.createdAt),
        lastValidated: new Date(q.metadata.lastValidated),
      }
    }));
    mockStorage.getQuestions.mockReturnValue(freshQuestions);
    mockStorage.getQuestionsByFilter.mockImplementation((topic, difficulty) => {
      return freshQuestions.filter(q => {
        const topicMatch = !topic || q.topic === topic;
        const difficultyMatch = !difficulty || q.difficulty === difficulty;
        return topicMatch && difficultyMatch;
      });
    });
    mockStorage.storeQuestions.mockReturnValue(true);
  });

  it('should return all questions with default pagination', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.questions).toHaveLength(3);
    expect(data.pagination.page).toBe(1);
    expect(data.pagination.limit).toBe(10);
    expect(data.pagination.total).toBe(3);
    expect(data.metadata.totalQuestions).toBe(3);
    expect(data.metadata.cacheHit).toBe(true);
  });

  it('should filter questions by topic', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions?topic=airspace');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.questions).toHaveLength(2);
    expect(data.questions.every((q: Question) => q.topic === QuizTopic.AIRSPACE)).toBe(true);
    expect(mockStorage.getQuestionsByFilter).toHaveBeenCalledWith('airspace', undefined);
  });

  it('should filter questions by difficulty', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions?difficulty=basic');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.questions).toHaveLength(1);
    expect(data.questions[0].difficulty).toBe(DifficultyLevel.BASIC);
    expect(mockStorage.getQuestionsByFilter).toHaveBeenCalledWith(undefined, 'basic');
  });

  it('should filter questions by both topic and difficulty', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions?topic=airspace&difficulty=advanced');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.questions).toHaveLength(1);
    expect(data.questions[0].topic).toBe(QuizTopic.AIRSPACE);
    expect(data.questions[0].difficulty).toBe(DifficultyLevel.ADVANCED);
    expect(mockStorage.getQuestionsByFilter).toHaveBeenCalledWith('airspace', 'advanced');
  });

  it('should handle pagination correctly', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions?page=2&limit=2');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.questions).toHaveLength(1); // Only 1 question on page 2 with limit 2
    expect(data.pagination.page).toBe(2);
    expect(data.pagination.limit).toBe(2);
    expect(data.pagination.total).toBe(3);
    expect(data.pagination.totalPages).toBe(2);
    expect(data.pagination.hasNext).toBe(false);
    expect(data.pagination.hasPrev).toBe(true);
  });

  it('should enforce maximum limit of 50', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions?limit=100');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.pagination.limit).toBe(50);
  });

  it('should return 400 for invalid page number', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions?page=0');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Page number must be greater than 0');
  });

  it('should return 400 for invalid limit', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions?limit=0');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Limit must be greater than 0');
  });

  it('should return 400 for invalid topic', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions?topic=invalid_topic');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain('Invalid topic');
  });

  it('should return 400 for invalid difficulty', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions?difficulty=invalid_difficulty');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain('Invalid difficulty');
  });

  it('should randomize questions when random=true', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions?random=true');
    
    // Mock Math.random to return predictable values for testing
    const originalRandom = Math.random;
    Math.random = jest.fn()
      .mockReturnValueOnce(0.8)
      .mockReturnValueOnce(0.2)
      .mockReturnValueOnce(0.6);

    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.questions).toHaveLength(3);
    // Questions should be in different order due to randomization
    
    // Restore original Math.random
    Math.random = originalRandom;
  });

  it('should update usage count for returned questions', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions?limit=2');
    await GET(request);

    expect(mockStorage.storeQuestions).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'test_question_1',
          metadata: expect.objectContaining({
            usageCount: 6, // Original 5 + 1
          }),
        }),
        expect.objectContaining({
          id: 'test_question_2',
          metadata: expect.objectContaining({
            usageCount: 4, // Original 3 + 1
          }),
        }),
      ])
    );
  });

  it('should include topic and difficulty counts in metadata', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.metadata.topics).toEqual({
      airspace: 2,
      altitude_limits: 0,
      weather: 0,
      safety: 1,
      operations: 0,
      equipment: 0,
      registration: 0,
      pilot_certification: 0,
    });
    expect(data.metadata.difficulties).toEqual({
      basic: 1,
      intermediate: 1,
      advanced: 1,
    });
  });

  it('should handle storage errors gracefully', async () => {
    mockStorage.getQuestions.mockImplementation(() => {
      throw new Error('Storage error');
    });

    const request = new NextRequest('http://localhost:3000/api/questions');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe('Internal server error while retrieving questions');
    expect(data.details).toBe('Storage error');
  });

  it('should set appropriate cache headers', async () => {
    const request = new NextRequest('http://localhost:3000/api/questions');
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=300');
  });
});