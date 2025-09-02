'use client';

import { useState, useEffect, useCallback } from 'react';
import { Question, QuizSession, UserAnswer, SessionProgress, QuizTopic, DifficultyLevel } from '@/types';
import QuestionCard from './QuestionCard';
import { QuizLoadingState } from './LoadingStates';
import { APIError, NetworkError, logError, getUserFriendlyMessage, retryOperation } from '@/lib/error-handler';

/**
 * Quiz state enumeration
 */
enum QuizState {
  LOADING = 'loading',
  READY = 'ready',
  IN_PROGRESS = 'in_progress',
  QUESTION_FEEDBACK = 'question_feedback',
  COMPLETED = 'completed',
  ERROR = 'error'
}

/**
 * Props for the QuizInterface component
 */
interface QuizInterfaceProps {
  topic: QuizTopic;
  difficulty: DifficultyLevel;
  onQuizComplete: (session: QuizSession) => void;
  onQuizExit: () => void;
  maxQuestions?: number;
}

/**
 * QuizInterface Component
 * 
 * Main quiz session management component that handles question flow,
 * state management, score tracking, and progress indicators.
 * Manages the complete quiz lifecycle from start to completion.
 */
export default function QuizInterface({
  topic,
  difficulty,
  onQuizComplete,
  onQuizExit,
  maxQuestions = 10
}: QuizInterfaceProps) {
  const [quizState, setQuizState] = useState<QuizState>(QuizState.LOADING);
  const [session, setSession] = useState<QuizSession | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);
  const [currentAnswer, setCurrentAnswer] = useState<UserAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedbackTimer, setFeedbackTimer] = useState<NodeJS.Timeout | null>(null);

  // Initialize quiz session
  useEffect(() => {
    const initializeQuiz = async () => {
      try {
        setQuizState(QuizState.LOADING);
        setError(null);

        // Fetch questions with retry mechanism
        const fetchQuestions = async () => {
          const response = await fetch(
            `/api/questions?topic=${topic}&difficulty=${difficulty}&limit=${maxQuestions}`
          );

          if (!response.ok) {
            if (response.status >= 500) {
              throw new NetworkError(`Server error: ${response.statusText}`);
            } else {
              throw new APIError(`Failed to fetch questions: ${response.statusText}`, response.status);
            }
          }

          return response.json();
        };

        const data = await retryOperation(fetchQuestions, 3, 1000);
        const fetchedQuestions = data.questions || [];

        if (fetchedQuestions.length === 0) {
          throw new APIError('No questions available for this topic and difficulty', 404);
        }

        // Create quiz session
        const newSession: QuizSession = {
          sessionId: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          topic,
          difficulty,
          questions: fetchedQuestions,
          answers: [],
          startTime: new Date(),
          score: 0,
          progress: {
            currentQuestionIndex: 0,
            totalQuestions: fetchedQuestions.length,
            correctAnswers: 0,
            incorrectAnswers: 0,
            timeElapsed: 0,
            completionPercentage: 0
          }
        };

        setSession(newSession);
        setQuestions(fetchedQuestions);
        setCurrentQuestionIndex(0);
        setUserAnswers([]);
        setQuizState(QuizState.READY);

      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to initialize quiz');
        logError(error, {
          component: 'QuizInterface',
          action: 'initialize_quiz',
          additionalData: { topic, difficulty, maxQuestions },
        });
        
        setError(getUserFriendlyMessage(error));
        setQuizState(QuizState.ERROR);
      }
    };

    initializeQuiz();
  }, [topic, difficulty, maxQuestions]);

  // Calculate current progress
  const calculateProgress = useCallback((answers: UserAnswer[], totalQuestions: number): SessionProgress => {
    const correctAnswers = answers.filter(answer => answer.isCorrect).length;
    const incorrectAnswers = answers.length - correctAnswers;
    const completionPercentage = (answers.length / totalQuestions) * 100;

    return {
      currentQuestionIndex: answers.length,
      totalQuestions,
      correctAnswers,
      incorrectAnswers,
      timeElapsed: session ? Date.now() - session.startTime.getTime() : 0,
      completionPercentage
    };
  }, [session]);

  // Handle answer submission
  const handleAnswerSubmit = useCallback((selectedChoice: number, timeSpent: number) => {
    if (!session || !questions[currentQuestionIndex]) return;

    const currentQuestion = questions[currentQuestionIndex];
    const isCorrect = selectedChoice === currentQuestion.correct;

    const answer: UserAnswer = {
      questionId: currentQuestion.id,
      selectedChoice,
      isCorrect,
      timeSpent,
      timestamp: new Date()
    };

    setCurrentAnswer(answer);
    setQuizState(QuizState.QUESTION_FEEDBACK);

    // Auto-advance after showing feedback
    const timer = setTimeout(() => {
      handleNextQuestion(answer);
    }, 3000); // Show feedback for 3 seconds

    setFeedbackTimer(timer);
  }, [session, questions, currentQuestionIndex]);

  // Handle moving to next question
  const handleNextQuestion = useCallback((answer: UserAnswer) => {
    if (feedbackTimer) {
      clearTimeout(feedbackTimer);
      setFeedbackTimer(null);
    }

    const newAnswers = [...userAnswers, answer];
    setUserAnswers(newAnswers);

    if (currentQuestionIndex + 1 >= questions.length) {
      // Quiz completed
      completeQuiz(newAnswers);
    } else {
      // Move to next question
      setCurrentQuestionIndex(prev => prev + 1);
      setCurrentAnswer(null);
      setQuizState(QuizState.IN_PROGRESS);
    }
  }, [userAnswers, currentQuestionIndex, questions.length, feedbackTimer]);

  // Complete the quiz
  const completeQuiz = useCallback((finalAnswers: UserAnswer[]) => {
    if (!session) return;

    const finalProgress = calculateProgress(finalAnswers, questions.length);
    const score = (finalProgress.correctAnswers / finalProgress.totalQuestions) * 100;

    const completedSession: QuizSession = {
      ...session,
      answers: finalAnswers,
      endTime: new Date(),
      score: Math.round(score),
      progress: finalProgress
    };

    setSession(completedSession);
    setQuizState(QuizState.COMPLETED);
    onQuizComplete(completedSession);
  }, [session, questions.length, calculateProgress, onQuizComplete]);

  // Handle manual next question (skip feedback)
  const handleSkipFeedback = () => {
    if (currentAnswer) {
      handleNextQuestion(currentAnswer);
    }
  };

  // Handle quiz exit
  const handleExit = () => {
    if (feedbackTimer) {
      clearTimeout(feedbackTimer);
    }
    onQuizExit();
  };

  // Start quiz from ready state
  const startQuiz = () => {
    setQuizState(QuizState.IN_PROGRESS);
  };

  // Get current progress for display
  const currentProgress = session ? calculateProgress(userAnswers, questions.length) : null;

  // Loading state
  if (quizState === QuizState.LOADING) {
    return <QuizLoadingState message={`Preparing your ${topic.replace('_', ' ')} quiz...`} />;
  }

  // Error state
  if (quizState === QuizState.ERROR) {
    return (
      <div className="w-full max-w-4xl mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <div className="text-red-400 text-4xl mb-4">⚠️</div>
          <h2 className="text-xl font-semibold text-red-900 mb-2">Quiz Error</h2>
          <p className="text-red-700 mb-4">{error}</p>
          <button
            onClick={handleExit}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            Return to Topic Selection
          </button>
        </div>
      </div>
    );
  }

  // Ready state - show quiz start screen
  if (quizState === QuizState.READY) {
    return (
      <div className="w-full max-w-4xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {topic.replace('_', ' ').toUpperCase()} Quiz
            </h2>
            <p className="text-gray-600">
              Difficulty: <span className="font-medium">{difficulty.toUpperCase()}</span>
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{questions.length}</div>
              <div className="text-sm text-blue-800">Questions</div>
            </div>
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <div className="text-2xl font-bold text-green-600">~{Math.ceil(questions.length * 1.5)}</div>
              <div className="text-sm text-green-800">Minutes</div>
            </div>
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <div className="text-2xl font-bold text-purple-600">70%</div>
              <div className="text-sm text-purple-800">Pass Score</div>
            </div>
          </div>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
            <h3 className="font-semibold text-yellow-900 mb-2">Quiz Instructions</h3>
            <ul className="text-yellow-800 text-sm space-y-1">
              <li>• Read each question carefully before selecting your answer</li>
              <li>• You cannot change your answer once submitted</li>
              <li>• Feedback will be shown after each question</li>
              <li>• Take your time - there's no time limit per question</li>
            </ul>
          </div>

          <div className="flex justify-center space-x-4">
            <button
              onClick={handleExit}
              className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Back to Topics
            </button>
            <button
              onClick={startQuiz}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Start Quiz
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Completed state
  if (quizState === QuizState.COMPLETED && session) {
    const percentage = Math.round((session.progress.correctAnswers / session.progress.totalQuestions) * 100);
    const passed = percentage >= 70;

    return (
      <div className="w-full max-w-4xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
          <div className="text-center mb-6">
            <div className={`text-6xl mb-4 ${passed ? '🎉' : '📚'}`}>
              {passed ? '🎉' : '📚'}
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Quiz {passed ? 'Completed!' : 'Complete'}
            </h2>
            <p className={`text-lg ${passed ? 'text-green-600' : 'text-orange-600'}`}>
              {passed ? 'Congratulations! You passed!' : 'Keep studying and try again!'}
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{percentage}%</div>
              <div className="text-sm text-blue-800">Score</div>
            </div>
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <div className="text-2xl font-bold text-green-600">{session.progress.correctAnswers}</div>
              <div className="text-sm text-green-800">Correct</div>
            </div>
            <div className="text-center p-4 bg-red-50 rounded-lg">
              <div className="text-2xl font-bold text-red-600">{session.progress.incorrectAnswers}</div>
              <div className="text-sm text-red-800">Incorrect</div>
            </div>
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <div className="text-2xl font-bold text-purple-600">
                {Math.round(session.progress.timeElapsed / 60000)}m
              </div>
              <div className="text-sm text-purple-800">Time</div>
            </div>
          </div>

          <div className="flex justify-center space-x-4">
            <button
              onClick={handleExit}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Back to Topics
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Quiz in progress - show current question
  const currentQuestion = questions[currentQuestionIndex];
  const showFeedback = quizState === QuizState.QUESTION_FEEDBACK;

  if (!currentQuestion) {
    return null;
  }

  return (
    <div className="w-full max-w-4xl mx-auto p-3 sm:p-4 lg:p-6">
      {/* Progress Bar */}
      <div className="mb-4 sm:mb-6" role="region" aria-label="Quiz progress">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700" id="question-progress">
            Question {currentQuestionIndex + 1} of {questions.length}
          </span>
          <span className="text-sm text-gray-500" aria-label={`${currentProgress?.correctAnswers || 0} correct answers so far`}>
            {currentProgress?.correctAnswers || 0} correct
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2 sm:h-3" role="progressbar" 
             aria-valuenow={((currentQuestionIndex + (showFeedback ? 1 : 0)) / questions.length) * 100}
             aria-valuemin={0} 
             aria-valuemax={100}
             aria-labelledby="question-progress">
          <div
            className="bg-blue-600 h-2 sm:h-3 rounded-full transition-all duration-300"
            style={{
              width: `${((currentQuestionIndex + (showFeedback ? 1 : 0)) / questions.length) * 100}%`
            }}
          ></div>
        </div>
      </div>

      {/* Exit Button */}
      <div className="mb-3 sm:mb-4">
        <button
          onClick={handleExit}
          className="text-gray-500 hover:text-gray-700 text-sm flex items-center space-x-1 p-2 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 touch-target"
          aria-label="Exit quiz and return to topic selection"
        >
          <span aria-hidden="true">←</span>
          <span>Exit Quiz</span>
        </button>
      </div>

      {/* Question Card */}
      <QuestionCard
        question={currentQuestion}
        onAnswerSubmit={handleAnswerSubmit}
        showFeedback={showFeedback}
        selectedChoice={currentAnswer?.selectedChoice}
        isCorrect={currentAnswer?.isCorrect}
        disabled={showFeedback}
        questionNumber={currentQuestionIndex + 1}
        totalQuestions={questions.length}
      />

      {/* Feedback Controls */}
      {showFeedback && (
        <div className="mt-4 sm:mt-6 text-center">
          <button
            onClick={handleSkipFeedback}
            className="px-4 py-3 text-blue-600 hover:text-blue-700 text-sm sm:text-base rounded focus:outline-none focus:ring-2 focus:ring-blue-500 touch-target"
            aria-label="Skip feedback and continue to next question"
          >
            Continue to Next Question →
          </button>
        </div>
      )}
    </div>
  );
}