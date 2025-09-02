import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QuizTopic, DifficultyLevel, Question } from '@/types';
import QuizInterface from '../QuizInterface';

// Mock fetch
global.fetch = jest.fn();

const mockQuestions: Question[] = [
  {
    id: 'test_question_01',
    topic: QuizTopic.AIRSPACE,
    difficulty: DifficultyLevel.BASIC,
    question: 'What is the maximum altitude for drone operations?',
    choices: ['100 feet', '400 feet', '500 feet', '1000 feet'],
    correct: 1,
    explanation: 'The maximum altitude is 400 feet AGL.',
    regulation: 'CAR 901.40',
    sourceChunkId: 'chunk_001',
    metadata: {
      createdAt: new Date('2024-01-01'),
      lastValidated: new Date('2024-01-15'),
      accuracyScore: 0.85,
      usageCount: 150,
      userFeedback: [4, 5, 4]
    }
  },
  {
    id: 'test_question_02',
    topic: QuizTopic.AIRSPACE,
    difficulty: DifficultyLevel.BASIC,
    question: 'What is required for controlled airspace?',
    choices: ['Nothing', 'Authorization', 'License', 'Registration'],
    correct: 1,
    explanation: 'Authorization is required for controlled airspace.',
    regulation: 'CAR 901.41',
    sourceChunkId: 'chunk_002',
    metadata: {
      createdAt: new Date('2024-01-01'),
      lastValidated: new Date('2024-01-15'),
      accuracyScore: 0.78,
      usageCount: 120,
      userFeedback: [3, 4, 5]
    }
  }
];

const mockQuestionsResponse = {
  questions: mockQuestions,
  metadata: {
    totalQuestions: 2,
    filteredCount: 2
  }
};

