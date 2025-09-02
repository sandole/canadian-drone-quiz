'use client';

import { useState, useEffect } from 'react';
import { Question } from '@/types';
import { QuestionFeedback, useQuestionFeedback } from './QuestionFeedback';

/**
 * Props for the QuestionCard component
 */
interface QuestionCardProps {
  question: Question;
  onAnswerSubmit: (selectedChoice: number, timeSpent: number) => void;
  showFeedback?: boolean;
  selectedChoice?: number;
  isCorrect?: boolean;
  disabled?: boolean;
  questionNumber?: number;
  totalQuestions?: number;
}

/**
 * QuestionCard Component
 * 
 * Displays individual quiz questions with multiple choice options.
 * Handles answer selection, submission, and immediate feedback display.
 * Optimized for mobile touch interactions with responsive design.
 */
export default function QuestionCard({
  question,
  onAnswerSubmit,
  showFeedback = false,
  selectedChoice,
  isCorrect,
  disabled = false,
  questionNumber,
  totalQuestions
}: QuestionCardProps) {
  const [localSelectedChoice, setLocalSelectedChoice] = useState<number | null>(null);
  const [startTime] = useState<number>(Date.now());
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const { submitFeedback } = useQuestionFeedback();

  // Reset local state when question changes
  useEffect(() => {
    setLocalSelectedChoice(null);
    setHasSubmitted(false);
  }, [question.id]);

  // Handle choice selection
  const handleChoiceSelect = (choiceIndex: number) => {
    if (disabled || hasSubmitted) return;
    setLocalSelectedChoice(choiceIndex);
  };

  // Handle answer submission
  const handleSubmit = () => {
    if (localSelectedChoice === null || disabled || hasSubmitted) return;
    
    const timeSpent = Date.now() - startTime;
    setHasSubmitted(true);
    onAnswerSubmit(localSelectedChoice, timeSpent);
  };

  // Get choice styling based on state
  const getChoiceStyle = (choiceIndex: number) => {
    const isSelected = (selectedChoice !== undefined ? selectedChoice : localSelectedChoice) === choiceIndex;
    const isCorrectChoice = choiceIndex === question.correct;
    
    if (showFeedback) {
      if (isCorrectChoice) {
        return 'border-green-500 bg-green-50 text-green-900';
      } else if (isSelected && !isCorrectChoice) {
        return 'border-red-500 bg-red-50 text-red-900';
      } else {
        return 'border-gray-200 bg-gray-50 text-gray-600';
      }
    }
    
    if (isSelected) {
      return 'border-blue-500 bg-blue-50 text-blue-900';
    }
    
    return 'border-gray-200 bg-white text-gray-900 hover:border-gray-300 hover:bg-gray-50';
  };

  // Get choice icon based on state
  const getChoiceIcon = (choiceIndex: number) => {
    const isSelected = (selectedChoice !== undefined ? selectedChoice : localSelectedChoice) === choiceIndex;
    const isCorrectChoice = choiceIndex === question.correct;
    
    if (showFeedback) {
      if (isCorrectChoice) {
        return '✅';
      } else if (isSelected && !isCorrectChoice) {
        return '❌';
      } else {
        return '⚪';
      }
    }
    
    if (isSelected) {
      return '🔵';
    }
    
    return '⚪';
  };

  // Choice labels (A, B, C, D)
  const choiceLabels = ['A', 'B', 'C', 'D'];

  return (
    <div className="w-full max-w-4xl mx-auto bg-white rounded-lg shadow-lg border border-gray-200" role="region" aria-label="Quiz question">
      {/* Question Header */}
      <div className="p-4 sm:p-6 border-b border-gray-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 space-y-2 sm:space-y-0">
          <div className="flex flex-wrap items-center gap-2 sm:space-x-3">
            <span className="px-2 sm:px-3 py-1 bg-blue-100 text-blue-800 text-xs sm:text-sm font-medium rounded-full">
              {question.topic.replace('_', ' ').toUpperCase()}
            </span>
            <span className="px-2 sm:px-3 py-1 bg-gray-100 text-gray-700 text-xs sm:text-sm font-medium rounded-full">
              {question.difficulty.toUpperCase()}
            </span>
          </div>
          {questionNumber && totalQuestions && (
            <span className="text-sm text-gray-500 font-medium" aria-label={`Question ${questionNumber} of ${totalQuestions}`}>
              Question {questionNumber} of {totalQuestions}
            </span>
          )}
        </div>
        
        <h2 className="text-base sm:text-lg lg:text-xl font-semibold text-gray-900 leading-relaxed" id="question-text">
          {question.question}
        </h2>
      </div>

      {/* Answer Choices */}
      <div className="p-4 sm:p-6">
        <fieldset>
          <legend className="sr-only">Select your answer</legend>
          <div className="space-y-2 sm:space-y-3" role="radiogroup" aria-labelledby="question-text">
            {question.choices.map((choice, index) => (
              <button
                key={index}
                onClick={() => handleChoiceSelect(index)}
                disabled={disabled || hasSubmitted}
                role="radio"
                aria-checked={localSelectedChoice === index}
                aria-describedby={`choice-${index}-text`}
                className={`w-full p-3 sm:p-4 text-left border-2 rounded-lg transition-all duration-200 touch-target ${
                  getChoiceStyle(index)
                } ${
                  disabled || hasSubmitted 
                    ? 'cursor-not-allowed' 
                    : 'cursor-pointer hover:shadow-sm active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div className="flex-shrink-0 mt-0.5" aria-hidden="true">
                    <span className="text-lg sm:text-xl">{getChoiceIcon(index)}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="font-medium text-sm sm:text-base" aria-hidden="true">
                        {choiceLabels[index]}.
                      </span>
                    </div>
                    <p id={`choice-${index}-text`} className="text-sm sm:text-base leading-relaxed break-words">
                      {choice}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </fieldset>

        {/* Submit Button */}
        {!showFeedback && (
          <div className="mt-4 sm:mt-6 flex justify-center">
            <button
              onClick={handleSubmit}
              disabled={localSelectedChoice === null || disabled || hasSubmitted}
              className={`px-6 py-3 sm:py-4 rounded-lg font-medium transition-all duration-200 touch-target text-base sm:text-lg ${
                localSelectedChoice !== null && !disabled && !hasSubmitted
                  ? 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800 active:scale-95 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
              aria-label={hasSubmitted ? 'Answer submitted' : localSelectedChoice !== null ? 'Submit your selected answer' : 'Select an answer to submit'}
            >
              {hasSubmitted ? 'Submitted' : 'Submit Answer'}
            </button>
          </div>
        )}
      </div>

      {/* Feedback Section */}
      {showFeedback && (
        <div className="border-t border-gray-200 p-4 sm:p-6 bg-gray-50">
          {/* Result Banner */}
          <div className={`p-4 rounded-lg mb-4 ${
            isCorrect 
              ? 'bg-green-100 border border-green-200' 
              : 'bg-red-100 border border-red-200'
          }`}>
            <div className="flex items-center space-x-3">
              <span className="text-2xl">
                {isCorrect ? '🎉' : '📚'}
              </span>
              <div>
                <h3 className={`font-semibold ${
                  isCorrect ? 'text-green-900' : 'text-red-900'
                }`}>
                  {isCorrect ? 'Correct!' : 'Incorrect'}
                </h3>
                <p className={`text-sm ${
                  isCorrect ? 'text-green-700' : 'text-red-700'
                }`}>
                  {isCorrect 
                    ? 'Great job! You got it right.' 
                    : `The correct answer is ${choiceLabels[question.correct]}.`
                  }
                </p>
              </div>
            </div>
          </div>

          {/* Explanation */}
          <div className="mb-4">
            <h4 className="font-semibold text-gray-900 mb-2">Explanation</h4>
            <p className="text-gray-700 leading-relaxed text-sm sm:text-base">
              {question.explanation}
            </p>
          </div>

          {/* Regulation Citation */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <span className="text-blue-500 mt-0.5">📋</span>
              <div>
                <h4 className="font-semibold text-blue-900 mb-1">
                  Regulation Reference
                </h4>
                <p className="text-blue-800 text-sm">
                  This question is based on <strong>{question.regulation}</strong>
                </p>
                <p className="text-blue-700 text-xs mt-1">
                  Review the complete regulation for additional context and requirements.
                </p>
              </div>
            </div>
          </div>

          {/* Question Metadata (for debugging/admin) */}
          {process.env.NODE_ENV === 'development' && (
            <details className="mt-4">
              <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-700">
                Question Metadata (Dev Only)
              </summary>
              <div className="mt-2 p-3 bg-gray-100 rounded text-xs text-gray-600">
                <p><strong>ID:</strong> {question.id}</p>
                <p><strong>Source Chunk:</strong> {question.sourceChunkId}</p>
                <p><strong>Accuracy Score:</strong> {(question.metadata.accuracyScore * 100).toFixed(1)}%</p>
                <p><strong>Usage Count:</strong> {question.metadata.usageCount}</p>
                <p><strong>Created:</strong> {new Date(question.metadata.createdAt).toLocaleDateString()}</p>
              </div>
            </details>
          )}

          {/* Question Feedback */}
          <QuestionFeedback
            question={question}
            onFeedbackSubmit={submitFeedback}
            compact={true}
            showAfterAnswer={true}
          />
        </div>
      )}
    </div>
  );
}