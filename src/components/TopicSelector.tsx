'use client';

import { useState, useEffect } from 'react';
import { QuizTopic, DifficultyLevel } from '@/types';
import { TopicSelectorSkeleton } from './LoadingStates';
import { APIError, NetworkError, logError, getUserFriendlyMessage, retryOperation } from '@/lib/error-handler';

/**
 * Topic information interface matching the API response
 */
interface TopicInfo {
  id: QuizTopic;
  name: string;
  description: string;
  learningObjectives: string[];
  questionCounts: {
    total: number;
    byDifficulty: Record<DifficultyLevel, number>;
  };
  averageAccuracy: number;
  estimatedStudyTime: number;
  prerequisites: QuizTopic[];
  relatedRegulations: string[];
}

/**
 * Props for the TopicSelector component
 */
interface TopicSelectorProps {
  onTopicSelect: (topic: QuizTopic, difficulty: DifficultyLevel) => void;
  selectedTopic?: QuizTopic;
  selectedDifficulty?: DifficultyLevel;
  disabled?: boolean;
}

/**
 * Difficulty level display configuration
 */
const DIFFICULTY_CONFIG = {
  [DifficultyLevel.BASIC]: {
    label: 'Basic',
    description: 'Fundamental concepts and basic regulations',
    color: 'bg-green-100 text-green-800 border-green-200',
    icon: '📚'
  },
  [DifficultyLevel.INTERMEDIATE]: {
    label: 'Intermediate',
    description: 'Applied knowledge and scenario-based questions',
    color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    icon: '🎯'
  },
  [DifficultyLevel.ADVANCED]: {
    label: 'Advanced',
    description: 'Complex scenarios and detailed regulations',
    color: 'bg-red-100 text-red-800 border-red-200',
    icon: '🚀'
  }
};

/**
 * TopicSelector Component
 * 
 * Provides an interface for selecting quiz topics and difficulty levels.
 * Displays topic descriptions, question counts, and availability status.
 * Implements responsive design for mobile and desktop use.
 */
