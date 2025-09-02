import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QuizTopic, DifficultyLevel } from '@/types';
import TopicSelector from '../TopicSelector';

// Mock fetch
global.fetch = jest.fn();

const mockTopicsResponse = {
  topics: [
    {
      id: QuizTopic.AIRSPACE,
      name: 'Airspace Management',
      description: 'Understanding Canadian airspace classifications and restrictions.',
      learningObjectives: [
        'Identify different airspace classes',
        'Understand authorization requirements'
      ],
      questionCounts: {
        total: 15,
        byDifficulty: {
          [DifficultyLevel.BASIC]: 5,
          [DifficultyLevel.INTERMEDIATE]: 7,
          [DifficultyLevel.ADVANCED]: 3
        }
      },
      averageAccuracy: 0.85,
      estimatedStudyTime: 45,
      prerequisites: [],
      relatedRegulations: ['CAR 901.41', 'CAR 901.42']
    },
    {
      id: QuizTopic.SAFETY,
      name: 'Safety Procedures',
      description: 'Safety protocols and risk management.',
      learningObjectives: [
        'Develop safety procedures',
        'Conduct risk assessments'
      ],
      questionCounts: {
        total: 12,
        byDifficulty: {
          [DifficultyLevel.BASIC]: 4,
          [DifficultyLevel.INTERMEDIATE]: 5,
          [DifficultyLevel.ADVANCED]: 3
        }
      },
      averageAccuracy: 0.78,
      estimatedStudyTime: 50,
      prerequisites: [],
      relatedRegulations: ['CAR 901.73', 'CAR 901.75']
    }
  ],
  metadata: {
    totalTopics: 2,
    totalQuestions: 27,
    availableTopics: 2,
    lastUpdated: new Date()
  }
};

