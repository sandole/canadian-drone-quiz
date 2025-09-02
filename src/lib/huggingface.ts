import { env } from './env';
import { Question, QuizTopic, DifficultyLevel } from '@/types';

/**
 * Configuration for HuggingFace API integration
 */
const HUGGINGFACE_CONFIG = {
  baseUrl: 'https://api-inference.huggingface.co/models',
  model: 'microsoft/DialoGPT-medium', // Free tier model for text generation
  maxRetries: 3,
  retryDelay: 1000, // 1 second base delay
  timeout: 30000, // 30 seconds
  maxTokens: 800, // Increased for structured JSON responses
  rateLimitDelay: 2000, // Delay between requests to avoid rate limits
} as const;

/**
 * Error types for HuggingFace API operations
 */
export class HuggingFaceError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public retryable: boolean = false
  ) {
    super(message);
    this.name = 'HuggingFaceError';
  }
}

export class RateLimitError extends HuggingFaceError {
  constructor(message: string = 'Rate limit exceeded') {
    super(message, 429, true);
    this.name = 'RateLimitError';
  }
}

/**
 * Interface for HuggingFace API response
 */
interface HuggingFaceResponse {
  generated_text?: string;
  error?: string;
}

/**
 * Interface for question generation request
 */
export interface QuestionGenerationRequest {
  content: string;
  topic: QuizTopic;
  difficulty: DifficultyLevel;
  regulation: string;
  sourceChunkId: string;
}

/**
 * Interface for generated question response
 */
export interface GeneratedQuestionResponse {
  question: string;
  choices: string[];
  correct: number;
  explanation: string;
}

/**
 * Sleep utility for retry delays
 */
const sleep = (ms: number): Promise<void> => 
  new Promise(resolve => setTimeout(resolve, ms));

/**
 * Track API usage to stay within free tier limits
 */
class APIUsageTracker {
  private static instance: APIUsageTracker;
  private monthlyUsage: number = 0;
  private lastResetDate: Date = new Date();
  private readonly MONTHLY_LIMIT = 30000; // 30K characters per month

  static getInstance(): APIUsageTracker {
    if (!APIUsageTracker.instance) {
      APIUsageTracker.instance = new APIUsageTracker();
    }
    return APIUsageTracker.instance;
  }

  private resetIfNewMonth(): void {
    const now = new Date();
    if (now.getMonth() !== this.lastResetDate.getMonth() || 
        now.getFullYear() !== this.lastResetDate.getFullYear()) {
      this.monthlyUsage = 0;
      this.lastResetDate = now;
    }
  }

  canMakeRequest(estimatedTokens: number): boolean {
    this.resetIfNewMonth();
    return (this.monthlyUsage + estimatedTokens) <= this.MONTHLY_LIMIT;
  }

  recordUsage(tokens: number): void {
    this.resetIfNewMonth();
    this.monthlyUsage += tokens;
  }

  getRemainingQuota(): number {
    this.resetIfNewMonth();
    return Math.max(0, this.MONTHLY_LIMIT - this.monthlyUsage);
  }
}

/**
 * Calculate exponential backoff delay
 */
const getRetryDelay = (attempt: number, baseDelay: number): number => 
  baseDelay * Math.pow(2, attempt - 1);/*
*
 * Generate optimized prompt for multiple choice question generation
 */