export default function TopicSelector({
  onTopicSelect,
  selectedTopic,
  selectedDifficulty,
  disabled = false
}: TopicSelectorProps) {
  const [topics, setTopics] = useState<TopicInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedTopic, setExpandedTopic] = useState<QuizTopic | null>(null);

  // Fetch topics from API
  useEffect(() => {
    const fetchTopics = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const fetchTopicsData = async () => {
          const response = await fetch('/api/topics?available_only=true');
          if (!response.ok) {
            if (response.status >= 500) {
              throw new NetworkError(`Server error: ${response.statusText}`);
            } else {
              throw new APIError(`Failed to fetch topics: ${response.statusText}`, response.status);
            }
          }
          return response.json();
        };

        const data = await retryOperation(fetchTopicsData, 3, 1000);
        setTopics(data.topics || []);
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to load topics');
        logError(error, {
          component: 'TopicSelector',
          action: 'fetch_topics',
        });
        setError(getUserFriendlyMessage(error));
      } finally {
        setLoading(false);
      }
    };

    fetchTopics();
  }, []);

  // Handle topic expansion toggle
  const toggleTopicExpansion = (topicId: QuizTopic) => {
    setExpandedTopic(expandedTopic === topicId ? null : topicId);
  };

  // Handle topic and difficulty selection
  const handleSelection = (topic: QuizTopic, difficulty: DifficultyLevel) => {
    if (disabled) return;
    onTopicSelect(topic, difficulty);
  };

  // Loading state
  if (loading) {
    return <TopicSelectorSkeleton />;
  }

  // Error state
  if (error) {
    return (
      <div className="w-full max-w-4xl mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center">
            <div className="text-red-400 mr-3">⚠️</div>
            <div>
              <h3 className="text-red-800 font-medium">Error Loading Topics</h3>
              <p className="text-red-600 text-sm mt-1">{error}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // No topics available
  if (topics.length === 0) {
    return (
      <div className="w-full max-w-4xl mx-auto p-6">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center">
            <div className="text-yellow-400 mr-3">📚</div>
            <div>
              <h3 className="text-yellow-800 font-medium">No Topics Available</h3>
              <p className="text-yellow-600 text-sm mt-1">
                No quiz topics are currently available. Please check back later or contact support.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto p-3 sm:p-4 lg:p-6">
      <div className="mb-4 sm:mb-6">
        <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 mb-2 leading-tight">
          Select Quiz Topic
        </h2>
        <p className="text-gray-600 text-sm sm:text-base leading-relaxed">
          Choose a topic and difficulty level to start your Canadian drone regulation quiz.
        </p>
      </div>

      <div className="space-y-4">
        {topics.map((topic) => (
          <div
            key={topic.id}
            className={`border rounded-lg transition-all duration-200 ${
              selectedTopic === topic.id
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {/* Topic Header */}
            <button
              className={`w-full p-4 text-left cursor-pointer touch-target focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-inset ${disabled ? 'cursor-not-allowed' : 'hover:bg-gray-50'}`}
              onClick={() => !disabled && toggleTopicExpansion(topic.id)}
              disabled={disabled}
              aria-expanded={expandedTopic === topic.id}
              aria-controls={`topic-${topic.id}-content`}
              aria-label={`${topic.name} topic with ${topic.questionCounts.total} questions. ${expandedTopic === topic.id ? 'Collapse' : 'Expand'} to see details.`}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-3 space-y-1 sm:space-y-0">
                    <h3 className="text-base sm:text-lg font-semibold text-gray-900 truncate">
                      {topic.name}
                    </h3>
                    <span className="text-xs sm:text-sm text-gray-500 flex-shrink-0">
                      {topic.questionCounts.total} questions
                    </span>
                  </div>
                  <p className="text-gray-600 text-sm mt-1 line-clamp-2 text-left">
                    {topic.description}
                  </p>
                </div>
                <div className="ml-3 sm:ml-4 flex-shrink-0">
                  <span 
                    className={`transform transition-transform duration-200 text-gray-400 ${
                      expandedTopic === topic.id ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  >
                    ▼
                  </span>
                </div>
              </div>
            </button>

            {/* Expanded Topic Details */}
            {expandedTopic === topic.id && (
              <div 
                id={`topic-${topic.id}-content`}
                className="border-t border-gray-200 p-4 bg-gray-50"
                role="region"
                aria-label={`Details for ${topic.name} topic`}
              >
                {/* Topic Information */}
                <div className="mb-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4">
                    <div>
                      <h4 className="font-medium text-gray-900 mb-2 text-sm sm:text-base">Study Time</h4>
                      <p className="text-sm text-gray-600">
                        <span role="img" aria-label="Clock">⏱️</span> {topic.estimatedStudyTime} minutes
                      </p>
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900 mb-2 text-sm sm:text-base">Average Accuracy</h4>
                      <p className="text-sm text-gray-600">
                        <span role="img" aria-label="Chart">📊</span> {(topic.averageAccuracy * 100).toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  {/* Prerequisites */}
                  {topic.prerequisites.length > 0 && (
                    <div className="mb-4">
                      <h4 className="font-medium text-gray-900 mb-2">Prerequisites</h4>
                      <div className="flex flex-wrap gap-2">
                        {topic.prerequisites.map((prereq) => (
                          <span
                            key={prereq}
                            className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full"
                          >
                            {topics.find(t => t.id === prereq)?.name || prereq}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Related Regulations */}
                  <div className="mb-4">
                    <h4 className="font-medium text-gray-900 mb-2">Related Regulations</h4>
                    <div className="flex flex-wrap gap-2">
                      {topic.relatedRegulations.slice(0, 5).map((regulation) => (
                        <span
                          key={regulation}
                          className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded"
                        >
                          {regulation}
                        </span>
                      ))}
                      {topic.relatedRegulations.length > 5 && (
                        <span className="px-2 py-1 bg-gray-100 text-gray-500 text-xs rounded">
                          +{topic.relatedRegulations.length - 5} more
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Difficulty Level Selection */}
                <div>
                  <h4 className="font-medium text-gray-900 mb-3 text-sm sm:text-base">Select Difficulty Level</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                    {Object.values(DifficultyLevel).map((difficulty) => {
                      const config = DIFFICULTY_CONFIG[difficulty];
                      const questionCount = topic.questionCounts.byDifficulty[difficulty];
                      const isAvailable = questionCount > 0;
                      const isSelected = selectedTopic === topic.id && selectedDifficulty === difficulty;

                      return (
                        <button
                          key={difficulty}
                          onClick={() => isAvailable && handleSelection(topic.id, difficulty)}
                          disabled={disabled || !isAvailable}
                          className={`p-3 sm:p-4 rounded-lg border-2 text-left transition-all duration-200 touch-target focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                            isSelected
                              ? 'border-blue-500 bg-blue-100'
                              : isAvailable
                              ? `${config.color} hover:shadow-md active:scale-95`
                              : 'border-gray-200 bg-gray-100 cursor-not-allowed'
                          } ${disabled ? 'opacity-50' : ''}`}
                          aria-label={`${config.label} difficulty level with ${questionCount} questions. ${config.description}`}
                          aria-pressed={isSelected}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center space-x-2">
                              <span className="text-lg sm:text-xl" role="img" aria-label={config.label}>{config.icon}</span>
                              <span className="font-medium text-sm sm:text-base">{config.label}</span>
                            </div>
                            <span className={`text-xs sm:text-sm ${isAvailable ? '' : 'text-gray-400'}`}>
                              {questionCount} questions
                            </span>
                          </div>
                          <p className={`text-xs sm:text-sm leading-relaxed ${isAvailable ? '' : 'text-gray-400'}`}>
                            {config.description}
                          </p>
                          {!isAvailable && (
                            <p className="text-xs text-gray-400 mt-1">
                              No questions available
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Help Text */}
      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <div className="text-blue-400 mt-0.5">💡</div>
          <div>
            <h4 className="text-blue-900 font-medium mb-1">Study Tips</h4>
            <ul className="text-blue-800 text-sm space-y-1">
              <li>• Start with topics that have no prerequisites</li>
              <li>• Begin with Basic difficulty to build confidence</li>
              <li>• Review related regulations before starting</li>
              <li>• Take breaks between topics to retain information</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}