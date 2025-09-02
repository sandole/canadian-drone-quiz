import { NextRequest, NextResponse } from 'next/server';
import { Question, QuizTopic, DifficultyLevel } from '@/types';
import { storage } from '@/lib/storage';
import { 
  generateQuestion, 
  generateQuestions, 
  QuestionGenerationRequest,
  HuggingFaceError,
  RateLimitError,
  getAPIUsageStats
} from '@/lib/huggingface';

/**
 * Request body interface for question generation
 */
interface GenerateQuestionRequest {
  content: string;
  topic: QuizTopic;
  difficulty: DifficultyLevel;
  regulation: string;
  sourceChunkId: string;
  count?: number; // Number of questions to generate (default: 1, max: 5)
}

/**
 * Response interface for question generation
 */
interface GenerateQuestionResponse {
  success: boolean;
  questions: Question[];
  metadata: {
    generated: number;
    failed: number;
    cached: boolean;
    qualityScores: number[];
    apiUsage: ReturnType<typeof getAPIUsageStats>;
  };
  errors?: string[];
}

/**
 * Quality scoring for generated questions
 */
function calculateQuestionQuality(question: Question): number {
  let score = 1.0;
  
  // Check question length (optimal: 10-100 characters)
  const questionLength = question.question.length;
  if (questionLength < 10 || questionLength > 200) {
    score -= 0.1;
  }
  
  // Check choice diversity (all choices should be different lengths)
  const choiceLengths = question.choices.map(c => c.length);
  const avgLength = choiceLengths.reduce((a, b) => a + b, 0) / choiceLengths.length;
  const variance = choiceLengths.reduce((sum, len) => sum + Math.pow(len - avgLength, 2), 0) / choiceLengths.length;
  
  if (variance < 10) { // Very similar choice lengths might indicate poor quality
    score -= 0.1;
  }
  
  // Check explanation quality (should reference regulation)
  if (!question.explanation.includes(question.regulation)) {
    score -= 0.2;
  }
  
  // Check for common quality issues
  const questionText = question.question.toLowerCase();
  const hasVagueWords = ['something', 'anything', 'maybe', 'probably'].some(word => 
    questionText.includes(word)
  );
  
  if (hasVagueWords) {
    score -= 0.15;
  }
  
  // Ensure score is between 0 and 1
  return Math.max(0, Math.min(1, score));
}

/**
 * Validate question against existing questions to avoid duplicates
 */
function validateQuestionUniqueness(newQuestion: Question, existingQuestions: Question[]): boolean {
  const similarity = (str1: string, str2: string): number => {
    const words1 = str1.toLowerCase().split(/\s+/);
    const words2 = str2.toLowerCase().split(/\s+/);
    const intersection = words1.filter(word => words2.includes(word));
    const union = [...new Set([...words1, ...words2])];
    return intersection.length / union.length;
  };

  // Check for similar questions (>70% word similarity)
  return !existingQuestions.some(existing => {
    if (existing.topic !== newQuestion.topic || existing.difficulty !== newQuestion.difficulty) {
      return false;
    }
    
    const questionSimilarity = similarity(existing.question, newQuestion.question);
    return questionSimilarity > 0.7;
  });
}

/**
 * POST /api/generate
 * 
 * Generates quiz questions from content chunks using HuggingFace integration.
 * Validates question quality and stores validated questions in localStorage.
 * Implements rate limiting and error handling for API usage.
 * 
 * Request Body:
 * - content: Source content for question generation
 * - topic: Quiz topic category
 * - difficulty: Question difficulty level
 * - regulation: Specific regulation reference
 * - sourceChunkId: Reference to source content chunk
 * - count: Number of questions to generate (optional, default: 1, max: 5)
 */