export function generateQuestionPrompt(
  content: string,
  topic: QuizTopic,
  difficulty: DifficultyLevel,
  regulation: string
): string {
  const difficultyInstructions = {
    [DifficultyLevel.BASIC]: 'Create a straightforward question testing basic understanding of the regulation.',
    [DifficultyLevel.INTERMEDIATE]: 'Create a question requiring application of the regulation to common scenarios.',
    [DifficultyLevel.ADVANCED]: 'Create a complex question involving multiple regulations or edge cases.'
  };

  const topicContext = {
    [QuizTopic.AIRSPACE]: 'Focus on airspace classifications, restrictions, and flight permissions.',
    [QuizTopic.ALTITUDE_LIMITS]: 'Focus on maximum altitude limits, height restrictions, and measurement requirements.',
    [QuizTopic.WEATHER]: 'Focus on weather minimums, visibility requirements, and weather-related restrictions.',
    [QuizTopic.SAFETY]: 'Focus on safety procedures, emergency protocols, and risk management.',
    [QuizTopic.OPERATIONS]: 'Focus on operational procedures, flight planning, and operational limitations.',
    [QuizTopic.EQUIPMENT]: 'Focus on equipment requirements, technical specifications, and maintenance.',
    [QuizTopic.REGISTRATION]: 'Focus on registration requirements, marking, and documentation.',
    [QuizTopic.PILOT_CERTIFICATION]: 'Focus on pilot qualifications, training requirements, and certification.'
  };

  return `Based on the following Canadian drone regulation content, generate a multiple choice question for drone pilot certification study.

REGULATION: ${regulation}
TOPIC: ${topic}
DIFFICULTY: ${difficulty}
CONTEXT: ${topicContext[topic]}
INSTRUCTION: ${difficultyInstructions[difficulty]}

CONTENT:
${content}

Generate a response in the following JSON format:
{
  "question": "Clear, specific question text",
  "choices": ["Choice A", "Choice B", "Choice C", "Choice D"],
  "correct": 0,
  "explanation": "Detailed explanation referencing ${regulation}"
}

Requirements:
- Question must be directly based on the provided regulation content
- Include exactly 4 answer choices
- Only one choice should be correct
- Incorrect choices should be plausible but clearly wrong
- Explanation must cite the specific regulation (${regulation})
- Use clear, professional language appropriate for pilot certification
- Avoid ambiguous wording or trick questions`;
}

/**
 * Make HTTP request to HuggingFace Inference API with retry logic
 */
async function makeHuggingFaceRequest(
  prompt: string,
  attempt: number = 1
): Promise<HuggingFaceResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), HUGGINGFACE_CONFIG.timeout);

  try {
    const response = await fetch(
      `${HUGGINGFACE_CONFIG.baseUrl}/${HUGGINGFACE_CONFIG.model}`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${env.HUGGINGFACE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: prompt,
          parameters: {
            max_new_tokens: HUGGINGFACE_CONFIG.maxTokens,
            temperature: 0.7,
            do_sample: true,
            return_full_text: false,
          },
        }),
        signal: controller.signal,
      }
    );

    clearTimeout(timeoutId);

    if (!response.ok) {
      if (response.status === 429) {
        throw new RateLimitError(`Rate limit exceeded (attempt ${attempt})`);
      }
      
      const errorText = await response.text();
      throw new HuggingFaceError(
        `API request failed: ${response.status} ${response.statusText} - ${errorText}`,
        response.status,
        response.status >= 500 // Server errors are retryable
      );
    }

    const data = await response.json();
    return data;

  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error instanceof HuggingFaceError) {
      throw error;
    }
    
    if (error instanceof Error && error.name === 'AbortError') {
      throw new HuggingFaceError('Request timeout', 408, true);
    }
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    throw new HuggingFaceError(
      `Network error: ${errorMessage}`,
      undefined,
      true
    );
  }
}/**
 
* Validate generated question response format
 */
