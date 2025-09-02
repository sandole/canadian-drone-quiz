import { NextRequest, NextResponse } from 'next/server';
import { Question, UserAnswer } from '@/types';
import { storage } from '@/lib/storage';

/**
 * Request body interface for answer validation
 */
interface ValidateAnswerRequest {
  questionId: string;
  selectedChoice: number;
  timeSpent?: number;
  sessionId?: string;
}

/**
 * Detailed feedback for answer validation
 */
interface AnswerFeedback {
  isCorrect: boolean;
  correctChoice: number;
  selectedChoice: number;
  explanation: string;
  regulation: string;
  topic: string;
  difficulty: string;
  learningPoints: string[];
  relatedRegulations: string[];
  commonMistakes?: string[];
}

/**
 * Response interface for answer validation
 */
interface ValidateAnswerResponse {
  success: boolean;
  feedback: AnswerFeedback;
  questionMetadata: {
    id: string;
    usageCount: number;
    accuracyRate: number;
    averageTimeSpent: number;
  };
  sessionProgress?: {
    totalAnswered: number;
    correctAnswers: number;
    accuracyPercentage: number;
  };
}

/**
 * Generate detailed explanation with regulation citations
 */
function generateDetailedExplanation(
  question: Question,
  selectedChoice: number,
  isCorrect: boolean
): {
  explanation: string;
  learningPoints: string[];
  commonMistakes: string[];
} {
  const baseExplanation = question.explanation;
  const learningPoints: string[] = [];
  const commonMistakes: string[] = [];

  // Add learning points based on topic
  switch (question.topic) {
    case 'airspace':
      learningPoints.push(
        'Understanding airspace classifications is crucial for safe drone operations',
        'Always check NOTAMs before flying in controlled airspace',
        'Different airspace classes have different authorization requirements'
      );
      if (!isCorrect) {
        commonMistakes.push(
          'Confusing Class D and Class C airspace requirements',
          'Not checking for temporary flight restrictions',
          'Assuming all airspace below 400ft is unrestricted'
        );
      }
      break;

    case 'altitude_limits':
      learningPoints.push(
        'Maximum altitude is measured above ground level (AGL), not sea level',
        'Altitude limits may vary based on proximity to airports',
        'Always maintain visual line of sight regardless of altitude'
      );
      if (!isCorrect) {
        commonMistakes.push(
          'Confusing AGL (Above Ground Level) with MSL (Mean Sea Level)',
          'Not accounting for terrain elevation changes',
          'Exceeding limits near airports or heliports'
        );
      }
      break;

    case 'weather':
      learningPoints.push(
        'Weather conditions can change rapidly and affect flight safety',
        'Minimum visibility requirements must be maintained throughout flight',
        'Wind speed affects drone stability and control'
      );
      if (!isCorrect) {
        commonMistakes.push(
          'Flying in marginal weather conditions',
          'Not checking weather forecasts before flight',
          'Underestimating the impact of wind on small drones'
        );
      }
      break;

    case 'safety':
      learningPoints.push(
        'Safety procedures should be established before every flight',
        'Emergency protocols help manage unexpected situations',
        'Risk assessment is required for all drone operations'
      );
      if (!isCorrect) {
        commonMistakes.push(
          'Skipping pre-flight safety checks',
          'Not having emergency procedures in place',
          'Flying without proper risk assessment'
        );
      }
      break;

    default:
      learningPoints.push(
        'Always refer to the latest Canadian Aviation Regulations',
        'When in doubt, contact Transport Canada for clarification',
        'Regular review of regulations helps maintain compliance'
      );
  }

  // Enhance explanation based on correctness
  let enhancedExplanation = baseExplanation;
  
  if (!isCorrect) {
    const selectedChoiceText = question.choices[selectedChoice];
    enhancedExplanation += `\n\nYou selected "${selectedChoiceText}", which is incorrect. `;
    enhancedExplanation += `The correct answer is "${question.choices[question.correct]}". `;
    
    // Add specific guidance based on the incorrect choice
    enhancedExplanation += `This is a common misconception. Remember that ${question.regulation} specifically addresses this requirement.`;
  } else {
    enhancedExplanation += `\n\nCorrect! You properly identified that "${question.choices[question.correct]}" is the right answer according to ${question.regulation}.`;
  }

  return {
    explanation: enhancedExplanation,
    learningPoints,
    commonMistakes,
  };
}

/**
 * Find related regulations based on question topic and content
 */
function findRelatedRegulations(question: Question): string[] {
  const relatedRegulations: string[] = [];
  
  // Add the primary regulation
  if (question.regulation) {
    relatedRegulations.push(question.regulation);
  }

  // Add topic-specific related regulations
  switch (question.topic) {
    case 'airspace':
      relatedRegulations.push('CAR 901.41', 'CAR 901.42', 'CAR 901.43');
      break;
    case 'altitude_limits':
      relatedRegulations.push('CAR 901.40', 'CAR 901.41');
      break;
    case 'weather':
      relatedRegulations.push('CAR 901.73', 'CAR 901.74');
      break;
    case 'safety':
      relatedRegulations.push('CAR 901.73', 'CAR 901.75', 'CAR 901.76');
      break;
    case 'operations':
      relatedRegulations.push('CAR 901.20', 'CAR 901.21', 'CAR 901.22');
      break;
    case 'equipment':
      relatedRegulations.push('CAR 901.15', 'CAR 901.16');
      break;
    case 'registration':
      relatedRegulations.push('CAR 901.07', 'CAR 901.08');
      break;
    case 'pilot_certification':
      relatedRegulations.push('CAR 901.09', 'CAR 901.10', 'CAR 901.11');
      break;
  }

  // Remove duplicates and return
  return [...new Set(relatedRegulations)];
}

