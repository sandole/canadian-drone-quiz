'use client';

import { useState, useEffect } from 'react';
import { QuizSession, QuizTopic, DifficultyLevel } from '@/types';
import { useStorage } from '@/hooks/useStorage';

/**
 * Historical performance data structure
 */
interface PerformanceHistory {
  sessionId: string;
  topic: QuizTopic;
  difficulty: DifficultyLevel;
  score: number;
  correctAnswers: number;
  totalQuestions: number;
  timeElapsed: number;
  completedAt: Date;
}

/**
 * Topic performance statistics
 */
interface TopicStats {
  topic: QuizTopic;
  totalAttempts: number;
  averageScore: number;
  bestScore: number;
  totalCorrect: number;
  totalQuestions: number;
  lastAttempt: Date;
  improvement: number; // Percentage improvement from first to last attempt
}

/**
 * Achievement definitions
 */
interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlockedAt?: Date;
}

/**
 * Props for the ProgressTracker component
 */
interface ProgressTrackerProps {
  currentSession?: QuizSession;
  showDetailed?: boolean;
  className?: string;
}

/**
 * ProgressTracker Component
 * 
 * Displays session statistics and historical performance visualization.
 * Implements progress indicators, achievement tracking, and responsive displays.
 * Uses localStorage for persistent progress tracking across sessions.
 */
