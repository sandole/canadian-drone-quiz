import { POST } from '../route';
import { NextRequest } from 'next/server';
import { storage } from '@/lib/storage';
import { Question, QuizSession, QuizTopic, DifficultyLevel } from '@/types';

// Mock the storage module
jest.mock('@/lib/storage', () => ({
  storage: {
    getQuestions: jest.fn(),
    storeQuestions: jest.fn(),
    getQuizSessionById: jest.fn(),
    storeQuizSession: jest.fn(),
  },
}));

const mockStorage = storage as jest.Mocked<typeof storage>;

// Sample test question
const sampleQuestion: Question = {
  id: 'test_question_1',
  topic: QuizTopic.ALTITUDE_LIMITS,
  difficulty: DifficultyLevel.BASIC,
  question: 'What is the maximum altitude for recreational drone flights?',
  choices: ['100 feet', '200 feet', '400 feet', '500 feet'],
  correct: 2, // 400 feet
  explanation: 'According to CAR 901.40, recreational drones must not exceed 400 feet above ground level.',
  regulation: 'CAR 901.40',
  sourceChunkId: 'chunk_1',
  metadata: {
    createdAt: new Date('2024-01-01'),
    lastValidated: new Date('2024-01-01'),
    accuracyScore: 0.8,
    usageCount: 10,
    userFeedback: [4, 5, 4],
  },
};

// Sample quiz session
const sampleSession: QuizSession = {
  sessionId: 'test_session_1',
  topic: QuizTopic.ALTITUDE_LIMITS,
  difficulty: DifficultyLevel.BASIC,
  questions: [sampleQuestion],
  answers: [],
  startTime: new Date('2024-01-01T10:00:00Z'),
  score: 0,
  progress: {
    currentQuestionIndex: 0,
    totalQuestions: 1,
    correctAnswers: 0,
    incorrectAnswers: 0,
    timeElapsed: 0,
    completionPercentage: 0,
  },
};