describe('QuizInterface', () => {
  const mockOnQuizComplete = jest.fn();
  const mockOnQuizExit = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    (fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => mockQuestionsResponse
    });
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('shows loading state initially', () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    expect(screen.getByText('Loading Quiz')).toBeInTheDocument();
    expect(screen.getByText(/Preparing your airspace quiz/)).toBeInTheDocument();
  });

  it('fetches questions and shows ready state', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('AIRSPACE Quiz')).toBeInTheDocument();
    });

    expect(fetch).toHaveBeenCalledWith(
      '/api/questions?topic=airspace&difficulty=basic&limit=10'
    );

    expect(screen.getByText('2')).toBeInTheDocument(); // Question count
    expect(screen.getByText('Questions')).toBeInTheDocument();
    expect(screen.getByText('Start Quiz')).toBeInTheDocument();
  });

  it('shows quiz instructions in ready state', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Quiz Instructions')).toBeInTheDocument();
    });

    expect(screen.getByText(/Read each question carefully/)).toBeInTheDocument();
    expect(screen.getByText(/You cannot change your answer/)).toBeInTheDocument();
  });

  it('starts quiz when start button is clicked', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Start Quiz')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Start Quiz'));

    await waitFor(() => {
      expect(screen.getByText('What is the maximum altitude for drone operations?')).toBeInTheDocument();
    });
  });

  it('displays progress bar during quiz', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Start Quiz')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Start Quiz'));

    await waitFor(() => {
      expect(screen.getByText('Question 1 of 2')).toBeInTheDocument();
      expect(screen.getByText('0 correct')).toBeInTheDocument();
    });
  });

  it('handles answer submission and shows feedback', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    // Start quiz
    await waitFor(() => {
      expect(screen.getByText('Start Quiz')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Start Quiz'));

    // Answer question
    await waitFor(() => {
      expect(screen.getByText('400 feet')).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByText('400 feet'));
    fireEvent.click(screen.getByText('Submit Answer'));

    // Should show feedback
    await waitFor(() => {
      expect(screen.getByText('Correct!')).toBeInTheDocument();
    });
  });

  it('auto-advances to next question after feedback timeout', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    // Start quiz and answer first question
    await waitFor(() => {
      expect(screen.getByText('Start Quiz')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Start Quiz'));

    await waitFor(() => {
      expect(screen.getByText('400 feet')).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByText('400 feet'));
    fireEvent.click(screen.getByText('Submit Answer'));

    // Wait for feedback
    await waitFor(() => {
      expect(screen.getByText('Correct!')).toBeInTheDocument();
    });

    // Fast-forward timer to auto-advance
    jest.advanceTimersByTime(3000);

    await waitFor(() => {
      expect(screen.getByText('What is required for controlled airspace?')).toBeInTheDocument();
      expect(screen.getByText('Question 2 of 2')).toBeInTheDocument();
    });
  });

  it('allows manual skip of feedback', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    // Start quiz and answer first question
    await waitFor(() => {
      expect(screen.getByText('Start Quiz')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Start Quiz'));

    await waitFor(() => {
      expect(screen.getByText('400 feet')).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByText('400 feet'));
    fireEvent.click(screen.getByText('Submit Answer'));

    // Wait for feedback and skip
    await waitFor(() => {
      expect(screen.getByText('Continue to Next Question →')).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByText('Continue to Next Question →'));

    await waitFor(() => {
      expect(screen.getByText('What is required for controlled airspace?')).toBeInTheDocument();
    });
  });

  it('completes quiz and shows results', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    // Start quiz
    await waitFor(() => {
      expect(screen.getByText('Start Quiz')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Start Quiz'));

    // Answer first question correctly
    await waitFor(() => {
      expect(screen.getByText('400 feet')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('400 feet'));
    fireEvent.click(screen.getByText('Submit Answer'));

    // Skip to next question
    await waitFor(() => {
      expect(screen.getByText('Continue to Next Question →')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Continue to Next Question →'));

    // Answer second question correctly
    await waitFor(() => {
      expect(screen.getByText('Authorization')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Authorization'));
    fireEvent.click(screen.getByText('Submit Answer'));

    // Skip feedback to complete quiz
    await waitFor(() => {
      expect(screen.getByText('Continue to Next Question →')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Continue to Next Question →'));

    // Should show completion screen
    await waitFor(() => {
      expect(screen.getByText('Quiz Completed!')).toBeInTheDocument();
      expect(screen.getByText('100%')).toBeInTheDocument(); // Perfect score
      expect(screen.getByText('2')).toBeInTheDocument(); // Correct answers
    });

    expect(mockOnQuizComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        score: 100,
        progress: expect.objectContaining({
          correctAnswers: 2,
          incorrectAnswers: 0
        })
      })
    );
  });

  it('shows failing result for low score', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    // Start quiz
    await waitFor(() => {
      expect(screen.getByText('Start Quiz')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Start Quiz'));

    // Answer first question incorrectly
    await waitFor(() => {
      expect(screen.getByText('100 feet')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('100 feet'));
    fireEvent.click(screen.getByText('Submit Answer'));

    // Skip to next question
    await waitFor(() => {
      expect(screen.getByText('Continue to Next Question →')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Continue to Next Question →'));

    // Answer second question incorrectly
    await waitFor(() => {
      expect(screen.getByText('Nothing')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Nothing'));
    fireEvent.click(screen.getByText('Submit Answer'));

    // Complete quiz
    await waitFor(() => {
      expect(screen.getByText('Continue to Next Question →')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Continue to Next Question →'));

    // Should show completion with failing message
    await waitFor(() => {
      expect(screen.getByText('Quiz Complete')).toBeInTheDocument();
      expect(screen.getByText('Keep studying and try again!')).toBeInTheDocument();
      expect(screen.getByText('0%')).toBeInTheDocument(); // Zero score
    });
  });

  it('handles quiz exit from ready state', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Back to Topics')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Back to Topics'));
    expect(mockOnQuizExit).toHaveBeenCalled();
  });

  it('handles quiz exit during quiz', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    // Start quiz
    await waitFor(() => {
      expect(screen.getByText('Start Quiz')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Start Quiz'));

    // Exit during quiz
    await waitFor(() => {
      expect(screen.getByText('Exit Quiz')).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByText('Exit Quiz'));
    expect(mockOnQuizExit).toHaveBeenCalled();
  });

  it('handles API error gracefully', async () => {
    (fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Quiz Error')).toBeInTheDocument();
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  it('handles empty questions response', async () => {
    (fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ questions: [] })
    });

    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('No questions available for this topic and difficulty')).toBeInTheDocument();
    });
  });

  it('respects maxQuestions parameter', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
        maxQuestions={5}
      />
    );

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        '/api/questions?topic=airspace&difficulty=basic&limit=5'
      );
    });
  });

  it('updates progress correctly during quiz', async () => {
    render(
      <QuizInterface
        topic={QuizTopic.AIRSPACE}
        difficulty={DifficultyLevel.BASIC}
        onQuizComplete={mockOnQuizComplete}
        onQuizExit={mockOnQuizExit}
      />
    );

    // Start quiz
    await waitFor(() => {
      expect(screen.getByText('Start Quiz')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Start Quiz'));

    // Answer first question correctly
    await waitFor(() => {
      expect(screen.getByText('400 feet')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('400 feet'));
    fireEvent.click(screen.getByText('Submit Answer'));

    // Skip to next question
    await waitFor(() => {
      expect(screen.getByText('Continue to Next Question →')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Continue to Next Question →'));

    // Should show updated progress
    await waitFor(() => {
      expect(screen.getByText('Question 2 of 2')).toBeInTheDocument();
      expect(screen.getByText('1 correct')).toBeInTheDocument();
    });
  });
});