export default function ProgressTracker({
  currentSession,
  showDetailed = false,
  className = ''
}: ProgressTrackerProps) {
  const { getItem, setItem } = useStorage();
  const [performanceHistory, setPerformanceHistory] = useState<PerformanceHistory[]>([]);
  const [topicStats, setTopicStats] = useState<TopicStats[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);

  // Load performance data from localStorage
  useEffect(() => {
    const loadPerformanceData = () => {
      try {
        setLoading(true);
        
        // Load performance history
        const history = getItem<PerformanceHistory[]>('quiz_performance_history') || [];
        setPerformanceHistory(history);

        // Calculate topic statistics
        const stats = calculateTopicStats(history);
        setTopicStats(stats);

        // Load and update achievements
        const savedAchievements = getItem<Achievement[]>('quiz_achievements') || [];
        const updatedAchievements = updateAchievements(history, savedAchievements);
        setAchievements(updatedAchievements);

      } catch (error) {
        console.error('Error loading performance data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadPerformanceData();
  }, [getItem]);

  // Save completed session to history
  useEffect(() => {
    if (currentSession && currentSession.endTime) {
      const sessionData: PerformanceHistory = {
        sessionId: currentSession.sessionId,
        topic: currentSession.topic,
        difficulty: currentSession.difficulty,
        score: currentSession.score,
        correctAnswers: currentSession.progress.correctAnswers,
        totalQuestions: currentSession.progress.totalQuestions,
        timeElapsed: currentSession.progress.timeElapsed,
        completedAt: currentSession.endTime
      };

      // Check if this session is already in history to avoid duplicates
      const sessionExists = performanceHistory.some(
        session => session.sessionId === sessionData.sessionId
      );

      if (!sessionExists) {
        const updatedHistory = [...performanceHistory, sessionData];
        setPerformanceHistory(updatedHistory);
        setItem('quiz_performance_history', updatedHistory);

        // Recalculate stats and achievements
        const stats = calculateTopicStats(updatedHistory);
        setTopicStats(stats);

        const updatedAchievements = updateAchievements(updatedHistory, achievements);
        setAchievements(updatedAchievements);
        setItem('quiz_achievements', updatedAchievements);
      }
    }
  }, [currentSession?.sessionId, currentSession?.endTime, setItem]);

  // Calculate topic statistics from history
  const calculateTopicStats = (history: PerformanceHistory[]): TopicStats[] => {
    const topicGroups = history.reduce((acc, session) => {
      if (!acc[session.topic]) {
        acc[session.topic] = [];
      }
      acc[session.topic].push(session);
      return acc;
    }, {} as Record<QuizTopic, PerformanceHistory[]>);

    return Object.entries(topicGroups).map(([topic, sessions]) => {
      const sortedSessions = sessions.sort((a, b) => 
        new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
      );

      const totalAttempts = sessions.length;
      const averageScore = sessions.reduce((sum, s) => sum + s.score, 0) / totalAttempts;
      const bestScore = Math.max(...sessions.map(s => s.score));
      const totalCorrect = sessions.reduce((sum, s) => sum + s.correctAnswers, 0);
      const totalQuestions = sessions.reduce((sum, s) => sum + s.totalQuestions, 0);
      const lastAttempt = new Date(Math.max(...sessions.map(s => new Date(s.completedAt).getTime())));

      // Calculate improvement (first vs last 3 attempts)
      const firstScore = sortedSessions[0]?.score || 0;
      const recentSessions = sortedSessions.slice(-3);
      const recentAverage = recentSessions.reduce((sum, s) => sum + s.score, 0) / recentSessions.length;
      const improvement = recentAverage - firstScore;

      return {
        topic: topic as QuizTopic,
        totalAttempts,
        averageScore: Math.round(averageScore),
        bestScore,
        totalCorrect,
        totalQuestions,
        lastAttempt,
        improvement: Math.round(improvement)
      };
    });
  };

  // Update achievements based on performance
  const updateAchievements = (history: PerformanceHistory[], currentAchievements: Achievement[]): Achievement[] => {
    const achievementDefinitions: Omit<Achievement, 'unlocked' | 'unlockedAt'>[] = [
      {
        id: 'first_quiz',
        title: 'Getting Started',
        description: 'Complete your first quiz',
        icon: '🎯'
      },
      {
        id: 'perfect_score',
        title: 'Perfect Score',
        description: 'Score 100% on any quiz',
        icon: '🏆'
      },
      {
        id: 'five_quizzes',
        title: 'Dedicated Learner',
        description: 'Complete 5 quizzes',
        icon: '📚'
      },
      {
        id: 'all_topics',
        title: 'Topic Master',
        description: 'Complete quizzes in all available topics',
        icon: '🌟'
      },
      {
        id: 'streak_three',
        title: 'On Fire',
        description: 'Pass 3 quizzes in a row (70%+)',
        icon: '🔥'
      },
      {
        id: 'speed_demon',
        title: 'Speed Demon',
        description: 'Complete a quiz in under 5 minutes',
        icon: '⚡'
      },
      {
        id: 'improvement',
        title: 'Getting Better',
        description: 'Improve your score by 20% in any topic',
        icon: '📈'
      }
    ];

    return achievementDefinitions.map(def => {
      const existing = currentAchievements.find(a => a.id === def.id);
      if (existing?.unlocked) {
        return existing;
      }

      const unlocked = checkAchievement(def.id, history);
      return {
        ...def,
        unlocked,
        unlockedAt: unlocked ? new Date() : undefined
      };
    });
  };

  // Check if specific achievement is unlocked
  const checkAchievement = (achievementId: string, history: PerformanceHistory[]): boolean => {
    switch (achievementId) {
      case 'first_quiz':
        return history.length >= 1;
      
      case 'perfect_score':
        return history.some(s => s.score === 100);
      
      case 'five_quizzes':
        return history.length >= 5;
      
      case 'all_topics':
        const uniqueTopics = new Set(history.map(s => s.topic));
        return uniqueTopics.size >= Object.keys(QuizTopic).length;
      
      case 'streak_three':
        const recentSessions = history.slice(-3);
        return recentSessions.length >= 3 && recentSessions.every(s => s.score >= 70);
      
      case 'speed_demon':
        return history.some(s => s.timeElapsed < 5 * 60 * 1000); // 5 minutes in ms
      
      case 'improvement':
        return topicStats.some(stat => stat.improvement >= 20);
      
      default:
        return false;
    }
  };

  // Get topic display name
  const getTopicDisplayName = (topic: QuizTopic): string => {
    return topic.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  // Get recent performance trend
  const getPerformanceTrend = (): 'up' | 'down' | 'stable' => {
    if (performanceHistory.length < 2) return 'stable';
    
    const recent = performanceHistory.slice(-5);
    const older = performanceHistory.slice(-10, -5);
    
    if (older.length === 0) return 'stable';
    
    const recentAvg = recent.reduce((sum, s) => sum + s.score, 0) / recent.length;
    const olderAvg = older.reduce((sum, s) => sum + s.score, 0) / older.length;
    
    if (recentAvg > olderAvg + 5) return 'up';
    if (recentAvg < olderAvg - 5) return 'down';
    return 'stable';
  };

  if (loading) {
    return (
      <div className={`animate-pulse ${className}`}>
        <div className="h-6 bg-gray-200 rounded mb-4"></div>
        <div className="space-y-3">
          <div className="h-4 bg-gray-200 rounded"></div>
          <div className="h-4 bg-gray-200 rounded w-3/4"></div>
        </div>
      </div>
    );
  }

  const overallStats = {
    totalQuizzes: performanceHistory.length,
    averageScore: performanceHistory.length > 0 
      ? Math.round(performanceHistory.reduce((sum, s) => sum + s.score, 0) / performanceHistory.length)
      : 0,
    totalCorrect: performanceHistory.reduce((sum, s) => sum + s.correctAnswers, 0),
    totalQuestions: performanceHistory.reduce((sum, s) => sum + s.totalQuestions, 0),
    unlockedAchievements: achievements.filter(a => a.unlocked).length
  };

  const trend = getPerformanceTrend();
  const trendIcon = trend === 'up' ? '📈' : trend === 'down' ? '📉' : '➡️';
  const trendColor = trend === 'up' ? 'text-green-600' : trend === 'down' ? 'text-red-600' : 'text-gray-600';

  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 ${className}`} role="region" aria-label="Progress tracking">
      {/* Header */}
      <div className="p-3 sm:p-4 border-b border-gray-200">
        <h3 className="text-base sm:text-lg font-semibold text-gray-900 flex items-center space-x-2">
          <span role="img" aria-label="Chart">📊</span>
          <span>Your Progress</span>
        </h3>
      </div>

      {/* Overall Statistics */}
      <div className="p-3 sm:p-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-6">
          <div className="text-center p-2 sm:p-3 bg-blue-50 rounded-lg">
            <div className="text-xl sm:text-2xl font-bold text-blue-600" aria-label={`${overallStats.totalQuizzes} quizzes completed`}>
              {overallStats.totalQuizzes}
            </div>
            <div className="text-xs text-gray-600">Quizzes</div>
          </div>
          <div className="text-center p-2 sm:p-3 bg-green-50 rounded-lg">
            <div className="text-xl sm:text-2xl font-bold text-green-600" aria-label={`${overallStats.averageScore} percent average score`}>
              {overallStats.averageScore}%
            </div>
            <div className="text-xs text-gray-600">Avg Score</div>
          </div>
          <div className="text-center p-2 sm:p-3 bg-purple-50 rounded-lg">
            <div className="text-xl sm:text-2xl font-bold text-purple-600" aria-label={`${overallStats.totalQuestions > 0 ? Math.round((overallStats.totalCorrect / overallStats.totalQuestions) * 100) : 0} percent accuracy`}>
              {overallStats.totalQuestions > 0 
                ? Math.round((overallStats.totalCorrect / overallStats.totalQuestions) * 100)
                : 0}%
            </div>
            <div className="text-xs text-gray-600">Accuracy</div>
          </div>
          <div className="text-center p-2 sm:p-3 bg-orange-50 rounded-lg">
            <div className="text-xl sm:text-2xl font-bold text-orange-600" aria-label={`${overallStats.unlockedAchievements} achievements unlocked`}>
              {overallStats.unlockedAchievements}
            </div>
            <div className="text-xs text-gray-600">Achievements</div>
          </div>
        </div>

        {/* Performance Trend */}
        {performanceHistory.length > 1 && (
          <div className="mb-6 p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Recent Performance</span>
              <div className={`flex items-center space-x-1 ${trendColor}`}>
                <span>{trendIcon}</span>
                <span className="text-sm font-medium">
                  {trend === 'up' ? 'Improving' : trend === 'down' ? 'Declining' : 'Stable'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Current Session Progress */}
        {currentSession && !currentSession.endTime && (
          <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h4 className="font-medium text-blue-900 mb-2">Current Session</h4>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-lg font-bold text-blue-600">
                  {currentSession.progress.currentQuestionIndex + 1}
                </div>
                <div className="text-xs text-blue-800">Question</div>
              </div>
              <div>
                <div className="text-lg font-bold text-green-600">
                  {currentSession.progress.correctAnswers}
                </div>
                <div className="text-xs text-green-800">Correct</div>
              </div>
              <div>
                <div className="text-lg font-bold text-purple-600">
                  {Math.round(currentSession.progress.completionPercentage)}%
                </div>
                <div className="text-xs text-purple-800">Complete</div>
              </div>
            </div>
            <div className="mt-3">
              <div className="w-full bg-blue-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${currentSession.progress.completionPercentage}%` }}
                ></div>
              </div>
            </div>
          </div>
        )}

        {/* Topic Performance */}
        {showDetailed && topicStats.length > 0 && (
          <div className="mb-6">
            <h4 className="font-medium text-gray-900 mb-3">Topic Performance</h4>
            <div className="space-y-3">
              {topicStats.slice(0, 5).map((stat) => (
                <div key={stat.topic} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <div className="font-medium text-sm text-gray-900">
                      {getTopicDisplayName(stat.topic)}
                    </div>
                    <div className="text-xs text-gray-600">
                      {stat.totalAttempts} attempts • Best: {stat.bestScore}%
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium text-gray-900">
                      {stat.averageScore}%
                    </div>
                    {stat.improvement !== 0 && (
                      <div className={`text-xs ${stat.improvement > 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {stat.improvement > 0 ? '+' : ''}{stat.improvement}%
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Achievements */}
        {achievements.filter(a => a.unlocked).length > 0 && (
          <div>
            <h4 className="font-medium text-gray-900 mb-3">Achievements</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {achievements
                .filter(a => a.unlocked)
                .slice(0, showDetailed ? 6 : 4)
                .map((achievement) => (
                  <div key={achievement.id} className="flex items-center space-x-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <span className="text-2xl">{achievement.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm text-yellow-900 truncate">
                        {achievement.title}
                      </div>
                      <div className="text-xs text-yellow-700 truncate">
                        {achievement.description}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {performanceHistory.length === 0 && (
          <div className="text-center py-8">
            <div className="text-4xl mb-4">🎯</div>
            <h4 className="font-medium text-gray-900 mb-2">Start Your Learning Journey</h4>
            <p className="text-gray-600 text-sm">
              Complete your first quiz to start tracking your progress and unlocking achievements.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}