export function validateGeneratedQuestion(
  response: any
): GeneratedQuestionResponse {
  if (!response || typeof response !== 'object') {
    throw new Error('Invalid response format: expected object');
  }

  const { question, choices, correct, explanation } = response;

  // Validate question
  if (!question || typeof question !== 'string' || question.trim().length === 0) {
    throw new Error('Invalid question: must be a non-empty string');
  }

  // Validate choices
  if (!Array.isArray(choices) || choices.length !== 4) {
    throw new Error('Invalid choices: must be an array of exactly 4 strings');
  }

  for (let i = 0; i < choices.length; i++) {
    if (!choices[i] || typeof choices[i] !== 'string' || choices[i].trim().length === 0) {
      throw new Error(`Invalid choice ${i}: must be a non-empty string`);
    }
  }

  // Validate correct answer index
  if (typeof correct !== 'number' || correct < 0 || correct > 3 || !Number.isInteger(correct)) {
    throw new Error('Invalid correct answer: must be an integer between 0 and 3');
  }

  // Validate explanation
  if (!explanation || typeof explanation !== 'string' || explanation.trim().length === 0) {
    throw new Error('Invalid explanation: must be a non-empty string');
  }

  // Check for duplicate choices
  const uniqueChoices = new Set(choices.map(choice => choice.trim().toLowerCase()));
  if (uniqueChoices.size !== 4) {
    throw new Error('Invalid choices: all choices must be unique');
  }

  return {
    question: question.trim(),
    choices: choices.map(choice => choice.trim()),
    correct,
    explanation: explanation.trim(),
  };
}

/**
 * Parse JSON response from HuggingFace API
 */
function parseGeneratedResponse(responseText: string): any {
  try {
    // Clean the response text
    const cleanedText = responseText.trim();
    
    // Try to parse the entire response as JSON first
    try {
      return JSON.parse(cleanedText);
    } catch {
      // If that fails, try to extract JSON from the response text
      const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON object found in response');
      }

      // Clean up common formatting issues
      let jsonText = jsonMatch[0];
      
      // Remove any trailing text after the JSON
      const lastBrace = jsonText.lastIndexOf('}');
      if (lastBrace !== -1) {
        jsonText = jsonText.substring(0, lastBrace + 1);
      }

      return JSON.parse(jsonText);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown parsing error';
    throw new Error(`Failed to parse JSON response: ${errorMessage}. Response: ${responseText.substring(0, 200)}...`);
  }
}

/**
 * Generate a multiple choice question using HuggingFace API with retry logic
 */
export async function generateQuestion(
  request: QuestionGenerationRequest
): Promise<Question> {
  const { content, topic, difficulty, regulation, sourceChunkId } = request;
  
  // Validate input
  if (!content || content.trim().length === 0) {
    throw new Error('Content is required for question generation');
  }

  if (!env.HUGGINGFACE_API_KEY) {
    throw new Error('HuggingFace API key is not configured');
  }

  // Check API usage limits
  const usageTracker = APIUsageTracker.getInstance();
  const prompt = generateQuestionPrompt(content, topic, difficulty, regulation);
  const estimatedTokens = prompt.length + HUGGINGFACE_CONFIG.maxTokens;
  
  if (!usageTracker.canMakeRequest(estimatedTokens)) {
    throw new HuggingFaceError(
      `Monthly API quota exceeded. Remaining: ${usageTracker.getRemainingQuota()} characters`,
      429,
      false
    );
  }

  let lastError: Error | undefined;

  // Retry logic with exponential backoff
  for (let attempt = 1; attempt <= HUGGINGFACE_CONFIG.maxRetries; attempt++) {
    try {
      const response = await makeHuggingFaceRequest(prompt, attempt);
      
      if (response.error) {
        throw new HuggingFaceError(`API error: ${response.error}`);
      }

      if (!response.generated_text) {
        throw new HuggingFaceError('No generated text in response');
      }

      // Parse and validate the generated question
      const parsedResponse = parseGeneratedResponse(response.generated_text);
      const validatedQuestion = validateGeneratedQuestion(parsedResponse);

      // Record API usage
      usageTracker.recordUsage(estimatedTokens);

      // Create the complete Question object
      const question: Question = {
        id: `${topic}_${difficulty}_${Date.now()}`,
        topic,
        difficulty,
        question: validatedQuestion.question,
        choices: validatedQuestion.choices,
        correct: validatedQuestion.correct,
        explanation: validatedQuestion.explanation,
        regulation,
        sourceChunkId,
        metadata: {
          createdAt: new Date(),
          lastValidated: new Date(),
          accuracyScore: 1.0, // Initial score, will be updated based on usage
          usageCount: 0,
          userFeedback: [],
        },
      };

      return question;

    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // Don't retry for non-retryable errors
      if (error instanceof HuggingFaceError && !error.retryable) {
        throw error;
      }

      // Don't retry on the last attempt
      if (attempt === HUGGINGFACE_CONFIG.maxRetries) {
        break;
      }

      // Wait before retrying (exponential backoff)
      const delay = getRetryDelay(attempt, HUGGINGFACE_CONFIG.retryDelay);
      await sleep(delay);
    }
  }

  const errorMessage = lastError ? lastError.message : 'Unknown error occurred';
  throw new HuggingFaceError(
    `Failed to generate question after ${HUGGINGFACE_CONFIG.maxRetries} attempts: ${errorMessage}`,
    undefined,
    false
  );
}