/**
 * Update question metadata based on answer patterns
 */
function updateQuestionMetadata(
  question: Question,
  isCorrect: boolean,
  timeSpent: number
): void {
  // Update usage count
  question.metadata.usageCount += 1;
  
  // Update accuracy score (running average)
  const currentAccuracy = question.metadata.accuracyScore;
  const usageCount = question.metadata.usageCount;
  
  // Calculate new accuracy score
  const correctCount = Math.round(currentAccuracy * (usageCount - 1));
  const newCorrectCount = correctCount + (isCorrect ? 1 : 0);
  question.metadata.accuracyScore = newCorrectCount / usageCount;
  
  // Update last validated timestamp
  question.metadata.lastValidated = new Date();
}

/**
 * Calculate session progress if sessionId is provided
 */
function calculateSessionProgress(sessionId: string): {
  totalAnswered: number;
  correctAnswers: number;
  accuracyPercentage: number;
} | null {
  try {
    const session = storage.getQuizSessionById(sessionId);
    if (!session) {
      return null;
    }

    const totalAnswered = session.answers.length;
    const correctAnswers = session.answers.filter(answer => answer.isCorrect).length;
    const accuracyPercentage = totalAnswered > 0 ? Math.round((correctAnswers / totalAnswered) * 100) : 0;

    return {
      totalAnswered,
      correctAnswers,
      accuracyPercentage,
    };
  } catch (error) {
    console.warn('Failed to calculate session progress:', error);
    return null;
  }
}

/**
 * POST /api/validate
 * 
 * Validates user answers against correct responses and provides detailed feedback.
 * Generates explanations with regulation citations and tracks answer patterns
 * for question quality assessment.
 * 
 * Request Body:
 * - questionId: ID of the question being answered
 * - selectedChoice: Index of the selected answer choice (0-3)
 * - timeSpent: Time spent on question in seconds (optional)
 * - sessionId: Quiz session ID for progress tracking (optional)
 */
export async function POST(request: NextRequest) {
  try {
    const body: ValidateAnswerRequest = await request.json();
    
    // Validate required fields
    const { questionId, selectedChoice, timeSpent = 0, sessionId } = body;
    
    if (!questionId || typeof questionId !== 'string' || questionId.trim().length === 0) {
      return NextResponse.json(
        { error: 'Question ID is required and must be a non-empty string' },
        { status: 400 }
      );
    }
    
    if (typeof selectedChoice !== 'number' || selectedChoice < 0 || selectedChoice > 3 || !Number.isInteger(selectedChoice)) {
      return NextResponse.json(
        { error: 'Selected choice must be an integer between 0 and 3' },
        { status: 400 }
      );
    }
    
    if (typeof timeSpent !== 'number' || timeSpent < 0) {
      return NextResponse.json(
        { error: 'Time spent must be a non-negative number' },
        { status: 400 }
      );
    }

    // Find the question in storage
    const allQuestions = storage.getQuestions();
    const question = allQuestions.find(q => q.id === questionId);
    
    if (!question) {
      return NextResponse.json(
        { error: 'Question not found' },
        { status: 404 }
      );
    }

    // Validate answer
    const isCorrect = selectedChoice === question.correct;
    
    // Generate detailed feedback
    const { explanation, learningPoints, commonMistakes } = generateDetailedExplanation(
      question,
      selectedChoice,
      isCorrect
    );
    
    const relatedRegulations = findRelatedRegulations(question);
    
    const feedback: AnswerFeedback = {
      isCorrect,
      correctChoice: question.correct,
      selectedChoice,
      explanation,
      regulation: question.regulation,
      topic: question.topic,
      difficulty: question.difficulty,
      learningPoints,
      relatedRegulations,
      commonMistakes: isCorrect ? undefined : commonMistakes,
    };

    // Update question metadata
    updateQuestionMetadata(question, isCorrect, timeSpent);
    
    // Store updated question
    storage.storeQuestions(allQuestions);

    // Create user answer record
    const userAnswer: UserAnswer = {
      questionId,
      selectedChoice,
      isCorrect,
      timeSpent,
      timestamp: new Date(),
    };

    // Update session if sessionId provided
    let sessionProgress = null;
    if (sessionId) {
      try {
        const session = storage.getQuizSessionById(sessionId);
        if (session) {
          // Add answer to session
          session.answers.push(userAnswer);
          
          // Update session progress
          session.progress.currentQuestionIndex += 1;
          session.progress.correctAnswers = session.answers.filter(a => a.isCorrect).length;
          session.progress.incorrectAnswers = session.answers.length - session.progress.correctAnswers;
          session.progress.completionPercentage = Math.round(
            (session.answers.length / session.questions.length) * 100
          );
          
          // Update session score
          session.score = session.progress.correctAnswers / session.answers.length;
          
          // Store updated session
          storage.storeQuizSession(session);
          
          // Calculate session progress for response
          sessionProgress = calculateSessionProgress(sessionId);
        }
      } catch (error) {
        console.warn('Failed to update session:', error);
        // Continue without session update
      }
    }

    // Calculate question statistics
    const questionMetadata = {
      id: question.id,
      usageCount: question.metadata.usageCount,
      accuracyRate: Math.round(question.metadata.accuracyScore * 100),
      averageTimeSpent: timeSpent, // In a real app, this would be calculated from historical data
    };

    // Build response
    const response: ValidateAnswerResponse = {
      success: true,
      feedback,
      questionMetadata,
      sessionProgress: sessionProgress || undefined,
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Cache-Control': 'no-cache', // Don't cache validation responses
      },
    });

  } catch (error) {
    console.error('Error validating answer:', error);
    
    // Handle JSON parsing errors
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: 'Invalid JSON in request body' },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { 
        error: 'Internal server error during answer validation',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}