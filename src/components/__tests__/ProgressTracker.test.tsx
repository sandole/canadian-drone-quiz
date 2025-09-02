import { render, screen, waitFor } from '@testing-library/react';
import { QuizTopic, DifficultyLevel, QuizSession } from '@/types';
import ProgressTracker from '../ProgressTracker';

// Mock useStorage hook
const mockGetItem = jest.fn();
const mockSetItem = jest.fn();

jest.mock('@/hooks/useStorage', () => ({
  useStorage: () => ({
    getItem: mockGetItem,
    setItem: mockSetItem
  })
}));

const mockPerformanceHistory = [
  {
    sessionId: 'session_1',
    topic: QuizTopic.AIRSPACE,
    difficulty: DifficultyLevel.BASIC,
    score: 80,
    correctAnswers: 8,
    totalQuestions: 10,
    timeElapsed: 300000, // 5 minutes
    completedAt: new Date('2024-01-01')
  },
  {
    sessionId: 'session_2',
    topic: QuizTopic.AIRSPACE,
    difficulty: DifficultyLevel.INTERMEDIATE,
    score: 90,
    correctAnswers: 9,
    totalQuestions: 10,
    timeElapsed: 400000, // 6.67 minutes
    completedAt: new Date('2024-01-02')
  },
  {
    sessionId: 'session_3',
    topic: QuizTopic.SAFETY,
    difficulty: DifficultyLevel.BASIC,
    score: 100,
    correctAnswers: 10,
    totalQuestions: 10,
    timeElapsed: 250000, // 4.17 minutes
    completedAt: new Date('2024-01-03')
  }
];

const mockAchievements = [
  {
    id: 'first_quiz',
    title: 'Getting Started',
    description: 'Complete your first quiz',
    icon: '🎯',
    unlocked: true,
    unlockedAt: new Date('2024-01-01')
  },
  {
    id: 'perfect_score',
    title: 'Perfect Score',
    description: 'Score 100% on any quiz',
    icon: '🏆',
    unlocked: true,
    unlockedAt: new Date('2024-01-03')
  }
];

const mockCurrentSession: QuizSession = {
  sessionId: 'current_session',
  topic: QuizTopic.OPERATIONS,
  difficulty: DifficultyLevel.INTERMEDIATE,
  questions: [],
  answers: [],
  startTime: new Date(),
  score: 0,
  progress: {
    currentQuestionIndex: 3,
    totalQuestions: 10,
    correctAnswers: 2,
    incorrectAnswers: 1,
    timeElapsed: 180000,
    completionPercentage: 30
  }
};

