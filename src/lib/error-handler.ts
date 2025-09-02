/**
 * Error handling utilities for the Canadian Drone Quiz App
 * Provides consistent error handling, user-friendly messages, and error reporting
 */

/**
 * Custom error types for different scenarios
 */
export class APIError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public code?: string,
    public details?: any
  ) {
    super(message);
    this.name = 'APIError';
  }
}

export class NetworkError extends Error {
  constructor(message: string = 'Network connection failed') {
    super(message);
    this.name = 'NetworkError';
  }
}

export class ValidationError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageError';
  }
}

export class QuestionGenerationError extends Error {
  constructor(message: string, public retryable: boolean = true) {
    super(message);
    this.name = 'QuestionGenerationError';
  }
}

/**
 * Error severity levels
 */
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

/**
 * Error context for better debugging and user experience
 */
export interface ErrorContext {
  component?: string;
  action?: string;
  userId?: string;
  sessionId?: string;
  timestamp: Date;
  userAgent?: string;
  url?: string;
  additionalData?: Record<string, any>;
}

/**
 * User-friendly error messages mapping
 */
const ERROR_MESSAGES: Record<string, string> = {
  // Network errors
  'Failed to fetch': 'Unable to connect to the server. Please check your internet connection and try again.',
  'NetworkError': 'Network connection failed. Please check your internet connection.',
  
  // API errors
  'Rate limit exceeded': 'Too many requests. Please wait a moment and try again.',
  'Unauthorized': 'Access denied. Please refresh the page and try again.',
  'Forbidden': 'You don\'t have permission to perform this action.',
  'Not Found': 'The requested resource was not found.',
  'Internal Server Error': 'Server error occurred. Please try again later.',
  
  // Storage errors
  'QuotaExceededError': 'Browser storage is full. Please clear some data and try again.',
  'Storage not available': 'Browser storage is not available. Some features may not work properly.',
  
  // Question generation errors
  'No questions available': 'No questions are available for this topic. Please try a different topic or difficulty level.',
  'Question generation failed': 'Unable to generate questions at the moment. Please try again later.',
  
  // Validation errors
  'Invalid input': 'Please check your input and try again.',
  'Missing required field': 'Please fill in all required fields.',
  
  // Default fallback
  'Unknown error': 'An unexpected error occurred. Please try again or refresh the page.',
};

/**
 * Get user-friendly error message
 */
export function getUserFriendlyMessage(error: Error | string): string {
  const errorMessage = typeof error === 'string' ? error : error.message;
  
  // Check for exact matches first
  if (ERROR_MESSAGES[errorMessage]) {
    return ERROR_MESSAGES[errorMessage];
  }
  
  // Check for partial matches
  for (const [key, message] of Object.entries(ERROR_MESSAGES)) {
    if (errorMessage.toLowerCase().includes(key.toLowerCase())) {
      return message;
    }
  }
  
  // Check error type
  if (error instanceof Error) {
    if (ERROR_MESSAGES[error.name]) {
      return ERROR_MESSAGES[error.name];
    }
  }
  
  // Return default message
  return ERROR_MESSAGES['Unknown error'];
}

/**
 * Determine error severity based on error type and context
 */
export function getErrorSeverity(error: Error, context?: ErrorContext): ErrorSeverity {
  // Critical errors that break core functionality
  if (error instanceof TypeError || error instanceof ReferenceError) {
    return ErrorSeverity.CRITICAL;
  }
  
  // High severity for API errors that affect user experience
  if (error instanceof APIError) {
    if (error.statusCode >= 500) {
      return ErrorSeverity.HIGH;
    }
    if (error.statusCode >= 400) {
      return ErrorSeverity.MEDIUM;
    }
  }
  
  // Network errors are medium severity
  if (error instanceof NetworkError) {
    return ErrorSeverity.MEDIUM;
  }
  
  // Storage errors can be high if they affect core functionality
  if (error instanceof StorageError) {
    return ErrorSeverity.HIGH;
  }
  
  // Question generation errors are medium (user can retry)
  if (error instanceof QuestionGenerationError) {
    return ErrorSeverity.MEDIUM;
  }
  
  // Validation errors are low severity
  if (error instanceof ValidationError) {
    return ErrorSeverity.LOW;
  }
  
  // Default to medium severity
  return ErrorSeverity.MEDIUM;
}

/**
 * Enhanced error logging with context
 */
