import { NextRequest, NextResponse } from 'next/server';
import { Question, QuizTopic, DifficultyLevel } from '@/types';
import { storage } from '@/lib/storage';

/**
 * Query parameters for question filtering
 */
interface QuestionQueryParams {
  topic?: QuizTopic;
  difficulty?: DifficultyLevel;
  page: number;
  limit: number;
  random: boolean;
}

/**
 * Response structure for questions endpoint
 */
interface QuestionsResponse {
  questions: Question[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  metadata: {
    totalQuestions: number;
    filteredCount: number;
    cacheHit: boolean;
    topics: Record<QuizTopic, number>;
    difficulties: Record<DifficultyLevel, number>;
  };
}

/**
 * GET /api/questions
 * 
 * Retrieves questions with optional filtering by topic and difficulty.
 * Implements caching through localStorage to minimize LLM API usage.
 * Supports pagination for large question sets.
 * 
 * Query Parameters:
 * - topic: Filter by quiz topic (airspace, altitude_limits, weather, safety, etc.)
 * - difficulty: Filter by difficulty level (basic, intermediate, advanced)
 * - page: Page number for pagination (default: 1)
 * - limit: Number of questions per page (default: 10, max: 50)
 * - random: Randomize question order (default: false)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Parse query parameters
    const params: QuestionQueryParams = {
      topic: searchParams.get('topic') as QuizTopic || undefined,
      difficulty: searchParams.get('difficulty') as DifficultyLevel || undefined,
      page: parseInt(searchParams.get('page') || '1'),
      limit: Math.min(parseInt(searchParams.get('limit') || '10'), 50), // Max 50 per page
      random: searchParams.get('random') === 'true',
    };

    // Validate parameters
    if (params.page < 1) {
      return NextResponse.json(
        { error: 'Page number must be greater than 0' },
        { status: 400 }
      );
    }

    if (params.limit < 1) {
      return NextResponse.json(
        { error: 'Limit must be greater than 0' },
        { status: 400 }
      );
    }

    // Validate topic if provided
    if (params.topic && !Object.values(QuizTopic).includes(params.topic)) {
      return NextResponse.json(
        { error: `Invalid topic. Valid topics: ${Object.values(QuizTopic).join(', ')}` },
        { status: 400 }
      );
    }

    // Validate difficulty if provided
    if (params.difficulty && !Object.values(DifficultyLevel).includes(params.difficulty)) {
      return NextResponse.json(
        { error: `Invalid difficulty. Valid difficulties: ${Object.values(DifficultyLevel).join(', ')}` },
        { status: 400 }
      );
    }

    // Get all questions from localStorage (cache hit)
    const allQuestions = storage.getQuestions();
    
    // Filter questions based on parameters
    let filteredQuestions = allQuestions;
    
    if (params.topic || params.difficulty) {
      filteredQuestions = storage.getQuestionsByFilter(params.topic, params.difficulty);
    }

    // Randomize if requested
    if (params.random) {
      filteredQuestions = [...filteredQuestions].sort(() => Math.random() - 0.5);
    }

    // Calculate pagination
    const total = filteredQuestions.length;
    const totalPages = Math.ceil(total / params.limit);
    const startIndex = (params.page - 1) * params.limit;
    const endIndex = startIndex + params.limit;
    
    // Get paginated questions
    const paginatedQuestions = filteredQuestions.slice(startIndex, endIndex);

    // Update usage count for returned questions
    paginatedQuestions.forEach(question => {
      question.metadata.usageCount += 1;
    });
    
    // Store updated questions back to localStorage
    if (paginatedQuestions.length > 0) {
      storage.storeQuestions(allQuestions);
    }

    // Generate metadata about available questions
    const topicCounts: Record<QuizTopic, number> = {} as Record<QuizTopic, number>;
    const difficultyCounts: Record<DifficultyLevel, number> = {} as Record<DifficultyLevel, number>;

    // Initialize counts
    Object.values(QuizTopic).forEach(topic => {
      topicCounts[topic] = 0;
    });
    Object.values(DifficultyLevel).forEach(difficulty => {
      difficultyCounts[difficulty] = 0;
    });

    // Count questions by topic and difficulty
    allQuestions.forEach(question => {
      topicCounts[question.topic] = (topicCounts[question.topic] || 0) + 1;
      difficultyCounts[question.difficulty] = (difficultyCounts[question.difficulty] || 0) + 1;
    });

    // Build response
    const response: QuestionsResponse = {
      questions: paginatedQuestions,
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        totalPages,
        hasNext: params.page < totalPages,
        hasPrev: params.page > 1,
      },
      metadata: {
        totalQuestions: allQuestions.length,
        filteredCount: total,
        cacheHit: true, // Always true since we're using localStorage
        topics: topicCounts,
        difficulties: difficultyCounts,
      },
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=300', // Cache for 5 minutes
      },
    });

  } catch (error) {
    console.error('Error retrieving questions:', error);
    
    return NextResponse.json(
      { 
        error: 'Internal server error while retrieving questions',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}