describe('ProgressTracker', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetItem.mockImplementation((key: string) => {
      if (key === 'quiz_performance_history') return mockPerformanceHistory;
      if (key === 'quiz_achievements') return mockAchievements;
      return null;
    });
  });

  it('renders loading state initially', () => {
    render(<ProgressTracker />);
    
    expect(document.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('displays overall statistics correctly', async () => {
    render(<ProgressTracker />);

    await waitFor(() => {
      expect(screen.getByText('Your Progress')).toBeInTheDocument();
    });

    // Check overall stats
    expect(screen.getByText('3')).toBeInTheDocument(); // Total quizzes
    expect(screen.getByText('90%')).toBeInTheDocument(); // Average score (80+90+100)/3 = 90
    expect(screen.getByText('2')).toBeInTheDocument(); // Unlocked achievements
  });

  it('shows current session progress when provided', async () => {
    render(<ProgressTracker currentSession={mockCurrentSession} />);

    await waitFor(() => {
      expect(screen.getByText('Current Session')).toBeInTheDocument();
    });

    expect(screen.getByText('4')).toBeInTheDocument(); // Current question (index 3 + 1)
    expect(screen.getByText('2')).toBeInTheDocument(); // Correct answers
    expect(screen.getByText('30%')).toBeInTheDocument(); // Completion percentage
  });

  it('displays performance trend correctly', async () => {
    render(<ProgressTracker />);

    await waitFor(() => {
      expect(screen.getByText('Recent Performance')).toBeInTheDocument();
    });

    // Should show improving trend (scores: 80, 90, 100)
    expect(screen.getByText('Improving')).toBeInTheDocument();
    expect(screen.getByText('📈')).toBeInTheDocument();
  });

  it('shows topic performance in detailed view', async () => {
    render(<ProgressTracker showDetailed={true} />);

    await waitFor(() => {
      expect(screen.getByText('Topic Performance')).toBeInTheDocument();
    });

    expect(screen.getByText('Airspace')).toBeInTheDocument();
    expect(screen.getByText('Safety')).toBeInTheDocument();
  });

  it('displays achievements correctly', async () => {
    render(<ProgressTracker />);

    await waitFor(() => {
      expect(screen.getByText('Achievements')).toBeInTheDocument();
    });

    expect(screen.getByText('Getting Started')).toBeInTheDocument();
    expect(screen.getByText('Perfect Score')).toBeInTheDocument();
    expect(screen.getByText('🎯')).toBeInTheDocument();
    expect(screen.getByText('🏆')).toBeInTheDocument();
  });

  it('shows empty state when no history exists', async () => {
    mockGetItem.mockReturnValue([]);

    render(<ProgressTracker />);

    await waitFor(() => {
      expect(screen.getByText('Start Your Learning Journey')).toBeInTheDocument();
    });

    expect(screen.getByText('Complete your first quiz to start tracking')).toBeInTheDocument();
  });

  it('saves completed session to history', async () => {
    const completedSession: QuizSession = {
      ...mockCurrentSession,
      endTime: new Date(),
      score: 80,
      progress: {
        ...mockCurrentSession.progress,
        completionPercentage: 100
      }
    };

    render(<ProgressTracker currentSession={completedSession} />);

    await waitFor(() => {
      expect(mockSetItem).toHaveBeenCalledWith(
        'quiz_performance_history',
        expect.arrayContaining([
          expect.objectContaining({
            sessionId: completedSession.sessionId,
            score: 80
          })
        ])
      );
    });
  });

  it('calculates topic statistics correctly', async () => {
    render(<ProgressTracker showDetailed={true} />);

    await waitFor(() => {
      expect(screen.getByText('Topic Performance')).toBeInTheDocument();
    });

    // Airspace topic should show 2 attempts with average of 85% ((80+90)/2)
    const airspaceSection = screen.getByText('Airspace').closest('div');
    expect(airspaceSection).toHaveTextContent('2 attempts');
    expect(airspaceSection).toHaveTextContent('Best: 90%');
  });

  it('updates achievements based on performance', async () => {
    // Mock empty achievements initially
    mockGetItem.mockImplementation((key: string) => {
      if (key === 'quiz_performance_history') return mockPerformanceHistory;
      if (key === 'quiz_achievements') return [];
      return null;
    });

    render(<ProgressTracker />);

    await waitFor(() => {
      expect(mockSetItem).toHaveBeenCalledWith(
        'quiz_achievements',
        expect.arrayContaining([
          expect.objectContaining({
            id: 'first_quiz',
            unlocked: true
          }),
          expect.objectContaining({
            id: 'perfect_score',
            unlocked: true
          })
        ])
      );
    });
  });

  it('handles different performance trends', async () => {
    // Mock declining performance
    const decliningHistory = [
      { ...mockPerformanceHistory[0], score: 100 },
      { ...mockPerformanceHistory[1], score: 80 },
      { ...mockPerformanceHistory[2], score: 60 }
    ];

    mockGetItem.mockImplementation((key: string) => {
      if (key === 'quiz_performance_history') return decliningHistory;
      if (key === 'quiz_achievements') return [];
      return null;
    });

    render(<ProgressTracker />);

    await waitFor(() => {
      expect(screen.getByText('Declining')).toBeInTheDocument();
      expect(screen.getByText('📉')).toBeInTheDocument();
    });
  });

  it('shows stable trend for consistent performance', async () => {
    // Mock stable performance
    const stableHistory = [
      { ...mockPerformanceHistory[0], score: 80 },
      { ...mockPerformanceHistory[1], score: 82 },
      { ...mockPerformanceHistory[2], score: 78 }
    ];

    mockGetItem.mockImplementation((key: string) => {
      if (key === 'quiz_performance_history') return stableHistory;
      if (key === 'quiz_achievements') return [];
      return null;
    });

    render(<ProgressTracker />);

    await waitFor(() => {
      expect(screen.getByText('Stable')).toBeInTheDocument();
      expect(screen.getByText('➡️')).toBeInTheDocument();
    });
  });

  it('calculates accuracy percentage correctly', async () => {
    render(<ProgressTracker />);

    await waitFor(() => {
      // Total correct: 8+9+10 = 27, Total questions: 10+10+10 = 30
      // Accuracy: 27/30 = 90%
      expect(screen.getByText('90%')).toBeInTheDocument();
    });
  });

  it('applies custom className', () => {
    render(<ProgressTracker className="custom-class" />);
    
    const container = document.querySelector('.custom-class');
    expect(container).toBeInTheDocument();
  });

  it('limits displayed items in non-detailed view', async () => {
    render(<ProgressTracker showDetailed={false} />);

    await waitFor(() => {
      // Should show limited achievements (4 max in non-detailed view)
      const achievementElements = screen.getAllByText(/Getting Started|Perfect Score/);
      expect(achievementElements.length).toBeLessThanOrEqual(4);
    });
  });

  it('shows more items in detailed view', async () => {
    render(<ProgressTracker showDetailed={true} />);

    await waitFor(() => {
      expect(screen.getByText('Topic Performance')).toBeInTheDocument();
    });

    // Detailed view should show topic performance section
    expect(screen.getByText('Topic Performance')).toBeInTheDocument();
  });

  it('handles localStorage errors gracefully', async () => {
    mockGetItem.mockImplementation(() => {
      throw new Error('Storage error');
    });

    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    render(<ProgressTracker />);

    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith('Error loading performance data:', expect.any(Error));
    });

    consoleSpy.mockRestore();
  });

  it('formats topic names correctly', async () => {
    render(<ProgressTracker showDetailed={true} />);

    await waitFor(() => {
      // Should convert AIRSPACE to "Airspace" and PILOT_CERTIFICATION to "Pilot Certification"
      expect(screen.getByText('Airspace')).toBeInTheDocument();
    });
  });

  it('shows improvement indicators for topics', async () => {
    // Mock history with improvement - create scenario where last 3 sessions avg 85, first is 60
    const improvementHistory = [
      { 
        sessionId: 'session_1',
        topic: QuizTopic.AIRSPACE,
        difficulty: DifficultyLevel.BASIC,
        score: 60,
        correctAnswers: 6,
        totalQuestions: 10,
        timeElapsed: 300000,
        completedAt: new Date('2024-01-01') 
      },
      { 
        sessionId: 'session_2',
        topic: QuizTopic.AIRSPACE,
        difficulty: DifficultyLevel.BASIC,
        score: 80,
        correctAnswers: 8,
        totalQuestions: 10,
        timeElapsed: 300000,
        completedAt: new Date('2024-01-02') 
      },
      { 
        sessionId: 'session_3',
        topic: QuizTopic.AIRSPACE,
        difficulty: DifficultyLevel.BASIC,
        score: 85,
        correctAnswers: 8,
        totalQuestions: 10,
        timeElapsed: 300000,
        completedAt: new Date('2024-01-03') 
      },
      { 
        sessionId: 'session_4',
        topic: QuizTopic.AIRSPACE,
        difficulty: DifficultyLevel.BASIC,
        score: 90,
        correctAnswers: 9,
        totalQuestions: 10,
        timeElapsed: 300000,
        completedAt: new Date('2024-01-04') 
      }
    ];

    mockGetItem.mockImplementation((key: string) => {
      if (key === 'quiz_performance_history') return improvementHistory;
      if (key === 'quiz_achievements') return [];
      return null;
    });

    render(<ProgressTracker showDetailed={true} />);

    await waitFor(() => {
      // Should show positive improvement (the actual calculation shows +25% based on recent average - first score)
      expect(screen.getByText('+25%')).toBeInTheDocument();
    });
  });
});