'use client';

import React, { useState, useCallback } from 'react';
import { Question } from '@/types';

/**
 * Feedback types for questions
 */
export enum FeedbackType {
  HELPFUL = 'helpful',
  NOT_HELPFUL = 'not_helpful',
  INCORRECT = 'incorrect',
  UNCLEAR = 'unclear',
  TOO_EASY = 'too_easy',
  TOO_HARD = 'too_hard',
}

/**
 * Feedback data structure
 */
export interface QuestionFeedbackData {
  questionId: string;
  type: FeedbackType;
  rating: number; // 1-5 scale
  comment?: string;
  timestamp: Date;
  userId?: string; // Optional for anonymous feedback
}

/**
 * Props for QuestionFeedback component
 */
interface QuestionFeedbackProps {
  question: Question;
  onFeedbackSubmit: (feedback: QuestionFeedbackData) => void;
  compact?: boolean;
  showAfterAnswer?: boolean;
}

/**
 * QuestionFeedback Component
 * 
 * Provides user feedback mechanisms for question quality.
 * Allows users to rate questions and provide comments for improvement.
 * Supports both quick feedback (thumbs up/down) and detailed feedback.
 */
export function QuestionFeedback({
  question,
  onFeedbackSubmit,
  compact = false,
  showAfterAnswer = true,
}: QuestionFeedbackProps) {
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [selectedType, setSelectedType] = useState<FeedbackType | null>(null);
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  // Check if user has already provided feedback for this question
  const existingFeedback = localStorage.getItem(`feedback_${question.id}`);
  const alreadyRated = existingFeedback !== null;

  const handleQuickFeedback = useCallback(async (type: FeedbackType, quickRating: number) => {
    if (alreadyRated || isSubmitting) return;

    setIsSubmitting(true);
    
    const feedback: QuestionFeedbackData = {
      questionId: question.id,
      type,
      rating: quickRating,
      timestamp: new Date(),
    };

    try {
      await onFeedbackSubmit(feedback);
      
      // Store feedback locally to prevent duplicate submissions
      localStorage.setItem(`feedback_${question.id}`, JSON.stringify(feedback));
      setHasSubmitted(true);
      
    } catch (error) {
      console.error('Error submitting feedback:', error);
    } finally {
      setIsSubmitting(false);
    }
  }, [question.id, onFeedbackSubmit, alreadyRated, isSubmitting]);

  const handleDetailedFeedback = useCallback(async () => {
    if (!selectedType || rating === 0 || isSubmitting) return;

    setIsSubmitting(true);
    
    const feedback: QuestionFeedbackData = {
      questionId: question.id,
      type: selectedType,
      rating,
      comment: comment.trim() || undefined,
      timestamp: new Date(),
    };

    try {
      await onFeedbackSubmit(feedback);
      
      // Store feedback locally
      localStorage.setItem(`feedback_${question.id}`, JSON.stringify(feedback));
      setHasSubmitted(true);
      setShowFeedbackForm(false);
      
    } catch (error) {
      console.error('Error submitting detailed feedback:', error);
    } finally {
      setIsSubmitting(false);
    }
  }, [question.id, selectedType, rating, comment, onFeedbackSubmit, isSubmitting]);

  // Don't show feedback if user already rated or if not showing after answer
  if (alreadyRated || hasSubmitted) {
    return (
      <div className="text-center py-2">
        <p className="text-sm text-green-600">✓ Thank you for your feedback!</p>
      </div>
    );
  }

  if (!showAfterAnswer) {
    return null;
  }

  // Compact version - just thumbs up/down
  if (compact) {
    return (
      <div className="flex items-center justify-center space-x-4 py-3 border-t border-gray-200">
        <span className="text-sm text-gray-600">Was this question helpful?</span>
        <div className="flex space-x-2">
          <button
            onClick={() => handleQuickFeedback(FeedbackType.HELPFUL, 4)}
            disabled={isSubmitting}
            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors disabled:opacity-50"
            title="Helpful"
          >
            👍
          </button>
          <button
            onClick={() => handleQuickFeedback(FeedbackType.NOT_HELPFUL, 2)}
            disabled={isSubmitting}
            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
            title="Not helpful"
          >
            👎
          </button>
        </div>
        {isSubmitting && (
          <div className="text-sm text-gray-500">Submitting...</div>
        )}
      </div>
    );
  }

  // Full feedback form
  return (
    <div className="border-t border-gray-200 bg-gray-50 p-4">
      {!showFeedbackForm ? (
        // Initial feedback options
        <div className="text-center">
          <p className="text-sm text-gray-700 mb-3">How was this question?</p>
          
          {/* Quick feedback buttons */}
          <div className="flex flex-wrap justify-center gap-2 mb-3">
            <button
              onClick={() => handleQuickFeedback(FeedbackType.HELPFUL, 5)}
              disabled={isSubmitting}
              className="px-3 py-1 text-sm bg-green-100 text-green-800 rounded-full hover:bg-green-200 transition-colors disabled:opacity-50"
            >
              👍 Helpful
            </button>
            <button
              onClick={() => handleQuickFeedback(FeedbackType.UNCLEAR, 2)}
              disabled={isSubmitting}
              className="px-3 py-1 text-sm bg-yellow-100 text-yellow-800 rounded-full hover:bg-yellow-200 transition-colors disabled:opacity-50"
            >
              😕 Unclear
            </button>
            <button
              onClick={() => handleQuickFeedback(FeedbackType.TOO_EASY, 3)}
              disabled={isSubmitting}
              className="px-3 py-1 text-sm bg-blue-100 text-blue-800 rounded-full hover:bg-blue-200 transition-colors disabled:opacity-50"
            >
              😴 Too Easy
            </button>
            <button
              onClick={() => handleQuickFeedback(FeedbackType.TOO_HARD, 3)}
              disabled={isSubmitting}
              className="px-3 py-1 text-sm bg-purple-100 text-purple-800 rounded-full hover:bg-purple-200 transition-colors disabled:opacity-50"
            >
              🤯 Too Hard
            </button>
            <button
              onClick={() => handleQuickFeedback(FeedbackType.INCORRECT, 1)}
              disabled={isSubmitting}
              className="px-3 py-1 text-sm bg-red-100 text-red-800 rounded-full hover:bg-red-200 transition-colors disabled:opacity-50"
            >
              ❌ Incorrect
            </button>
          </div>

          {/* Detailed feedback option */}
          <button
            onClick={() => setShowFeedbackForm(true)}
            className="text-sm text-blue-600 hover:text-blue-700 underline"
          >
            Provide detailed feedback
          </button>
          
          {isSubmitting && (
            <div className="mt-2 text-sm text-gray-500">Submitting feedback...</div>
          )}
        </div>
      ) : (
        // Detailed feedback form
        <div className="max-w-md mx-auto">
          <h4 className="font-medium text-gray-900 mb-3">Detailed Feedback</h4>
          
          {/* Feedback type selection */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              What's your main concern?
            </label>
            <select
              value={selectedType || ''}
              onChange={(e) => setSelectedType(e.target.value as FeedbackType)}
              className="w-full p-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="">Select an issue...</option>
              <option value={FeedbackType.HELPFUL}>Question was helpful</option>
              <option value={FeedbackType.NOT_HELPFUL}>Question was not helpful</option>
              <option value={FeedbackType.INCORRECT}>Answer or explanation is incorrect</option>
              <option value={FeedbackType.UNCLEAR}>Question or choices are unclear</option>
              <option value={FeedbackType.TOO_EASY}>Question is too easy</option>
              <option value={FeedbackType.TOO_HARD}>Question is too hard</option>
            </select>
          </div>

          {/* Rating */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Overall rating (1-5 stars)
            </label>
            <div className="flex space-x-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setRating(star)}
                  className={`text-2xl ${
                    star <= rating ? 'text-yellow-400' : 'text-gray-300'
                  } hover:text-yellow-400 transition-colors`}
                >
                  ⭐
                </button>
              ))}
            </div>
          </div>

          {/* Comment */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Additional comments (optional)
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Help us improve this question..."
              className="w-full p-2 border border-gray-300 rounded-lg text-sm resize-none"
              rows={3}
              maxLength={500}
            />
            <div className="text-xs text-gray-500 mt-1">
              {comment.length}/500 characters
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex space-x-3">
            <button
              onClick={handleDetailedFeedback}
              disabled={!selectedType || rating === 0 || isSubmitting}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors text-sm"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
            </button>
            <button
              onClick={() => setShowFeedbackForm(false)}
              disabled={isSubmitting}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Hook for managing question feedback
 */
export function useQuestionFeedback() {
  const submitFeedback = useCallback(async (feedback: QuestionFeedbackData) => {
    try {
      // In a real app, this would send to an API endpoint
      // For now, we'll just store locally and log
      console.log('Question feedback submitted:', feedback);
      
      // Store in localStorage for persistence
      const existingFeedback = JSON.parse(localStorage.getItem('question_feedback') || '[]');
      existingFeedback.push(feedback);
      localStorage.setItem('question_feedback', JSON.stringify(existingFeedback));
      
      // You could also send to an analytics service here
      // await analytics.track('question_feedback', feedback);
      
      return true;
    } catch (error) {
      console.error('Error submitting feedback:', error);
      throw error;
    }
  }, []);

  const getFeedbackStats = useCallback(() => {
    try {
      const feedback = JSON.parse(localStorage.getItem('question_feedback') || '[]');
      return {
        total: feedback.length,
        byType: feedback.reduce((acc: Record<string, number>, item: QuestionFeedbackData) => {
          acc[item.type] = (acc[item.type] || 0) + 1;
          return acc;
        }, {}),
        averageRating: feedback.length > 0 
          ? feedback.reduce((sum: number, item: QuestionFeedbackData) => sum + item.rating, 0) / feedback.length
          : 0,
      };
    } catch (error) {
      console.error('Error getting feedback stats:', error);
      return { total: 0, byType: {}, averageRating: 0 };
    }
  }, []);

  return {
    submitFeedback,
    getFeedbackStats,
  };
}

export default QuestionFeedback;