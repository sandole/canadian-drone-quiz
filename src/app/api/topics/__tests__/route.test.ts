import { GET } from '../route';
import { NextRequest } from 'next/server';
import { storage } from '@/lib/storage';
import { Question, QuizTopic, DifficultyLevel } from '@/types';

// Mock the storage module
jest.mock('@/lib/storage', () => ({
  storage: {
    getQuestions: jest.fn(),
  },
}));

const mockStorage = storage as jest.Mocked<typeof storage>;

// Sample test questions covering different topics and difficulties
const sampleQuestions: Question[] = [
  {
    id: 'airspace_basic_1',
    topic: QuizTopic.AIRSPACE,
    difficulty: DifficultyLevel.BASIC,
    question: 'What is Class G airspace?',
    choices: ['Controlled', 'Uncontrolled', 'Restricted', 'Prohibited'],
    correct: 1,
    explanation: 'Class G airspace is uncontrolled airspace.',
    regulation: 'CAR 901.41',
    sourceChunkId: 'chunk_1',
    metadata: {
      createdAt: new Date('2024-01-01'),
      lastValidated: new Date('2024-01-01'),
      accuracyScore: 0.85,
      usageCount: 20,
      userFeedback: [4, 5, 4],
    },
  },
  {
    id: 'airspace_intermediate_1',
    topic: QuizTopic.AIRSPACE,
    difficulty: DifficultyLevel.INTERMEDIATE,
    question: 'Which airspace requires authorization?',
    choices: ['Class G', 'Class E', 'Class D', 'All classes'],
    correct: 2,
    explanation: 'Class D airspace requires authorization for drone operations.',
    regulation: 'CAR 901.42',
    sourceChunkId: 'chunk_2',
    metadata: {
      createdAt: new Date('2024-01-01'),
      lastValidated: new Date('2024-01-01'),
      accuracyScore: 0.75,
      usageCount: 15,
      userFeedback: [4, 3, 5],
    },
  },
  {
    id: 'altitude_basic_1',
    topic: QuizTopic.ALTITUDE_LIMITS,
    difficulty: DifficultyLevel.BASIC,
    question: 'What is the maximum altitude for recreational drones?',
    choices: ['100 feet', '200 feet', '400 feet', '500 feet'],
    correct: 2,
    explanation: 'Recreational drones must not exceed 400 feet AGL.',
    regulation: 'CAR 901.40',
    sourceChunkId: 'chunk_3',
    metadata: {
      createdAt: new Date('2024-01-01'),
      lastValidated: new Date('2024-01-01'),
      accuracyScore: 0.90,
      usageCount: 25,
      userFeedback: [5, 4, 5],
    },
  },
  {
    id: 'safety_advanced_1',
    topic: QuizTopic.SAFETY,
    difficulty: DifficultyLevel.ADVANCED,
    question: 'What should be included in a comprehensive risk assessment?',
    choices: ['Weather only', 'Airspace only', 'All operational factors', 'Equipment only'],
    correct: 2,
    explanation: 'Risk assessment must consider all operational factors.',
    regulation: 'CAR 901.73',
    sourceChunkId: 'chunk_4',
    metadata: {
      createdAt: new Date('2024-01-01'),
      lastValidated: new Date('2024-01-01'),
      accuracyScore: 0.65,
      usageCount: 10,
      userFeedback: [3, 4, 3],
    },
  },
];