export function logError(
  error: Error, 
  context?: Partial<ErrorContext>,
  severity?: ErrorSeverity
) {
  const errorContext: ErrorContext = {
    timestamp: new Date(),
    userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined,
    url: typeof window !== 'undefined' ? window.location.href : undefined,
    ...context,
  };
  
  const errorSeverity = severity || getErrorSeverity(error, errorContext);
  
  const logData = {
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack,
    },
    severity: errorSeverity,
    context: errorContext,
  };
  
  // Log to console with appropriate level
  switch (errorSeverity) {
    case ErrorSeverity.CRITICAL:
      console.error('CRITICAL ERROR:', logData);
      break;
    case ErrorSeverity.HIGH:
      console.error('HIGH SEVERITY ERROR:', logData);
      break;
    case ErrorSeverity.MEDIUM:
      console.warn('MEDIUM SEVERITY ERROR:', logData);
      break;
    case ErrorSeverity.LOW:
      console.info('LOW SEVERITY ERROR:', logData);
      break;
  }
  
  // In production, you might want to send to an error reporting service
  if (process.env.NODE_ENV === 'production' && errorSeverity !== ErrorSeverity.LOW) {
    // Example: sendToErrorReportingService(logData);
  }
  
  // Store error locally for debugging (development only)
  if (process.env.NODE_ENV === 'development') {
    try {
      const errors = JSON.parse(localStorage.getItem('app_errors') || '[]');
      errors.push(logData);
      // Keep only last 50 errors
      if (errors.length > 50) {
        errors.splice(0, errors.length - 50);
      }
      localStorage.setItem('app_errors', JSON.stringify(errors));
    } catch (storageError) {
      console.warn('Could not store error to localStorage:', storageError);
    }
  }
}

/**
 * API error handler for fetch requests
 */
export async function handleAPIResponse(response: Response): Promise<any> {
  if (!response.ok) {
    let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
    let errorDetails: any = null;
    
    try {
      const errorData = await response.json();
      errorMessage = errorData.error || errorData.message || errorMessage;
      errorDetails = errorData.details || errorData;
    } catch (parseError) {
      // Response doesn't contain JSON, use status text
    }
    
    throw new APIError(
      errorMessage,
      response.status,
      response.status.toString(),
      errorDetails
    );
  }
  
  try {
    return await response.json();
  } catch (parseError) {
    throw new APIError(
      'Invalid response format from server',
      response.status,
      'PARSE_ERROR'
    );
  }
}

/**
 * Retry mechanism for failed operations
 */
export async function retryOperation<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  delay: number = 1000,
  backoffMultiplier: number = 2
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // Don't retry on certain error types
      if (error instanceof ValidationError || 
          (error instanceof APIError && error.statusCode >= 400 && error.statusCode < 500)) {
        throw error;
      }
      
      // If this was the last attempt, throw the error
      if (attempt === maxRetries) {
        break;
      }
      
      // Wait before retrying with exponential backoff
      const waitTime = delay * Math.pow(backoffMultiplier, attempt - 1);
      await new Promise(resolve => setTimeout(resolve, waitTime));
      
      logError(lastError, {
        action: 'retry_operation',
        additionalData: { attempt, maxRetries, waitTime },
      });
    }
  }
  
  throw lastError!;
}

/**
 * Safe async operation wrapper
 */
export async function safeAsync<T>(
  operation: () => Promise<T>,
  fallback?: T,
  context?: Partial<ErrorContext>
): Promise<T | undefined> {
  try {
    return await operation();
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    logError(err, context);
    return fallback;
  }
}

/**
 * Error boundary helper for React components
 */
export function createErrorHandler(componentName: string) {
  return (error: Error, errorInfo?: any) => {
    logError(error, {
      component: componentName,
      action: 'component_error',
      additionalData: errorInfo,
    });
  };
}

/**
 * Check if error is retryable
 */
export function isRetryableError(error: Error): boolean {
  if (error instanceof NetworkError) return true;
  if (error instanceof QuestionGenerationError) return error.retryable;
  if (error instanceof APIError) {
    // Retry on server errors but not client errors
    return error.statusCode >= 500;
  }
  
  // Don't retry validation or storage errors
  if (error instanceof ValidationError || error instanceof StorageError) {
    return false;
  }
  
  return true;
}

export default {
  APIError,
  NetworkError,
  ValidationError,
  StorageError,
  QuestionGenerationError,
  ErrorSeverity,
  getUserFriendlyMessage,
  getErrorSeverity,
  logError,
  handleAPIResponse,
  retryOperation,
  safeAsync,
  createErrorHandler,
  isRetryableError,
};