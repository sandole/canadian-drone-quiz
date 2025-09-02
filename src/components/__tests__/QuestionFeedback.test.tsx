import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { QuestionFeedback, FeedbackType, useQuestionFeedback } from '../QuestionFeedback';
import { Question, QuizTopic, DifficultyLevel } from '@/types';

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

// Mock question data
const mockQuestion: Question = {
  id: 'test-question-1',
  topic: QuizTopic.AIRSPACE,
  difficulty: DifficultyLevel.BASIC,
  question: 'What is the maximum altitude for drone operations?',
  choices: ['100 feet', '200 feet', '300 feet', '400 feet'],
  correct: 3,
  explanation: 'The maximum altitude is 400 feet above ground level.',
  regulation: 'CAR 901.40',
  sourceChunkId: 'chunk-1',
  metadata: {
    createdAt: new Date(),
    lastValidated: new Date(),
    accuracyScore: 0.9,
    usageCount: 5,
    userFeedback: [4, 5, 3],
  },
};

describe('QuestionFeedback', () => {
  const mockOnFeedbackSubmit = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
  });

  describe('Compact Mode', () => {
    it('renders thumbs up/down buttons in compact mode', () => {
      render(
        <QuestionFeedback
          question={mockQuestion}
          onFeedbackSubmit={mockOnFeedbackSubmit}
          compact={true}
        />
      );

      expect(screen.getByText('Was this question helpful?')).toBeInTheDocument();
      expect(screen.getByTitle('Helpful')).toBeInTheDocument();
      expect(screen.getByTitle('Not helpful')).toBeInTheDocument();
    });

    it('submits positive feedback when thumbs up is clicked', async () => {
      render(
        <QuestionFeedback
          question={mockQuestion}
          onFeedbackSubmit={mockOnFeedbackSubmit}
          compact={true}
        />
      );

      fireEvent.click(screen.getByTitle('Helpful'));

      await waitFor(() => {
        expect(mockOnFeedbackSubmit).toHaveBeenCalledWith({
          questionId: 'test-question-1',
          type: FeedbackType.HELPFUL,
          rating: 4,
          timestamp: expect.any(Date),
        });
      });
    });

    it('submits negative feedback when thumbs down is clicked', async () => {
      render(
        <QuestionFeedback
          question={mockQuestion}
          onFeedbackSubmit={mockOnFeedbackSubmit}
          compact={true}
        />
      );

      fireEvent.click(screen.getByTitle('Not helpful'));

      await waitFor(() => {
        expect(mockOnFeedbackSubmit).toHaveBeenCalledWith({
          questionId: 'test-question-1',
          type: FeedbackType.NOT_HELPFUL,
          rating: 2,
          timestamp: expect.any(Date),
        });
      });
    });
  });

  describe('Full Mode', () => {
    it('renders quick feedback buttons in full mode', () => {
      render(
        <QuestionFeedback
          question={mockQuestion}
          onFeedbackSubmit={mockOnFeedbackSubmit}
          compact={false}
        />
      );

      expect(screen.getByText('How was this question?')).toBeInTheDocument();
      expect(screen.getByText('👍 Helpful')).toBeInTheDocument();
      expect(screen.getByText('😕 Unclear')).toBeInTheDocument();
      expect(screen.getByText('😴 Too Easy')).toBeInTheDocument();
      expect(screen.getByText('🤯 Too Hard')).toBeInTheDocument();
      expect(screen.getByText('❌ Incorrect')).toBeInTheDocument();
    });

    it('shows detailed feedback form when requested', () => {
      render(
        <QuestionFeedback
          question={mockQuestion}
          onFeedbackSubmit={mockOnFeedbackSubmit}
          compact={false}
        />
      );

      fireEvent.click(screen.getByText('Provide detailed feedback'));

      expect(screen.getByText('Detailed Feedback')).toBeInTheDocument();
      expect(screen.getByText('What\'s your main concern?')).toBeInTheDocument();
      expect(screen.getByText('Overall rating (1-5 stars)')).toBeInTheDocument();
    });

    it('submits detailed feedback with all fields', async () => {
      render(
        <QuestionFeedback
          question={mockQuestion}
          onFeedbackSubmit={mockOnFeedbackSubmit}
          compact={false}
        />
      );

      // Open detailed feedback form
      fireEvent.click(screen.getByText('Provide detailed feedback'));

      // Fill out form
      fireEvent.change(screen.getByRole('combobox'), {
        target: { value: FeedbackType.UNCLEAR },
      });

      // Click 4th star
      const stars = screen.getAllByText('⭐');
      fireEvent.click(stars[3]);

      // Add comment
      fireEvent.change(screen.getByPlaceholderText('Help us improve this question...'), {
        target: { value: 'The wording could be clearer' },
      });

      // Submit
      fireEvent.click(screen.getByText('Submit Feedback'));

      await waitFor(() => {
        expect(mockOnFeedbackSubmit).toHaveBeenCalledWith({
          questionId: 'test-question-1',
          type: FeedbackType.UNCLEAR,
          rating: 4,
          comment: 'The wording could be clearer',
          timestamp: expect.any(Date),
        });
      });
    });

    it('prevents submission without required fields', () => {
      render(
        <QuestionFeedback
          question={mockQuestion}
          onFeedbackSubmit={mockOnFeedbackSubmit}
          compact={false}
        />
      );

      fireEvent.click(screen.getByText('Provide detailed feedback'));

      const submitButton = screen.getByText('Submit Feedback');
      expect(submitButton).toBeDisabled();
    });

    it('cancels detailed feedback form', () => {
      render(
        <QuestionFeedback
          question={mockQuestion}
          onFeedbackSubmit={mockOnFeedbackSubmit}
          compact={false}
        />
      );

      fireEvent.click(screen.getByText('Provide detailed feedback'));
      expect(screen.getByText('Detailed Feedback')).toBeInTheDocument();

      fireEvent.click(screen.getByText('Cancel'));
      expect(screen.queryByText('Detailed Feedback')).not.toBeInTheDocument();
    });
  });

  describe('Already Submitted State', () => {
    it('shows thank you message when feedback already submitted', () => {
      mockLocalStorage.getItem.mockReturnValue(JSON.stringify({
        questionId: 'test-question-1',
        type: FeedbackType.HELPFUL,
        rating: 5,
      }));

      render(
        <QuestionFeedback
          question={mockQuestion}
          onFeedbackSubmit={mockOnFeedbackSubmit}
        />
      );

      expect(screen.getByText('✓ Thank you for your feedback!')).toBeInTheDocument();
    });

    it('prevents duplicate submissions', () => {
      mockLocalStorage.getItem.mockReturnValue(JSON.stringify({
        questionId: 'test-question-1',
        type: FeedbackType.HELPFUL,
        rating: 5,
      }));

      render(
        <QuestionFeedback
          question={mockQuestion}
          onFeedbackSubmit={mockOnFeedbackSubmit}
          compact={true}
        />
      );

      // Should not render feedback buttons
      expect(screen.queryByTitle('Helpful')).not.toBeInTheDocument();
    });
  });

  describe('Character Limit', () => {
    it('shows character count for comments', () => {
      render(
        <QuestionFeedback
          question={mockQuestion}
          onFeedbackSubmit={mockOnFeedbackSubmit}
          compact={false}
        />
      );

      fireEvent.click(screen.getByText('Provide detailed feedback'));

      const textarea = screen.getByPlaceholderText('Help us improve this question...');
      fireEvent.change(textarea, { target: { value: 'Test comment' } });

      expect(screen.getByText('12/500 characters')).toBeInTheDocument();
    });
  });
});

