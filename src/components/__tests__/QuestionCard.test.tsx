import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QuizTopic, DifficultyLevel, Question } from '@/types';
import QuestionCard from '../QuestionCard';

const mockQuestion: Question = {
  id: 'test_question_01',
  topic: QuizTopic.AIRSPACE,
  difficulty: DifficultyLevel.BASIC,
  question: 'What is the maximum altitude for drone operations in uncontrolled airspace?',
  choices: [
    '100 feet AGL',
    '400 feet AGL',
    '500 feet AGL',
    '1000 feet AGL'
  ],
  correct: 1,
  explanation: 'The maximum altitude for drone operations in uncontrolled airspace is 400 feet above ground level (AGL) as specified in Canadian Aviation Regulations.',
  regulation: 'CAR 901.40',
  sourceChunkId: 'chunk_001',
  metadata: {
    createdAt: new Date('2024-01-01'),
    lastValidated: new Date('2024-01-15'),
    accuracyScore: 0.85,
    usageCount: 150,
    userFeedback: [4, 5, 4, 5, 3]
  }
};

describe('QuestionCard', () => {
  const mockOnAnswerSubmit = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders question content correctly', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
      />
    );

    expect(screen.getByText(mockQuestion.question)).toBeInTheDocument();
    expect(screen.getByText('AIRSPACE')).toBeInTheDocument();
    expect(screen.getByText('BASIC')).toBeInTheDocument();
    
    // Check all choices are rendered
    mockQuestion.choices.forEach(choice => {
      expect(screen.getByText(choice)).toBeInTheDocument();
    });
  });

  it('displays question number and total when provided', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
        questionNumber={5}
        totalQuestions={10}
      />
    );

    expect(screen.getByText('Question 5 of 10')).toBeInTheDocument();
  });

  it('allows choice selection', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
      />
    );

    const choiceButton = screen.getByText('400 feet AGL').closest('button');
    fireEvent.click(choiceButton!);

    // Should show selected state
    expect(choiceButton).toHaveClass('border-blue-500', 'bg-blue-50');
  });

  it('enables submit button when choice is selected', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
      />
    );

    const submitButton = screen.getByText('Submit Answer');
    expect(submitButton).toBeDisabled();

    // Select a choice
    fireEvent.click(screen.getByText('400 feet AGL'));

    expect(submitButton).not.toBeDisabled();
  });

  it('calls onAnswerSubmit with correct parameters', async () => {
    const startTime = Date.now();
    
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
      />
    );

    // Select choice and submit
    fireEvent.click(screen.getByText('400 feet AGL'));
    fireEvent.click(screen.getByText('Submit Answer'));

    await waitFor(() => {
      expect(mockOnAnswerSubmit).toHaveBeenCalledWith(
        1, // selectedChoice
        expect.any(Number) // timeSpent
      );
    });

    // Verify time spent is reasonable
    const [selectedChoice, timeSpent] = mockOnAnswerSubmit.mock.calls[0];
    expect(selectedChoice).toBe(1);
    expect(timeSpent).toBeGreaterThan(0);
    expect(timeSpent).toBeLessThan(5000); // Should be less than 5 seconds for test
  });

  it('shows feedback when showFeedback is true', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
        showFeedback={true}
        selectedChoice={1}
        isCorrect={true}
      />
    );

    expect(screen.getByText('Correct!')).toBeInTheDocument();
    expect(screen.getByText('Great job! You got it right.')).toBeInTheDocument();
    expect(screen.getByText('Explanation')).toBeInTheDocument();
    expect(screen.getByText(mockQuestion.explanation)).toBeInTheDocument();
  });

  it('shows correct feedback for wrong answer', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
        showFeedback={true}
        selectedChoice={0}
        isCorrect={false}
      />
    );

    expect(screen.getByText('Incorrect')).toBeInTheDocument();
    expect(screen.getByText('The correct answer is B.')).toBeInTheDocument();
  });

  it('displays regulation reference in feedback', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
        showFeedback={true}
        selectedChoice={1}
        isCorrect={true}
      />
    );

    expect(screen.getByText('Regulation Reference')).toBeInTheDocument();
    expect(screen.getByText('CAR 901.40')).toBeInTheDocument();
  });

  it('shows correct choice styling in feedback mode', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
        showFeedback={true}
        selectedChoice={0}
        isCorrect={false}
      />
    );

    // Correct choice (index 1) should have green styling
    const correctChoice = screen.getByText('400 feet AGL').closest('button');
    expect(correctChoice).toHaveClass('border-green-500', 'bg-green-50');

    // Selected wrong choice (index 0) should have red styling
    const wrongChoice = screen.getByText('100 feet AGL').closest('button');
    expect(wrongChoice).toHaveClass('border-red-500', 'bg-red-50');
  });

  it('shows correct icons for choices in feedback mode', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
        showFeedback={true}
        selectedChoice={0}
        isCorrect={false}
      />
    );

    // Should show checkmark for correct answer
    expect(screen.getByText('✅')).toBeInTheDocument();
    // Should show X for wrong selected answer
    expect(screen.getByText('❌')).toBeInTheDocument();
  });

  it('disables interaction when disabled prop is true', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
        disabled={true}
      />
    );

    const choiceButton = screen.getByText('400 feet AGL').closest('button');
    const submitButton = screen.getByText('Submit Answer');

    expect(choiceButton).toBeDisabled();
    expect(submitButton).toBeDisabled();
  });

  it('prevents multiple submissions', async () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
      />
    );

    // Select and submit
    fireEvent.click(screen.getByText('400 feet AGL'));
    fireEvent.click(screen.getByText('Submit Answer'));

    await waitFor(() => {
      expect(screen.getByText('Submitted')).toBeInTheDocument();
    });

    // Try to submit again - should not call onAnswerSubmit again
    fireEvent.click(screen.getByText('Submitted'));
    expect(mockOnAnswerSubmit).toHaveBeenCalledTimes(1);
  });

  it('resets state when question changes', () => {
    const { rerender } = render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
      />
    );

    // Select a choice
    fireEvent.click(screen.getByText('400 feet AGL'));
    
    const choiceButton = screen.getByText('400 feet AGL').closest('button');
    expect(choiceButton).toHaveClass('border-blue-500');

    // Change question
    const newQuestion = { ...mockQuestion, id: 'new_question_01' };
    rerender(
      <QuestionCard
        question={newQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
      />
    );

    // Selection should be reset
    const newChoiceButton = screen.getByText('400 feet AGL').closest('button');
    expect(newChoiceButton).not.toHaveClass('border-blue-500');
  });

  it('is mobile-friendly with touch interactions', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
      />
    );

    const choiceButton = screen.getByText('400 feet AGL').closest('button');
    expect(choiceButton).toHaveClass('active:scale-[0.98]');

    const submitButton = screen.getByText('Submit Answer');
    expect(submitButton).toHaveClass('active:scale-95');
  });

  it('shows choice labels (A, B, C, D)', () => {
    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
      />
    );

    expect(screen.getByText('A.')).toBeInTheDocument();
    expect(screen.getByText('B.')).toBeInTheDocument();
    expect(screen.getByText('C.')).toBeInTheDocument();
    expect(screen.getByText('D.')).toBeInTheDocument();
  });

  it('handles long question text and choices properly', () => {
    const longQuestion = {
      ...mockQuestion,
      question: 'This is a very long question that should wrap properly on mobile devices and maintain readability across different screen sizes while providing clear context for the user to understand what is being asked.',
      choices: [
        'This is a very long choice option that should wrap properly and maintain readability',
        'Another long choice that tests the responsive design capabilities',
        'A third option with substantial text content',
        'The final choice with extended explanatory text'
      ]
    };

    render(
      <QuestionCard
        question={longQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
      />
    );

    expect(screen.getByText(longQuestion.question)).toBeInTheDocument();
    longQuestion.choices.forEach(choice => {
      expect(screen.getByText(choice)).toBeInTheDocument();
    });
  });

  it('shows development metadata in development mode', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    render(
      <QuestionCard
        question={mockQuestion}
        onAnswerSubmit={mockOnAnswerSubmit}
        showFeedback={true}
        selectedChoice={1}
        isCorrect={true}
      />
    );

    expect(screen.getByText('Question Metadata (Dev Only)')).toBeInTheDocument();

    process.env.NODE_ENV = originalEnv;
  });
});