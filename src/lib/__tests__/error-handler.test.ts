import {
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
} from '../error-handler';

// Mock console methods
const mockConsole = {
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
};

Object.assign(console, mockConsole);

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

describe('Error Handler Utilities', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue('[]');
  });

  describe('Custom Error Classes', () => {
    it('creates APIError with correct properties', () => {
      const error = new APIError('API failed', 500, 'SERVER_ERROR', { detail: 'test' });
      
      expect(error.name).toBe('APIError');
      expect(error.message).toBe('API failed');
      expect(error.statusCode).toBe(500);
      expect(error.code).toBe('SERVER_ERROR');
      expect(error.details).toEqual({ detail: 'test' });
    });

    it('creates NetworkError with default message', () => {
      const error = new NetworkError();
      
      expect(error.name).toBe('NetworkError');
      expect(error.message).toBe('Network connection failed');
    });

    it('creates ValidationError with field', () => {
      const error = new ValidationError('Invalid input', 'email');
      
      expect(error.name).toBe('ValidationError');
      expect(error.message).toBe('Invalid input');
      expect(error.field).toBe('email');
    });

    it('creates QuestionGenerationError with retryable flag', () => {
      const error = new QuestionGenerationError('Generation failed', false);
      
      expect(error.name).toBe('QuestionGenerationError');
      expect(error.retryable).toBe(false);
    });
  });

  describe('getUserFriendlyMessage', () => {
    it('returns exact match for known errors', () => {
      const message = getUserFriendlyMessage('Failed to fetch');
      expect(message).toBe('Unable to connect to the server. Please check your internet connection and try again.');
    });

    it('returns partial match for error messages', () => {
      const message = getUserFriendlyMessage('Rate limit exceeded for API');
      expect(message).toBe('Too many requests. Please wait a moment and try again.');
    });

    it('returns message based on error type', () => {
      const error = new NetworkError('Custom network error');
      const message = getUserFriendlyMessage(error);
      expect(message).toBe('Network connection failed. Please check your internet connection.');
    });

    it('returns default message for unknown errors', () => {
      const message = getUserFriendlyMessage('Unknown custom error');
      expect(message).toBe('An unexpected error occurred. Please try again or refresh the page.');
    });
  });

  describe('getErrorSeverity', () => {
    it('returns CRITICAL for TypeError', () => {
      const error = new TypeError('Type error');
      expect(getErrorSeverity(error)).toBe(ErrorSeverity.CRITICAL);
    });

    it('returns HIGH for 5xx API errors', () => {
      const error = new APIError('Server error', 500);
      expect(getErrorSeverity(error)).toBe(ErrorSeverity.HIGH);
    });

    it('returns MEDIUM for 4xx API errors', () => {
      const error = new APIError('Bad request', 400);
      expect(getErrorSeverity(error)).toBe(ErrorSeverity.MEDIUM);
    });

    it('returns LOW for validation errors', () => {
      const error = new ValidationError('Invalid input');
      expect(getErrorSeverity(error)).toBe(ErrorSeverity.LOW);
    });

    it('returns MEDIUM for unknown errors', () => {
      const error = new Error('Unknown error');
      expect(getErrorSeverity(error)).toBe(ErrorSeverity.MEDIUM);
    });
  });

  describe('logError', () => {
    it('logs error with appropriate console method based on severity', () => {
      const error = new Error('Test error');
      
      logError(error, { component: 'TestComponent' }, ErrorSeverity.CRITICAL);
      expect(mockConsole.error).toHaveBeenCalledWith('CRITICAL ERROR:', expect.any(Object));

      logError(error, { component: 'TestComponent' }, ErrorSeverity.HIGH);
      expect(mockConsole.error).toHaveBeenCalledWith('HIGH SEVERITY ERROR:', expect.any(Object));

      logError(error, { component: 'TestComponent' }, ErrorSeverity.MEDIUM);
      expect(mockConsole.warn).toHaveBeenCalledWith('MEDIUM SEVERITY ERROR:', expect.any(Object));

      logError(error, { component: 'TestComponent' }, ErrorSeverity.LOW);
      expect(mockConsole.info).toHaveBeenCalledWith('LOW SEVERITY ERROR:', expect.any(Object));
    });

    it('stores error in localStorage in development', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      const error = new Error('Test error');
      logError(error, { component: 'TestComponent' });

      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
        'app_errors',
        expect.stringContaining('Test error')
      );

      process.env.NODE_ENV = originalEnv;
    });

    it('includes context information in log', () => {
      const error = new Error('Test error');
      const context = {
        component: 'TestComponent',
        action: 'test_action',
        additionalData: { key: 'value' },
      };

      logError(error, context);

      expect(mockConsole.warn).toHaveBeenCalledWith(
        'MEDIUM SEVERITY ERROR:',
        expect.objectContaining({
          context: expect.objectContaining({
            component: 'TestComponent',
            action: 'test_action',
            additionalData: { key: 'value' },
            timestamp: expect.any(Date),
          }),
        })
      );
    });
  });

  describe('handleAPIResponse', () => {
    it('returns parsed JSON for successful response', async () => {
      const mockResponse = {
        ok: true,
        json: jest.fn().mockResolvedValue({ data: 'test' }),
      } as any;

      const result = await handleAPIResponse(mockResponse);
      expect(result).toEqual({ data: 'test' });
    });

    it('throws APIError for failed response with JSON error', async () => {
      const mockResponse = {
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: jest.fn().mockResolvedValue({ error: 'Invalid input' }),
      } as any;

      await expect(handleAPIResponse(mockResponse)).rejects.toThrow(APIError);
      await expect(handleAPIResponse(mockResponse)).rejects.toThrow('Invalid input');
    });

    it('throws APIError for failed response without JSON', async () => {
      const mockResponse = {
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: jest.fn().mockRejectedValue(new Error('Not JSON')),
      } as any;

      await expect(handleAPIResponse(mockResponse)).rejects.toThrow(APIError);
    });

    it('throws APIError for invalid JSON response', async () => {
      const mockResponse = {
        ok: true,
        status: 200,
        json: jest.fn().mockRejectedValue(new Error('Invalid JSON')),
      } as any;

      await expect(handleAPIResponse(mockResponse)).rejects.toThrow(APIError);
      await expect(handleAPIResponse(mockResponse)).rejects.toThrow('Invalid response format from server');
    });
  });

  describe('retryOperation', () => {
    it('returns result on first success', async () => {
      const operation = jest.fn().mockResolvedValue('success');
      
      const result = await retryOperation(operation, 3);
      
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('retries on failure and eventually succeeds', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('Fail 1'))
        .mockRejectedValueOnce(new Error('Fail 2'))
        .mockResolvedValue('success');
      
      const result = await retryOperation(operation, 3, 10);
      
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('throws error after max retries', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Always fails'));
      
      await expect(retryOperation(operation, 2, 10)).rejects.toThrow('Always fails');
      expect(operation).toHaveBeenCalledTimes(2);
    });

    it('does not retry validation errors', async () => {
      const operation = jest.fn().mockRejectedValue(new ValidationError('Invalid'));
      
      await expect(retryOperation(operation, 3)).rejects.toThrow(ValidationError);
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('does not retry 4xx API errors', async () => {
      const operation = jest.fn().mockRejectedValue(new APIError('Bad request', 400));
      
      await expect(retryOperation(operation, 3)).rejects.toThrow(APIError);
      expect(operation).toHaveBeenCalledTimes(1);
    });
  });

  describe('safeAsync', () => {
    it('returns result on success', async () => {
      const operation = jest.fn().mockResolvedValue('success');
      
      const result = await safeAsync(operation);
      
      expect(result).toBe('success');
    });

    it('returns fallback on error', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Failed'));
      
      const result = await safeAsync(operation, 'fallback');
      
      expect(result).toBe('fallback');
    });

    it('returns undefined when no fallback provided', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Failed'));
      
      const result = await safeAsync(operation);
      
      expect(result).toBeUndefined();
    });

    it('logs error with context', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Failed'));
      const context = { component: 'TestComponent' };
      
      await safeAsync(operation, undefined, context);
      
      expect(mockConsole.warn).toHaveBeenCalled();
    });
  });

  describe('createErrorHandler', () => {
    it('returns function that logs errors with component name', () => {
      const handler = createErrorHandler('TestComponent');
      const error = new Error('Test error');
      
      handler(error, { componentStack: 'stack' });
      
      expect(mockConsole.warn).toHaveBeenCalledWith(
        'MEDIUM SEVERITY ERROR:',
        expect.objectContaining({
          context: expect.objectContaining({
            component: 'TestComponent',
            action: 'component_error',
          }),
        })
      );
    });
  });

  describe('isRetryableError', () => {
    it('returns true for network errors', () => {
      expect(isRetryableError(new NetworkError())).toBe(true);
    });

    it('returns true for retryable question generation errors', () => {
      expect(isRetryableError(new QuestionGenerationError('Failed', true))).toBe(true);
    });

    it('returns false for non-retryable question generation errors', () => {
      expect(isRetryableError(new QuestionGenerationError('Failed', false))).toBe(false);
    });

    it('returns true for 5xx API errors', () => {
      expect(isRetryableError(new APIError('Server error', 500))).toBe(true);
    });

    it('returns false for 4xx API errors', () => {
      expect(isRetryableError(new APIError('Bad request', 400))).toBe(false);
    });

    it('returns false for validation errors', () => {
      expect(isRetryableError(new ValidationError('Invalid'))).toBe(false);
    });

    it('returns false for storage errors', () => {
      expect(isRetryableError(new StorageError('Storage full'))).toBe(false);
    });

    it('returns true for unknown errors', () => {
      expect(isRetryableError(new Error('Unknown'))).toBe(true);
    });
  });
});