describe('useQuestionFeedback Hook', () => {
  const TestComponent = () => {
    const { submitFeedback, getFeedbackStats } = useQuestionFeedback();
    
    const handleSubmit = () => {
      submitFeedback({
        questionId: 'test-1',
        type: FeedbackType.HELPFUL,
        rating: 5,
        timestamp: new Date(),
      });
    };

    const stats = getFeedbackStats();

    return (
      <div>
        <button onClick={handleSubmit}>Submit</button>
        <div>Total: {stats.total}</div>
        <div>Average: {stats.averageRating}</div>
      </div>
    );
  };

  beforeEach(() => {
    mockLocalStorage.getItem.mockReturnValue('[]');
  });

  it('submits feedback and stores in localStorage', async () => {
    render(<TestComponent />);

    fireEvent.click(screen.getByText('Submit'));

    await waitFor(() => {
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
        'question_feedback',
        expect.stringContaining('test-1')
      );
    });
  });

  it('calculates feedback statistics', () => {
    const mockFeedback = [
      { questionId: '1', type: FeedbackType.HELPFUL, rating: 5, timestamp: new Date() },
      { questionId: '2', type: FeedbackType.UNCLEAR, rating: 3, timestamp: new Date() },
    ];
    
    mockLocalStorage.getItem.mockReturnValue(JSON.stringify(mockFeedback));

    render(<TestComponent />);

    expect(screen.getByText('Total: 2')).toBeInTheDocument();
    expect(screen.getByText('Average: 4')).toBeInTheDocument();
  });
});