export async function POST(request: NextRequest) {
  try {
    const body: GenerateQuestionRequest = await request.json();
    
    // Validate required fields
    const { content, topic, difficulty, regulation, sourceChunkId, count = 1 } = body;
    
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return NextResponse.json(
        { error: 'Content is required and must be a non-empty string' },
        { status: 400 }
      );
    }
    
    if (!topic || !Object.values(QuizTopic).includes(topic)) {
      return NextResponse.json(
        { error: `Invalid topic. Valid topics: ${Object.values(QuizTopic).join(', ')}` },
        { status: 400 }
      );
    }
    
    if (!difficulty || !Object.values(DifficultyLevel).includes(difficulty)) {
      return NextResponse.json(
        { error: `Invalid difficulty. Valid difficulties: ${Object.values(DifficultyLevel).join(', ')}` },
        { status: 400 }
      );
    }
    
    if (!regulation || typeof regulation !== 'string' || regulation.trim().length === 0) {
      return NextResponse.json(
        { error: 'Regulation is required and must be a non-empty string' },
        { status: 400 }
      );
    }
    
    if (!sourceChunkId || typeof sourceChunkId !== 'string' || sourceChunkId.trim().length === 0) {
      return NextResponse.json(
        { error: 'Source chunk ID is required and must be a non-empty string' },
        { status: 400 }
      );
    }
    
    // Validate count parameter
    if (typeof count !== 'number' || count < 1 || count > 5 || !Number.isInteger(count)) {
      return NextResponse.json(
        { error: 'Count must be an integer between 1 and 5' },
        { status: 400 }
      );
    }

    // Check if content chunk exists in storage
    const existingChunk = storage.getContentChunkById(sourceChunkId);
    if (!existingChunk) {
      return NextResponse.json(
        { error: 'Source chunk not found in storage' },
        { status: 404 }
      );
    }

    // Get existing questions to check for duplicates
    const existingQuestions = storage.getQuestions();
    
    // Check for existing questions from this chunk with same topic/difficulty
    const existingFromChunk = existingQuestions.filter(q => 
      q.sourceChunkId === sourceChunkId && 
      q.topic === topic && 
      q.difficulty === difficulty
    );
    
    if (existingFromChunk.length >= 3) {
      // Return cached questions if we already have enough from this chunk
      return NextResponse.json({
        success: true,
        questions: existingFromChunk.slice(0, count),
        metadata: {
          generated: 0,
          failed: 0,
          cached: true,
          qualityScores: existingFromChunk.slice(0, count).map(q => q.metadata.accuracyScore),
          apiUsage: getAPIUsageStats(),
        },
      } as GenerateQuestionResponse);
    }

    // Prepare generation requests
    const requests: QuestionGenerationRequest[] = Array(count).fill(null).map(() => ({
      content,
      topic,
      difficulty,
      regulation,
      sourceChunkId,
    }));

    const generatedQuestions: Question[] = [];
    const errors: string[] = [];
    const qualityScores: number[] = [];

    try {
      // Generate questions using HuggingFace API
      let questions: Question[];
      
      if (count === 1) {
        // Single question generation
        const question = await generateQuestion(requests[0]);
        questions = [question];
      } else {
        // Batch generation with rate limiting
        questions = await generateQuestions(requests, 2, 3000);
      }

      // Validate and score each generated question
      for (const question of questions) {
        try {
          // Check uniqueness against existing questions
          if (!validateQuestionUniqueness(question, existingQuestions)) {
            errors.push(`Duplicate question detected: ${question.question.substring(0, 50)}...`);
            continue;
          }

          // Calculate quality score
          const qualityScore = calculateQuestionQuality(question);
          qualityScores.push(qualityScore);
          
          // Only accept questions with quality score >= 0.7
          if (qualityScore < 0.7) {
            errors.push(`Low quality question rejected (score: ${qualityScore.toFixed(2)}): ${question.question.substring(0, 50)}...`);
            continue;
          }

          // Update question metadata with quality score
          question.metadata.accuracyScore = qualityScore;
          
          generatedQuestions.push(question);
          
        } catch (validationError) {
          const errorMessage = validationError instanceof Error ? validationError.message : 'Unknown validation error';
          errors.push(`Question validation failed: ${errorMessage}`);
        }
      }

      // Store validated questions in localStorage
      if (generatedQuestions.length > 0) {
        const success = storage.storeQuestions(generatedQuestions);
        if (!success) {
          errors.push('Failed to store questions in localStorage');
        }
      }

      // Build response
      const response: GenerateQuestionResponse = {
        success: generatedQuestions.length > 0,
        questions: generatedQuestions,
        metadata: {
          generated: generatedQuestions.length,
          failed: errors.length,
          cached: false,
          qualityScores,
          apiUsage: getAPIUsageStats(),
        },
        errors: errors.length > 0 ? errors : undefined,
      };

      const statusCode = generatedQuestions.length > 0 ? 200 : 422;
      
      return NextResponse.json(response, { 
        status: statusCode,
        headers: {
          'Cache-Control': 'no-cache', // Don't cache generation responses
        },
      });

    } catch (apiError) {
      if (apiError instanceof RateLimitError) {
        return NextResponse.json(
          { 
            error: 'Rate limit exceeded. Please try again later.',
            retryAfter: 60, // Suggest retry after 60 seconds
            apiUsage: getAPIUsageStats(),
          },
          { 
            status: 429,
            headers: {
              'Retry-After': '60',
            },
          }
        );
      }

      if (apiError instanceof HuggingFaceError) {
        return NextResponse.json(
          { 
            error: 'Question generation failed',
            details: apiError.message,
            apiUsage: getAPIUsageStats(),
          },
          { status: apiError.statusCode || 500 }
        );
      }

      throw apiError; // Re-throw unexpected errors
    }

  } catch (error) {
    console.error('Error generating questions:', error);
    
    // Handle JSON parsing errors
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: 'Invalid JSON in request body' },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { 
        error: 'Internal server error during question generation',
        details: error instanceof Error ? error.message : 'Unknown error',
        apiUsage: getAPIUsageStats(),
      },
      { status: 500 }
    );
  }
}