describe('/api/validate POST endpoint', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Deep clone sample question to prevent mutation between tests
    const freshQuestion = JSON.parse(JSON.stringify(sampleQuestion));
    freshQuestion.metadata.createdAt = new Date(freshQuestion.metadata.createdAt);
    freshQuestion.metadata.lastValidated = new Date(freshQuestion.metadata.lastValidated);
    
    // Deep clone sample session to prevent mutation between tests
    const freshSession = JSON.parse(JSON.stringify(sampleSession));
    freshSession.questions = [freshQuestion];
    freshSession.startTime = new Date(freshSession.startTime);
    
    mockStorage.getQuestions.mockReturnValue([freshQuestion]);
    mockStorage.storeQuestions.mockReturnValue(true);
    mockStorage.getQuizSessionById.mockReturnValue(freshSession);
    mockStorage.storeQuizSession.mockReturnValue(true);
  });

  const createRequest = (body: any) => {
    return new NextRequest('http://localhost:3000/api/validate', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: {
        'Content-Type': 'application/json',
      },
    });
  };

  it('should validate correct answer successfully', async () => {
    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 2, // Correct answer
      timeSpent: 15,
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.feedback.isCorrect).toBe(true);
    expect(data.feedback.correctChoice).toBe(2);
    expect(data.feedback.selectedChoice).toBe(2);
    expect(data.feedback.explanation).toContain('Correct!');
    expect(data.feedback.regulation).toBe('CAR 901.40');
    expect(data.feedback.commonMistakes).toBeUndefined();
    expect(data.questionMetadata.usageCount).toBe(11); // Original 10 + 1
  });

  it('should validate incorrect answer with detailed feedback', async () => {
    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 0, // Incorrect answer (100 feet)
      timeSpent: 20,
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.feedback.isCorrect).toBe(false);
    expect(data.feedback.correctChoice).toBe(2);
    expect(data.feedback.selectedChoice).toBe(0);
    expect(data.feedback.explanation).toContain('You selected "100 feet", which is incorrect');
    expect(data.feedback.explanation).toContain('The correct answer is "400 feet"');
    expect(data.feedback.commonMistakes).toBeDefined();
    expect(data.feedback.commonMistakes).toContain('Confusing AGL (Above Ground Level) with MSL (Mean Sea Level)');
    expect(data.feedback.learningPoints).toBeDefined();
    expect(data.feedback.relatedRegulations).toContain('CAR 901.40');
  });

  it('should update session progress when sessionId provided', async () => {
    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 2,
      timeSpent: 15,
      sessionId: 'test_session_1',
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.sessionProgress).toBeDefined();
    expect(data.sessionProgress.totalAnswered).toBe(1);
    expect(data.sessionProgress.correctAnswers).toBe(1);
    expect(data.sessionProgress.accuracyPercentage).toBe(100);
    
    // Verify session was updated
    expect(mockStorage.storeQuizSession).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 'test_session_1',
        answers: expect.arrayContaining([
          expect.objectContaining({
            questionId: 'test_question_1',
            selectedChoice: 2,
            isCorrect: true,
          }),
        ]),
        progress: expect.objectContaining({
          currentQuestionIndex: 1,
          correctAnswers: 1,
          incorrectAnswers: 0,
          completionPercentage: 100,
        }),
      })
    );
  });

  it('should return 400 for missing questionId', async () => {
    const requestBody = {
      selectedChoice: 2,
      timeSpent: 15,
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Question ID is required and must be a non-empty string');
  });

  it('should return 400 for invalid selectedChoice', async () => {
    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 5, // Out of range (0-3)
      timeSpent: 15,
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Selected choice must be an integer between 0 and 3');
  });

  it('should return 400 for negative timeSpent', async () => {
    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 2,
      timeSpent: -5,
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Time spent must be a non-negative number');
  });

  it('should return 404 for non-existent question', async () => {
    mockStorage.getQuestions.mockReturnValue([]);

    const requestBody = {
      questionId: 'non_existent_question',
      selectedChoice: 2,
      timeSpent: 15,
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error).toBe('Question not found');
  });

  it('should handle non-existent session gracefully', async () => {
    mockStorage.getQuizSessionById.mockReturnValue(null);

    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 2,
      timeSpent: 15,
      sessionId: 'non_existent_session',
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.sessionProgress).toBeUndefined();
    // Should still validate the answer even if session doesn't exist
    expect(data.feedback.isCorrect).toBe(true);
  });

  it('should update question accuracy score correctly', async () => {
    // Mock question with initial accuracy of 0.8 (8/10 correct)
    const questionCopy = { ...sampleQuestion };
    mockStorage.getQuestions.mockReturnValue([questionCopy]);

    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 0, // Incorrect answer
      timeSpent: 15,
    };

    const request = createRequest(requestBody);
    await POST(request);

    // Verify the question was updated with new accuracy score
    const calls = mockStorage.storeQuestions.mock.calls;
    expect(calls).toHaveLength(1);
    const updatedQuestions = calls[0][0];
    expect(updatedQuestions).toHaveLength(1);
    
    const updatedQuestion = updatedQuestions[0];
    expect(updatedQuestion.id).toBe('test_question_1');
    expect(updatedQuestion.metadata.usageCount).toBe(11); // 10 + 1
    expect(updatedQuestion.metadata.accuracyScore).toBeCloseTo(0.727, 2); // 8/11 ≈ 0.727
    expect(updatedQuestion.metadata.lastValidated).toBeInstanceOf(Date);
  });

  it('should provide topic-specific learning points', async () => {
    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 0, // Incorrect answer
      timeSpent: 15,
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.feedback.learningPoints).toContain('Maximum altitude is measured above ground level (AGL), not sea level');
    expect(data.feedback.learningPoints).toContain('Altitude limits may vary based on proximity to airports');
  });

  it('should include related regulations', async () => {
    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 2,
      timeSpent: 15,
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.feedback.relatedRegulations).toContain('CAR 901.40');
    expect(data.feedback.relatedRegulations).toContain('CAR 901.41');
  });

  it('should handle storage errors gracefully', async () => {
    mockStorage.storeQuestions.mockImplementation(() => {
      throw new Error('Storage error');
    });

    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 2,
      timeSpent: 15,
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe('Internal server error during answer validation');
  });

  it('should handle invalid JSON in request body', async () => {
    const request = new NextRequest('http://localhost:3000/api/validate', {
      method: 'POST',
      body: 'invalid json',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Invalid JSON in request body');
  });

  it('should set no-cache headers', async () => {
    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 2,
      timeSpent: 15,
    };

    const request = createRequest(requestBody);
    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-cache');
  });

  it('should handle session update errors gracefully', async () => {
    mockStorage.storeQuizSession.mockImplementation(() => {
      throw new Error('Session storage error');
    });

    const requestBody = {
      questionId: 'test_question_1',
      selectedChoice: 2,
      timeSpent: 15,
      sessionId: 'test_session_1',
    };

    const request = createRequest(requestBody);
    const response = await POST(request);
    const data = await response.json();

    // Should still succeed even if session update fails
    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.feedback.isCorrect).toBe(true);
    expect(data.sessionProgress).toBeUndefined();
  });
});