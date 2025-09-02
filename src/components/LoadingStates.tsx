'use client';

import React from 'react';

/**
 * Generic loading spinner component
 */
export function LoadingSpinner({ size = 'md', className = '' }: { 
  size?: 'sm' | 'md' | 'lg'; 
  className?: string; 
}) {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12',
  };

  return (
    <div className={`animate-spin rounded-full border-2 border-gray-300 border-t-blue-600 ${sizeClasses[size]} ${className}`} />
  );
}

/**
 * Loading state for quiz initialization
 */
export function QuizLoadingState({ message = 'Loading quiz...' }: { message?: string }) {
  return (
    <div className="w-full max-w-4xl mx-auto p-6">
      <div className="text-center">
        <LoadingSpinner size="lg" className="mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Loading Quiz</h2>
        <p className="text-gray-600">{message}</p>
        
        {/* Progress dots animation */}
        <div className="flex justify-center space-x-1 mt-4">
          <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse"></div>
          <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
          <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
        </div>
      </div>
    </div>
  );
}

/**
 * Skeleton loader for question cards
 */
export function QuestionCardSkeleton() {
  return (
    <div className="w-full max-w-4xl mx-auto bg-white rounded-lg shadow-lg border border-gray-200 animate-pulse">
      {/* Header skeleton */}
      <div className="p-4 sm:p-6 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="h-6 w-20 bg-gray-200 rounded-full"></div>
            <div className="h-6 w-16 bg-gray-200 rounded-full"></div>
          </div>
          <div className="h-4 w-24 bg-gray-200 rounded"></div>
        </div>
        
        {/* Question text skeleton */}
        <div className="space-y-2">
          <div className="h-5 bg-gray-200 rounded w-full"></div>
          <div className="h-5 bg-gray-200 rounded w-3/4"></div>
        </div>
      </div>

      {/* Answer choices skeleton */}
      <div className="p-4 sm:p-6">
        <div className="space-y-3">
          {[1, 2, 3, 4].map((index) => (
            <div key={index} className="p-4 border-2 border-gray-200 rounded-lg">
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 bg-gray-200 rounded-full flex-shrink-0 mt-0.5"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-full"></div>
                  <div className="h-4 bg-gray-200 rounded w-2/3"></div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Submit button skeleton */}
        <div className="mt-6 flex justify-center">
          <div className="h-12 w-32 bg-gray-200 rounded-lg"></div>
        </div>
      </div>
    </div>
  );
}

/**
 * Skeleton loader for topic selector
 */
export function TopicSelectorSkeleton() {
  return (
    <div className="w-full max-w-4xl mx-auto p-6">
      <div className="text-center mb-8">
        <div className="h-8 w-64 bg-gray-200 rounded mx-auto mb-4"></div>
        <div className="h-4 w-96 bg-gray-200 rounded mx-auto"></div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3, 4, 5, 6].map((index) => (
          <div key={index} className="bg-white rounded-lg shadow-lg border border-gray-200 p-6 animate-pulse">
            <div className="text-center mb-4">
              <div className="w-12 h-12 bg-gray-200 rounded-full mx-auto mb-3"></div>
              <div className="h-6 w-24 bg-gray-200 rounded mx-auto mb-2"></div>
              <div className="h-4 w-32 bg-gray-200 rounded mx-auto"></div>
            </div>
            
            <div className="space-y-2 mb-4">
              <div className="h-3 bg-gray-200 rounded w-full"></div>
              <div className="h-3 bg-gray-200 rounded w-3/4"></div>
            </div>
            
            <div className="flex justify-between text-xs mb-4">
              <div className="h-3 w-16 bg-gray-200 rounded"></div>
              <div className="h-3 w-20 bg-gray-200 rounded"></div>
            </div>
            
            <div className="h-10 bg-gray-200 rounded-lg"></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Loading state for API calls with progress
 */
export function APILoadingState({ 
  message = 'Processing...', 
  progress,
  showProgress = false 
}: { 
  message?: string; 
  progress?: number;
  showProgress?: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center p-6">
      <LoadingSpinner size="lg" className="mb-4" />
      <h3 className="text-lg font-medium text-gray-900 mb-2">{message}</h3>
      
      {showProgress && progress !== undefined && (
        <div className="w-64 bg-gray-200 rounded-full h-2 mb-2">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          ></div>
        </div>
      )}
      
      <p className="text-sm text-gray-600 text-center">
        This may take a few moments...
      </p>
    </div>
  );
}

/**
 * Inline loading state for buttons
 */
export function ButtonLoadingState({ 
  children, 
  loading = false, 
  disabled = false,
  className = '',
  ...props 
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { 
  loading?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`relative ${className} ${loading ? 'cursor-not-allowed' : ''}`}
    >
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <LoadingSpinner size="sm" />
        </div>
      )}
      <span className={loading ? 'opacity-0' : 'opacity-100'}>
        {children}
      </span>
    </button>
  );
}

/**
 * Loading overlay for existing content
 */
export function LoadingOverlay({ 
  show = false, 
  message = 'Loading...', 
  children 
}: { 
  show?: boolean; 
  message?: string; 
  children: React.ReactNode; 
}) {
  return (
    <div className="relative">
      {children}
      {show && (
        <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center z-10 rounded-lg">
          <div className="text-center">
            <LoadingSpinner size="lg" className="mb-2" />
            <p className="text-gray-600 text-sm">{message}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default {
  LoadingSpinner,
  QuizLoadingState,
  QuestionCardSkeleton,
  TopicSelectorSkeleton,
  APILoadingState,
  ButtonLoadingState,
  LoadingOverlay,
};