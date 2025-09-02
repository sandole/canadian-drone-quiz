import { NextRequest, NextResponse } from 'next/server';
import { QuizTopic, DifficultyLevel } from '@/types';
import { storage } from '@/lib/storage';

/**
 * Topic information with metadata
 */
interface TopicInfo {
  id: QuizTopic;
  name: string;
  description: string;
  learningObjectives: string[];
  questionCounts: {
    total: number;
    byDifficulty: Record<DifficultyLevel, number>;
  };
  averageAccuracy: number;
  estimatedStudyTime: number; // in minutes
  prerequisites: QuizTopic[];
  relatedRegulations: string[];
}

/**
 * Response interface for topics endpoint
 */
interface TopicsResponse {
  topics: TopicInfo[];
  metadata: {
    totalTopics: number;
    totalQuestions: number;
    availableTopics: number;
    lastUpdated: Date;
  };
}

/**
 * Topic definitions with descriptions and learning objectives
 */
const TOPIC_DEFINITIONS: Record<QuizTopic, Omit<TopicInfo, 'id' | 'questionCounts' | 'averageAccuracy'>> = {
  [QuizTopic.AIRSPACE]: {
    name: 'Airspace Management',
    description: 'Understanding Canadian airspace classifications, restrictions, and authorization requirements for drone operations.',
    learningObjectives: [
      'Identify different airspace classes and their characteristics',
      'Understand authorization requirements for controlled airspace',
      'Recognize restricted and prohibited areas',
      'Apply airspace rules to flight planning scenarios',
      'Interpret NOTAMs and temporary flight restrictions'
    ],
    estimatedStudyTime: 45,
    prerequisites: [],
    relatedRegulations: ['CAR 901.41', 'CAR 901.42', 'CAR 901.43', 'CAR 601.01', 'CAR 601.02']
  },
  [QuizTopic.ALTITUDE_LIMITS]: {
    name: 'Altitude Limits and Restrictions',
    description: 'Maximum altitude limits, height restrictions, and measurement requirements for safe drone operations.',
    learningObjectives: [
      'Understand maximum altitude limits for different drone categories',
      'Distinguish between AGL and MSL measurements',
      'Apply altitude restrictions near airports and heliports',
      'Recognize terrain-based altitude considerations',
      'Calculate safe operating altitudes in various scenarios'
    ],
    estimatedStudyTime: 30,
    prerequisites: [],
    relatedRegulations: ['CAR 901.40', 'CAR 901.41', 'CAR 901.25']
  },
  [QuizTopic.WEATHER]: {
    name: 'Weather Requirements and Limitations',
    description: 'Weather minimums, visibility requirements, and weather-related operational restrictions.',
    learningObjectives: [
      'Identify minimum weather conditions for drone operations',
      'Understand visibility and cloud clearance requirements',
      'Recognize weather hazards affecting drone safety',
      'Interpret weather reports and forecasts',
      'Make go/no-go decisions based on weather conditions'
    ],
    estimatedStudyTime: 35,
    prerequisites: [],
    relatedRegulations: ['CAR 901.73', 'CAR 901.74', 'CAR 602.14']
  },
  [QuizTopic.SAFETY]: {
    name: 'Safety Procedures and Risk Management',
    description: 'Safety protocols, emergency procedures, and risk assessment for drone operations.',
    learningObjectives: [
      'Develop comprehensive safety procedures',
      'Conduct proper risk assessments',
      'Implement emergency response protocols',
      'Maintain situational awareness during operations',
      'Apply safety management principles to drone operations'
    ],
    estimatedStudyTime: 50,
    prerequisites: [],
    relatedRegulations: ['CAR 901.73', 'CAR 901.75', 'CAR 901.76', 'CAR 107.01']
  },
  [QuizTopic.OPERATIONS]: {
    name: 'Operational Procedures and Limitations',
    description: 'Flight planning, operational procedures, and operational limitations for compliant drone operations.',
    learningObjectives: [
      'Plan compliant drone operations',
      'Understand operational limitations and restrictions',
      'Apply visual line of sight requirements',
      'Implement proper pre-flight and post-flight procedures',
      'Coordinate with other airspace users'
    ],
    estimatedStudyTime: 40,
    prerequisites: [QuizTopic.AIRSPACE, QuizTopic.ALTITUDE_LIMITS],
    relatedRegulations: ['CAR 901.20', 'CAR 901.21', 'CAR 901.22', 'CAR 901.23']
  },
  [QuizTopic.EQUIPMENT]: {
    name: 'Equipment Requirements and Specifications',
    description: 'Technical specifications, equipment requirements, and maintenance considerations for drone systems.',
    learningObjectives: [
      'Understand equipment certification requirements',
      'Identify mandatory equipment and markings',
      'Apply technical specifications to drone selection',
      'Implement proper maintenance procedures',
      'Ensure equipment compliance with regulations'
    ],
    estimatedStudyTime: 25,
    prerequisites: [],
    relatedRegulations: ['CAR 901.15', 'CAR 901.16', 'CAR 901.17', 'CAR 901.18']
  },
  [QuizTopic.REGISTRATION]: {
    name: 'Registration and Documentation',
    description: 'Registration requirements, marking obligations, and documentation for drone operations.',
    learningObjectives: [
      'Complete proper drone registration procedures',
      'Apply correct marking and identification requirements',
      'Maintain required documentation and records',
      'Understand registration categories and exemptions',
      'Ensure compliance with identification requirements'
    ],
    estimatedStudyTime: 20,
    prerequisites: [],
    relatedRegulations: ['CAR 901.07', 'CAR 901.08', 'CAR 901.09']
  },
  [QuizTopic.PILOT_CERTIFICATION]: {
    name: 'Pilot Qualifications and Certification',
    description: 'Pilot training requirements, certification processes, and ongoing qualification maintenance.',
    learningObjectives: [
      'Understand pilot certification categories and requirements',
      'Complete required training and examinations',
      'Maintain pilot qualifications and currency',
      'Apply pilot privileges and limitations',
      'Implement continuing education requirements'
    ],
    estimatedStudyTime: 60,
    prerequisites: [QuizTopic.SAFETY, QuizTopic.OPERATIONS],
    relatedRegulations: ['CAR 901.09', 'CAR 901.10', 'CAR 901.11', 'CAR 901.12']
  }
};