/**
 * Batch generate multiple questions with rate limiting
 */
export async function generateQuestions(
  requests: QuestionGenerationRequest[],
  batchSize: number = 2, // Reduced batch size for better rate limiting
  delayBetweenBatches: number = 3000 // Increased delay
): Promise<Question[]> {
  const results: Question[] = [];
  const errors: Error[] = [];

  // Process requests in batches to avoid rate limiting
  for (let i = 0; i < requests.length; i += batchSize) {
    const batch = requests.slice(i, i + batchSize);
    
    // Process batch concurrently
    const batchPromises = batch.map(async (request) => {
      try {
        return await generateQuestion(request);
      } catch (error) {
        const errorObj = error instanceof Error ? error : new Error(String(error));
        errors.push(errorObj);
        return null;
      }
    });

    const batchResults = await Promise.all(batchPromises);
    
    // Add successful results
    batchResults.forEach(result => {
      if (result) {
        results.push(result);
      }
    });

    // Wait between batches (except for the last batch)
    if (i + batchSize < requests.length) {
      await sleep(delayBetweenBatches);
    }
  }

  // Log errors for monitoring
  if (errors.length > 0) {
    console.warn(`Generated ${results.length} questions with ${errors.length} errors:`, errors);
  }

  return results;
}

/**
 * Get current API usage statistics
 */
export function getAPIUsageStats(): {
  remainingQuota: number;
  monthlyLimit: number;
  usagePercentage: number;
} {
  const tracker = APIUsageTracker.getInstance();
  const remaining = tracker.getRemainingQuota();
  const limit = 30000; // Monthly limit
  const used = limit - remaining;
  
  return {
    remainingQuota: remaining,
    monthlyLimit: limit,
    usagePercentage: Math.round((used / limit) * 100)
  };
}

/**
 * Test HuggingFace API connection and configuration
 */
export async function testAPIConnection(): Promise<{
  success: boolean;
  message: string;
  usageStats?: ReturnType<typeof getAPIUsageStats>;
}> {
  try {
    if (!env.HUGGINGFACE_API_KEY) {
      return {
        success: false,
        message: 'HuggingFace API key is not configured'
      };
    }

    // Test with a minimal request
    const testRequest: QuestionGenerationRequest = {
      content: 'Test regulation content about drone altitude limits.',
      topic: QuizTopic.ALTITUDE_LIMITS,
      difficulty: DifficultyLevel.BASIC,
      regulation: 'CAR 901.40',
      sourceChunkId: 'test-chunk'
    };

    const question = await generateQuestion(testRequest);
    
    return {
      success: true,
      message: 'API connection successful',
      usageStats: getAPIUsageStats()
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      message: `API connection failed: ${errorMessage}`,
      usageStats: getAPIUsageStats()
    };
  }
}