describe('/api/topics GET endpoint', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStorage.getQuestions.mockReturnValue(sampleQuestions);
  });

  it('should return all topics with metadata', async () => {
    const request = new NextRequest('http://localhost:3000/api/topics');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.topics).toHaveLength(8); // All 8 topic types
    expect(data.metadata.totalTopics).toBe(8);
    expect(data.metadata.totalQuestions).toBe(4);
    expect(data.metadata.availableTopics).toBe(3); // Only 3 topics have questions
    expect(data.metadata.lastUpdated).toBeDefined();
  });

  it('should include correct topic information', async () => {
    const request = new NextRequest('http://localhost:3000/api/topics');
    const response = await GET(request);
    const data = await response.json();

    // Find airspace topic
    const airspaceTopic = data.topics.find((t: any) => t.id === 'airspace');
    expect(airspaceTopic).toBeDefined();
    expect(airspaceTopic.name).toBe('Airspace Management');
    expect(airspaceTopic.description).toContain('Canadian airspace classifications');
    expect(airspaceTopic.learningObjectives).toBeInstanceOf(Array);
    expect(airspaceTopic.learningObjectives.length).toBeGreaterThan(0);
    expect(airspaceTopic.relatedRegulations).toContain('CAR 901.41');
    expect(airspaceTopic.estimatedStudyTime).toBe(45);
    expect(airspaceTopic.prerequisites).toEqual([]);
  });

  it('should calculate question counts correctly', async () => {
    const request = new NextRequest('http://localhost:3000/api/topics');
    const response = await GET(request);
    const data = await response.json();

    // Find airspace topic (has 2 questions)
    const airspaceTopic = data.topics.find((t: any) => t.id === 'airspace');
    expect(airspaceTopic.questionCounts.total).toBe(2);
    expect(airspaceTopic.questionCounts.byDifficulty.basic).toBe(1);
    expect(airspaceTopic.questionCounts.byDifficulty.intermediate).toBe(1);
    expect(airspaceTopic.questionCounts.byDifficulty.advanced).toBe(0);

    // Find altitude topic (has 1 question)
    const altitudeTopic = data.topics.find((t: any) => t.id === 'altitude_limits');
    expect(altitudeTopic.questionCounts.total).toBe(1);
    expect(altitudeTopic.questionCounts.byDifficulty.basic).toBe(1);
    expect(altitudeTopic.questionCounts.byDifficulty.intermediate).toBe(0);
    expect(altitudeTopic.questionCounts.byDifficulty.advanced).toBe(0);
  });

  it('should calculate average accuracy correctly', async () => {
    const request = new NextRequest('http://localhost:3000/api/topics');
    const response = await GET(request);
    const data = await response.json();

    // Find airspace topic (accuracy: (0.85 + 0.75) / 2 = 0.8)
    const airspaceTopic = data.topics.find((t: any) => t.id === 'airspace');
    expect(airspaceTopic.averageAccuracy).toBe(0.8);

    // Find altitude topic (accuracy: 0.90)
    const altitudeTopic = data.topics.find((t: any) => t.id === 'altitude_limits');
    expect(altitudeTopic.averageAccuracy).toBe(0.9);

    // Find topic with no questions (accuracy: 0)
    const equipmentTopic = data.topics.find((t: any) => t.id === 'equipment');
    expect(equipmentTopic.averageAccuracy).toBe(0);
  });

  it('should filter available topics only when requested', async () => {
    const request = new NextRequest('http://localhost:3000/api/topics?available_only=true');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.topics).toHaveLength(3); // Only topics with questions
    
    const topicIds = data.topics.map((t: any) => t.id);
    expect(topicIds).toContain('airspace');
    expect(topicIds).toContain('altitude_limits');
    expect(topicIds).toContain('safety');
    expect(topicIds).not.toContain('equipment'); // No questions for equipment
  });

  it('should respect minimum questions parameter', async () => {
    const request = new NextRequest('http://localhost:3000/api/topics?available_only=true&min_questions=2');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.topics).toHaveLength(1); // Only airspace has 2+ questions
    expect(data.topics[0].id).toBe('airspace');
  });

  it('should sort topics by recommended study order', async () => {
    const request = new NextRequest('http://localhost:3000/api/topics?available_only=true');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    
    // Topics with no prerequisites should come first
    const firstTopic = data.topics[0];
    expect(firstTopic.prerequisites).toHaveLength(0);
    
    // Topics should be sorted by question count (descending) for topics with same prerequisite level
    const topicCounts = data.topics.map((t: any) => t.questionCounts.total);
    expect(topicCounts[0]).toBeGreaterThanOrEqual(topicCounts[1]);
  });

  it('should return 400 for negative min_questions', async () => {
    const request = new NextRequest('http://localhost:3000/api/topics?min_questions=-1');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Minimum questions must be non-negative');
  });

  it('should handle empty question list', async () => {
    mockStorage.getQuestions.mockReturnValue([]);

    const request = new NextRequest('http://localhost:3000/api/topics');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.topics).toHaveLength(8); // All topics still returned
    expect(data.metadata.totalQuestions).toBe(0);
    expect(data.metadata.availableTopics).toBe(0);
    
    // All topics should have zero questions
    data.topics.forEach((topic: any) => {
      expect(topic.questionCounts.total).toBe(0);
      expect(topic.averageAccuracy).toBe(0);
    });
  });

  it('should include all required topic fields', async () => {
    const request = new NextRequest('http://localhost:3000/api/topics');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    
    data.topics.forEach((topic: any) => {
      expect(topic).toHaveProperty('id');
      expect(topic).toHaveProperty('name');
      expect(topic).toHaveProperty('description');
      expect(topic).toHaveProperty('learningObjectives');
      expect(topic).toHaveProperty('questionCounts');
      expect(topic).toHaveProperty('averageAccuracy');
      expect(topic).toHaveProperty('estimatedStudyTime');
      expect(topic).toHaveProperty('prerequisites');
      expect(topic).toHaveProperty('relatedRegulations');
      
      expect(topic.questionCounts).toHaveProperty('total');
      expect(topic.questionCounts).toHaveProperty('byDifficulty');
      expect(topic.questionCounts.byDifficulty).toHaveProperty('basic');
      expect(topic.questionCounts.byDifficulty).toHaveProperty('intermediate');
      expect(topic.questionCounts.byDifficulty).toHaveProperty('advanced');
    });
  });

  it('should handle storage errors gracefully', async () => {
    mockStorage.getQuestions.mockImplementation(() => {
      throw new Error('Storage error');
    });

    const request = new NextRequest('http://localhost:3000/api/topics');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe('Internal server error while retrieving topics');
    expect(data.details).toBe('Storage error');
  });

  it('should set appropriate cache headers', async () => {
    const request = new NextRequest('http://localhost:3000/api/topics');
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=600');
  });

  it('should include topics with prerequisites in correct order', async () => {
    const request = new NextRequest('http://localhost:3000/api/topics');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    
    // Find operations topic (has prerequisites)
    const operationsTopic = data.topics.find((t: any) => t.id === 'operations');
    expect(operationsTopic.prerequisites).toContain('airspace');
    expect(operationsTopic.prerequisites).toContain('altitude_limits');
    
    // Find pilot certification topic (has prerequisites)
    const pilotTopic = data.topics.find((t: any) => t.id === 'pilot_certification');
    expect(pilotTopic.prerequisites).toContain('safety');
    expect(pilotTopic.prerequisites).toContain('operations');
  });
});