describe('TopicSelector', () => {
  const mockOnTopicSelect = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => mockTopicsResponse
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('renders loading state initially', () => {
    render(<TopicSelector onTopicSelect={mockOnTopicSelect} />);
    
    expect(screen.getByText('Select Quiz Topic')).toBeInTheDocument();
    // Check for loading skeleton
    expect(document.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('fetches and displays topics', async () => {
    render(<TopicSelector onTopicSelect={mockOnTopicSelect} />);

    await waitFor(() => {
      expect(screen.getByText('Airspace Management')).toBeInTheDocument();
      expect(screen.getByText('Safety Procedures')).toBeInTheDocument();
    });

    expect(fetch).toHaveBeenCalledWith('/api/topics?available_only=true');
  });

  it('displays topic information correctly', async () => {
    render(<TopicSelector onTopicSelect={mockOnTopicSelect} />);

    await waitFor(() => {
      expect(screen.getByText('Airspace Management')).toBeInTheDocument();
    });

    // Check question counts
    expect(screen.getByText('15 questions')).toBeInTheDocument();
    expect(screen.getByText('12 questions')).toBeInTheDocument();

    // Check descriptions
    expect(screen.getByText(/Understanding Canadian airspace classifications/)).toBeInTheDocument();
    expect(screen.getByText(/Safety protocols and risk management/)).toBeInTheDocument();
  });

  it('expands topic details when clicked', async () => {
    render(<TopicSelector onTopicSelect={mockOnTopicSelect} />);

    await waitFor(() => {
      expect(screen.getByText('Airspace Management')).toBeInTheDocument();
    });

    // Click to expand topic
    const topicElement = screen.getByText('Airspace Management');
    fireEvent.click(topicElement);

    await waitFor(() => {
      expect(screen.getByText('Study Time')).toBeInTheDocument();
    });
    
    expect(screen.getByText('45 minutes')).toBeInTheDocument();
    expect(screen.getByText('85.0%')).toBeInTheDocument();
  });

  it('displays difficulty levels with question counts', async () => {
    render(<TopicSelector onTopicSelect={mockOnTopicSelect} />);

    await waitFor(() => {
      expect(screen.getByText('Airspace Management')).toBeInTheDocument();
    });

    // Expand topic
    fireEvent.click(screen.getByText('Airspace Management'));

    await waitFor(() => {
      expect(screen.getByText('Basic')).toBeInTheDocument();
    });
    
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
    expect(screen.getByText('Advanced')).toBeInTheDocument();
    
    // Check question counts for each difficulty
    expect(screen.getByText('5 questions')).toBeInTheDocument();
    expect(screen.getByText('7 questions')).toBeInTheDocument();
    expect(screen.getByText('3 questions')).toBeInTheDocument();
  });

  it('calls onTopicSelect when difficulty is selected', async () => {
    render(<TopicSelector onTopicSelect={mockOnTopicSelect} />);

    await waitFor(() => {
      expect(screen.getByText('Airspace Management')).toBeInTheDocument();
    });

    // Expand topic
    fireEvent.click(screen.getByText('Airspace Management'));

    await waitFor(() => {
      expect(screen.getByText('Basic')).toBeInTheDocument();
    });

    // Click on Basic difficulty
    fireEvent.click(screen.getByText('Basic'));

    expect(mockOnTopicSelect).toHaveBeenCalledWith(
      QuizTopic.AIRSPACE,
      DifficultyLevel.BASIC
    );
  });

  it('shows selected topic and difficulty', async () => {
    render(
      <TopicSelector
        onTopicSelect={mockOnTopicSelect}
        selectedTopic={QuizTopic.AIRSPACE}
        selectedDifficulty={DifficultyLevel.BASIC}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Airspace Management')).toBeInTheDocument();
    });

    // The selected topic should have different styling
    const topicCard = screen.getByText('Airspace Management').closest('div[class*="border"]');
    expect(topicCard).toHaveClass('border-blue-500');
  });

  it('disables interaction when disabled prop is true', async () => {
    render(<TopicSelector onTopicSelect={mockOnTopicSelect} disabled={true} />);

    await waitFor(() => {
      expect(screen.getByText('Airspace Management')).toBeInTheDocument();
    });

    // Try to expand topic - should not work
    fireEvent.click(screen.getByText('Airspace Management'));

    // Should not show expanded content
    expect(screen.queryByText('Select Difficulty Level')).not.toBeInTheDocument();

    // Component should have disabled styling  
    const container = screen.getByText('Airspace Management').closest('div[class*="border"]');
    expect(container).toHaveClass('opacity-50');
  });

  it('handles API error gracefully', async () => {
    (fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

    render(<TopicSelector onTopicSelect={mockOnTopicSelect} />);

    await waitFor(() => {
      expect(screen.getByText('Error Loading Topics')).toBeInTheDocument();
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  it('handles empty topics response', async () => {
    (fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ topics: [], metadata: {} })
    });

    render(<TopicSelector onTopicSelect={mockOnTopicSelect} />);

    await waitFor(() => {
      expect(screen.getByText('No Topics Available')).toBeInTheDocument();
    });
  });

  it('displays related regulations', async () => {
    render(<TopicSelector onTopicSelect={mockOnTopicSelect} />);

    await waitFor(() => {
      expect(screen.getByText('Airspace Management')).toBeInTheDocument();
    });

    // Expand topic
    fireEvent.click(screen.getByText('Airspace Management'));

    await waitFor(() => {
      expect(screen.getByText('Related Regulations')).toBeInTheDocument();
      expect(screen.getByText('CAR 901.41')).toBeInTheDocument();
      expect(screen.getByText('CAR 901.42')).toBeInTheDocument();
    });
  });

  it('shows unavailable difficulty levels correctly', async () => {
    // Mock response with some difficulties having 0 questions
    const mockResponseWithUnavailable = {
      ...mockTopicsResponse,
      topics: [
        {
          ...mockTopicsResponse.topics[0],
          questionCounts: {
            total: 5,
            byDifficulty: {
              [DifficultyLevel.BASIC]: 5,
              [DifficultyLevel.INTERMEDIATE]: 0,
              [DifficultyLevel.ADVANCED]: 0
            }
          }
        }
      ]
    };

    (fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => mockResponseWithUnavailable
    });

    render(<TopicSelector onTopicSelect={mockOnTopicSelect} />);

    await waitFor(() => {
      expect(screen.getByText('Airspace Management')).toBeInTheDocument();
    });

    // Expand topic
    fireEvent.click(screen.getByText('Airspace Management'));

    await waitFor(() => {
      // Basic should be available
      const basicButton = screen.getByText('Basic').closest('button');
      expect(basicButton).not.toBeDisabled();

      // Intermediate and Advanced should be disabled
      const intermediateButton = screen.getByText('Intermediate').closest('button');
      const advancedButton = screen.getByText('Advanced').closest('button');
      expect(intermediateButton).toBeDisabled();
      expect(advancedButton).toBeDisabled();

      // Should show "No questions available" for disabled difficulties
      expect(screen.getAllByText('No questions available')).toHaveLength(2);
    });
  });

  it('is responsive and mobile-friendly', async () => {
    render(<TopicSelector onTopicSelect={mockOnTopicSelect} />);

    await waitFor(() => {
      expect(screen.getByText('Airspace Management')).toBeInTheDocument();
    });

    // Check for responsive classes
    const container = screen.getByText('Select Quiz Topic').closest('div[class*="max-w"]');
    expect(container).toHaveClass('max-w-4xl');

    // Check for mobile-specific classes
    const title = screen.getByText('Select Quiz Topic');
    expect(title).toHaveClass('text-2xl');
  });
});