/**
 * Calculate average accuracy for a topic based on questions
 */
function calculateTopicAccuracy(topicQuestions: any[]): number {
  if (topicQuestions.length === 0) return 0;
  
  const totalAccuracy = topicQuestions.reduce((sum, question) => {
    return sum + (question.metadata?.accuracyScore || 0);
  }, 0);
  
  return totalAccuracy / topicQuestions.length;
}

/**
 * Count questions by difficulty for a topic
 */
function countQuestionsByDifficulty(topicQuestions: any[]): Record<DifficultyLevel, number> {
  const counts: Record<DifficultyLevel, number> = {
    [DifficultyLevel.BASIC]: 0,
    [DifficultyLevel.INTERMEDIATE]: 0,
    [DifficultyLevel.ADVANCED]: 0,
  };

  topicQuestions.forEach(question => {
    if (question.difficulty && counts.hasOwnProperty(question.difficulty)) {
      counts[question.difficulty as DifficultyLevel]++;
    }
  });

  return counts;
}

/**
 * Filter available topics based on content availability
 */
function filterAvailableTopics(allTopics: TopicInfo[], minQuestions: number = 1): TopicInfo[] {
  return allTopics.filter(topic => topic.questionCounts.total >= minQuestions);
}

/**
 * GET /api/topics
 * 
 * Retrieves available quiz topics with metadata and question counts.
 * Provides topic descriptions, learning objectives, and availability status.
 * Filters topics based on content availability.
 * 
 * Query Parameters:
 * - available_only: Only return topics with available questions (default: false)
 * - min_questions: Minimum number of questions required for a topic to be considered available (default: 1)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Parse query parameters
    const availableOnly = searchParams.get('available_only') === 'true';
    const minQuestions = parseInt(searchParams.get('min_questions') || '1');
    
    // Validate parameters
    if (minQuestions < 0) {
      return NextResponse.json(
        { error: 'Minimum questions must be non-negative' },
        { status: 400 }
      );
    }

    // Get all questions from storage
    const allQuestions = storage.getQuestions();
    
    // Build topic information
    const topics: TopicInfo[] = Object.values(QuizTopic).map(topicId => {
      const topicDefinition = TOPIC_DEFINITIONS[topicId];
      const topicQuestions = allQuestions.filter(q => q.topic === topicId);
      
      const questionCounts = {
        total: topicQuestions.length,
        byDifficulty: countQuestionsByDifficulty(topicQuestions),
      };
      
      const averageAccuracy = calculateTopicAccuracy(topicQuestions);
      
      return {
        id: topicId,
        ...topicDefinition,
        questionCounts,
        averageAccuracy: Math.round(averageAccuracy * 100) / 100, // Round to 2 decimal places
      };
    });

    // Filter topics if requested
    const filteredTopics = availableOnly ? filterAvailableTopics(topics, minQuestions) : topics;
    
    // Sort topics by recommended study order (prerequisites first)
    const sortedTopics = [...filteredTopics].sort((a, b) => {
      // Topics with no prerequisites come first
      if (a.prerequisites.length === 0 && b.prerequisites.length > 0) return -1;
      if (a.prerequisites.length > 0 && b.prerequisites.length === 0) return 1;
      
      // Then sort by number of questions (more questions = more developed topic)
      if (a.questionCounts.total !== b.questionCounts.total) {
        return b.questionCounts.total - a.questionCounts.total;
      }
      
      // Finally sort alphabetically
      return a.name.localeCompare(b.name);
    });

    // Calculate metadata
    const totalQuestions = allQuestions.length;
    const availableTopics = topics.filter(topic => topic.questionCounts.total > 0).length;
    const lastUpdated = new Date(); // In a real app, this would be based on last content update

    // Build response
    const response: TopicsResponse = {
      topics: sortedTopics,
      metadata: {
        totalTopics: topics.length,
        totalQuestions,
        availableTopics,
        lastUpdated,
      },
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=600', // Cache for 10 minutes
      },
    });

  } catch (error) {
    console.error('Error retrieving topics:', error);
    
    return NextResponse.json(
      { 
        error: 'Internal server error while retrieving topics',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}