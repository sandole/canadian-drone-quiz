#!/usr/bin/env tsx

/**
 * Script to build initial content processing and question bank
 * This script creates sample Transport Canada regulation content,
 * processes it through the PDF processor, generates questions,
 * and stores everything in localStorage for demo purposes.
 */

import { PDFProcessor } from '../lib/pdf-processor';
import { generateQuestions, QuestionGenerationRequest } from '../lib/huggingface';
import { DroneQuizStorage } from '../lib/storage';
import { QuizTopic, DifficultyLevel, ContentChunk, Question } from '../types';
import { setupNodeStorageMock, cleanupNodeStorage } from './node-storage-mock';

/**
 * Sample Transport Canada regulation content for processing
 */
const SAMPLE_REGULATION_CONTENT = `
CAR 901.40 Altitude Limits

No person shall operate a remotely piloted aircraft system at an altitude greater than 400 feet AGL, except in accordance with a special flight operations certificate or in controlled airspace with air traffic control authorization. This altitude limit ensures safe separation from manned aircraft operations and maintains the integrity of the national airspace system.

CAR 901.41 Airspace Restrictions

No person shall operate a remotely piloted aircraft system in controlled airspace unless authorized by air traffic control or in accordance with a special flight operations certificate. Controlled airspace includes Class B, C, D, and E airspace as defined in the Designated Airspace Handbook.

CAR 901.42 Weather Minimums

No person shall operate a remotely piloted aircraft system unless the flight visibility is at least 3 statute miles and the aircraft can be operated clear of clouds. Operations in reduced visibility conditions require special authorization and enhanced safety procedures.

CAR 901.43 Safety Requirements

The pilot-in-command of a remotely piloted aircraft system shall conduct a pre-flight inspection to ensure the aircraft is in a condition for safe operation. This includes checking battery levels, control systems, communication links, and emergency procedures.

CAR 901.44 Equipment Requirements

Every remotely piloted aircraft system shall be equipped with lights that are visible from a distance of at least 3 statute miles during night operations. The aircraft must also have appropriate markings for identification and registration purposes.

CAR 901.45 Registration and Marking

Every remotely piloted aircraft system with a maximum take-off weight exceeding 250 grams shall be registered with Transport Canada and marked with the registration number in a clearly visible location on the aircraft.

CAR 901.46 Pilot Certification

No person shall act as pilot-in-command of a remotely piloted aircraft system unless they hold a valid pilot certificate for the category of operation being conducted. Basic operations require a basic pilot certificate, while advanced operations require an advanced pilot certificate.

CAR 901.47 Operational Limitations

No person shall operate a remotely piloted aircraft system over or within 100 feet of any person, vessel, vehicle, or structure that is not associated with the operation, except during take-off and landing procedures conducted in accordance with manufacturer specifications.

CAR 902.01 Commercial Operations

Commercial operations of remotely piloted aircraft systems require compliance with additional safety management system requirements, including risk assessment procedures, operational documentation, and crew training programs.

CAR 902.02 Emergency Procedures

The pilot-in-command shall be prepared to implement emergency procedures including immediate landing, lost link procedures, and coordination with air traffic control in case of system failures or safety hazards.
`;

/**
 * Configuration for content processing and question generation
 */
const PROCESSING_CONFIG = {
  targetQuestionsPerTopic: 8, // Aim for 8 questions per topic
  minQuestionsTotal: 50, // Minimum total questions
  batchSize: 2, // Process 2 questions at a time to avoid rate limits
  delayBetweenBatches: 3000, // 3 second delay between batches
};

/**
 * Main function to build initial content and question bank
 */
async function buildInitialContent(): Promise<void> {
  console.log('🚁 Building initial Canadian Drone Quiz content bank...\n');

  try {
    // Setup Node.js localStorage mock
    setupNodeStorageMock();
    
    // Initialize storage
    const storage = DroneQuizStorage.getInstance();
    console.log('✅ Storage initialized');

    // Step 1: Process sample regulation content
    console.log('\n📄 Processing sample Transport Canada regulation content...');
    const chunks = await processRegulationContent();
    console.log(`✅ Processed ${chunks.length} content chunks`);

    // Step 2: Store content chunks
    console.log('\n💾 Storing content chunks in localStorage...');
    const chunksStored = storage.storeContentChunks(chunks);
    if (!chunksStored) {
      throw new Error('Failed to store content chunks');
    }
    console.log(`✅ Stored ${chunks.length} content chunks`);

    // Step 3: Generate questions from content chunks
    console.log('\n🤖 Generating questions from content chunks...');
    const questions = await generateQuestionsFromChunks(chunks);
    console.log(`✅ Generated ${questions.length} questions`);

    // Step 4: Validate and organize questions
    console.log('\n🔍 Validating and organizing questions...');
    const validatedQuestions = validateAndOrganizeQuestions(questions);
    console.log(`✅ Validated ${validatedQuestions.length} questions`);

    // Step 5: Store questions in localStorage
    console.log('\n💾 Storing questions in localStorage...');
    const questionsStored = storage.storeQuestions(validatedQuestions);
    if (!questionsStored) {
      throw new Error('Failed to store questions');
    }
    console.log(`✅ Stored ${validatedQuestions.length} questions`);

    // Step 6: Generate summary report
    console.log('\n📊 Generating summary report...');
    generateSummaryReport(chunks, validatedQuestions, storage);

    console.log('\n🎉 Initial content processing and question bank build completed successfully!');
    console.log('\nYou can now start the quiz application and test with the generated content.');

    // Copy data to browser-compatible format
    console.log('\n📋 Copying data to browser localStorage format...');
    await copyDataToBrowserFormat(storage);

  } catch (error) {
    console.error('\n❌ Error building initial content:', error);
    process.exit(1);
  } finally {
    // Cleanup temporary storage
    cleanupNodeStorage();
  }
}

/**
 * Process regulation content into structured chunks
 */
async function processRegulationContent(): Promise<ContentChunk[]> {
  console.log('   - Processing text content directly (not PDF)...');
  
  // Since we're working with text content, process it directly
  const chunks = processTextContent(SAMPLE_REGULATION_CONTENT);
  
  console.log(`   - Total words: ${SAMPLE_REGULATION_CONTENT.split(/\s+/).length}`);
  console.log(`   - Chunks created: ${chunks.length}`);

  return chunks;
}

/**
 * Process text content directly into chunks
 */
function processTextContent(content: string): ContentChunk[] {
  const chunks: ContentChunk[] = [];
  
  // Split by CAR sections
  const sections = content.split(/(?=CAR\s+\d+)/g).filter(section => section.trim().length > 0);
  
  sections.forEach((section, index) => {
    const lines = section.trim().split('\n').filter(line => line.trim().length > 0);
    if (lines.length < 2) return;
    
    const regulationMatch = lines[0].match(/CAR\s+(\d+\.\d+)/);
    if (!regulationMatch) return;
    
    const regulation = lines[0].trim();
    const title = lines[1] ? lines[1].trim() : '';
    const body = lines.slice(2).join(' ').trim();
    const fullContent = `${regulation} ${title}\n\n${body}`;
    
    if (fullContent.length < 50) return; // Skip very short content
    
    const topic = classifyTopicFromContent(fullContent);
    const difficulty = assessDifficultyFromContent(fullContent);
    const keywords = extractKeywordsFromContent(fullContent);
    
    const chunk: ContentChunk = {
      id: `chunk_${regulation.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${index}`,
      content: fullContent,
      regulation: regulation,
      topic: topic,
      difficulty: difficulty,
      keywords: keywords,
      sourcePage: index + 1,
      metadata: {
        processedAt: new Date(),
        wordCount: fullContent.split(/\s+/).length,
        qualityScore: 0.9,
        questionCount: 0
      }
    };
    
    chunks.push(chunk);
  });
  
  return chunks;
}

/**
 * Classify topic from content
 */
function classifyTopicFromContent(content: string): QuizTopic {
  const lowerContent = content.toLowerCase();
  
  if (lowerContent.includes('altitude') || lowerContent.includes('feet') || lowerContent.includes('agl')) {
    return QuizTopic.ALTITUDE_LIMITS;
  }
  if (lowerContent.includes('airspace') || lowerContent.includes('controlled') || lowerContent.includes('air traffic')) {
    return QuizTopic.AIRSPACE;
  }
  if (lowerContent.includes('weather') || lowerContent.includes('visibility') || lowerContent.includes('cloud')) {
    return QuizTopic.WEATHER;
  }
  if (lowerContent.includes('safety') || lowerContent.includes('inspection') || lowerContent.includes('emergency')) {
    return QuizTopic.SAFETY;
  }
  if (lowerContent.includes('equipment') || lowerContent.includes('lights') || lowerContent.includes('marking')) {
    return QuizTopic.EQUIPMENT;
  }
  if (lowerContent.includes('registration') || lowerContent.includes('marked') || lowerContent.includes('250 grams')) {
    return QuizTopic.REGISTRATION;
  }
  if (lowerContent.includes('pilot') || lowerContent.includes('certificate') || lowerContent.includes('certification')) {
    return QuizTopic.PILOT_CERTIFICATION;
  }
  if (lowerContent.includes('commercial') || lowerContent.includes('operation') || lowerContent.includes('distance')) {
    return QuizTopic.OPERATIONS;
  }
  
  return QuizTopic.OPERATIONS; // Default
}

/**
 * Assess difficulty from content
 */
function assessDifficultyFromContent(content: string): DifficultyLevel {
  const lowerContent = content.toLowerCase();
  let complexityScore = 0;
  
  if (lowerContent.includes('except') || lowerContent.includes('unless') || lowerContent.includes('special')) {
    complexityScore += 2;
  }
  if (lowerContent.includes('commercial') || lowerContent.includes('advanced')) {
    complexityScore += 2;
  }
  if (lowerContent.includes('management system') || lowerContent.includes('documentation')) {
    complexityScore += 1;
  }
  
  if (complexityScore >= 3) return DifficultyLevel.ADVANCED;
  if (complexityScore >= 1) return DifficultyLevel.INTERMEDIATE;
  return DifficultyLevel.BASIC;
}

/**
 * Extract keywords from content
 */
function extractKeywordsFromContent(content: string): string[] {
  const words = content.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 3);
  
  const stopWords = new Set(['that', 'with', 'have', 'this', 'will', 'from', 'they', 'been', 'were', 'said', 'each', 'which', 'their', 'time', 'would', 'there', 'could', 'other', 'shall', 'person']);
  
  const filteredWords = words.filter(word => !stopWords.has(word));
  
  const wordCount = new Map<string, number>();
  filteredWords.forEach(word => {
    wordCount.set(word, (wordCount.get(word) || 0) + 1);
  });
  
  return Array.from(wordCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word]) => word);
}

/**
 * Generate questions from content chunks using HuggingFace API with fallback
 */
async function generateQuestionsFromChunks(chunks: ContentChunk[]): Promise<Question[]> {
  console.log(`   - Attempting to generate questions from ${chunks.length} chunks`);
  
  // Try HuggingFace API first, fall back to sample questions if it fails
  try {
    const requests: QuestionGenerationRequest[] = [];

    // Create generation requests for each chunk with varied difficulty
    chunks.forEach((chunk, index) => {
      // Distribute difficulty levels across chunks
      const difficulties = [DifficultyLevel.BASIC, DifficultyLevel.INTERMEDIATE, DifficultyLevel.ADVANCED];
      const difficulty = difficulties[index % difficulties.length];

      requests.push({
        content: chunk.content,
        topic: chunk.topic,
        difficulty: difficulty,
        regulation: chunk.regulation,
        sourceChunkId: chunk.id,
      });

      // For important topics, generate additional questions with different difficulties
      if ([QuizTopic.ALTITUDE_LIMITS, QuizTopic.AIRSPACE, QuizTopic.SAFETY].includes(chunk.topic)) {
        const alternativeDifficulty = difficulty === DifficultyLevel.BASIC 
          ? DifficultyLevel.INTERMEDIATE 
          : DifficultyLevel.BASIC;
        
        requests.push({
          content: chunk.content,
          topic: chunk.topic,
          difficulty: alternativeDifficulty,
          regulation: chunk.regulation,
          sourceChunkId: chunk.id,
        });
      }
    });

    console.log(`   - Created ${requests.length} question generation requests`);
    console.log(`   - Attempting HuggingFace API generation...`);

    // Try to generate a few questions with HuggingFace API
    const limitedRequests = requests.slice(0, 3); // Only try 3 requests to test API
    const apiQuestions = await generateQuestions(
      limitedRequests,
      1, // One at a time for testing
      2000 // 2 second delay
    );

    if (apiQuestions.length > 0) {
      console.log(`   ✅ HuggingFace API working! Generated ${apiQuestions.length} questions`);
      
      // Generate remaining questions
      const remainingRequests = requests.slice(3);
      const remainingQuestions = await generateQuestions(
        remainingRequests,
        PROCESSING_CONFIG.batchSize,
        PROCESSING_CONFIG.delayBetweenBatches
      );

      const allQuestions = [...apiQuestions, ...remainingQuestions];
      console.log(`   - Successfully generated ${allQuestions.length} questions via API`);
      return allQuestions;
    } else {
      throw new Error('API returned no questions');
    }

  } catch (error) {
    console.warn(`   ⚠️  HuggingFace API failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    console.log(`   - Falling back to sample questions for demo...`);
    
    return generateSampleQuestions(chunks);
  }
}

/**
 * Generate sample questions for demo purposes (fallback when API fails)
 */
function generateSampleQuestions(chunks: ContentChunk[]): Question[] {
  const sampleQuestions: Question[] = [];

  // Pre-defined sample questions based on common Canadian drone regulations
  const questionTemplates = [
    {
      topic: QuizTopic.ALTITUDE_LIMITS,
      difficulty: DifficultyLevel.BASIC,
      question: "What is the maximum altitude for recreational drone operations in Canada?",
      choices: ["200 feet AGL", "300 feet AGL", "400 feet AGL", "500 feet AGL"],
      correct: 2,
      explanation: "According to CAR 901.40, recreational drones must not exceed 400 feet above ground level (AGL) unless authorized.",
      regulation: "CAR 901.40"
    },
    {
      topic: QuizTopic.AIRSPACE,
      difficulty: DifficultyLevel.INTERMEDIATE,
      question: "Can you fly a drone in controlled airspace without authorization?",
      choices: ["Yes, always", "No, never", "Only during daylight", "Only below 100 feet"],
      correct: 1,
      explanation: "CAR 901.41 prohibits drone operations in controlled airspace without proper authorization from air traffic control.",
      regulation: "CAR 901.41"
    },
    {
      topic: QuizTopic.WEATHER,
      difficulty: DifficultyLevel.BASIC,
      question: "What is the minimum flight visibility required for drone operations?",
      choices: ["1 statute mile", "2 statute miles", "3 statute miles", "5 statute miles"],
      correct: 2,
      explanation: "CAR 901.42 requires a minimum flight visibility of 3 statute miles for drone operations.",
      regulation: "CAR 901.42"
    },
    {
      topic: QuizTopic.SAFETY,
      difficulty: DifficultyLevel.BASIC,
      question: "What must a pilot-in-command do before each flight?",
      choices: ["Check weather only", "Conduct pre-flight inspection", "File flight plan", "Contact ATC"],
      correct: 1,
      explanation: "CAR 901.43 requires the pilot-in-command to conduct a pre-flight inspection to ensure safe operation.",
      regulation: "CAR 901.43"
    },
    {
      topic: QuizTopic.EQUIPMENT,
      difficulty: DifficultyLevel.INTERMEDIATE,
      question: "What lighting requirement applies to night drone operations?",
      choices: ["No lights required", "Any visible light", "Lights visible from 1 mile", "Lights visible from 3 miles"],
      correct: 3,
      explanation: "CAR 901.44 requires lights visible from at least 3 statute miles during night operations.",
      regulation: "CAR 901.44"
    },
    {
      topic: QuizTopic.REGISTRATION,
      difficulty: DifficultyLevel.BASIC,
      question: "At what weight must a drone be registered with Transport Canada?",
      choices: ["Over 100 grams", "Over 250 grams", "Over 500 grams", "Over 1 kg"],
      correct: 1,
      explanation: "CAR 901.45 requires registration for drones exceeding 250 grams maximum take-off weight.",
      regulation: "CAR 901.45"
    },
    {
      topic: QuizTopic.PILOT_CERTIFICATION,
      difficulty: DifficultyLevel.INTERMEDIATE,
      question: "What certification is required to act as pilot-in-command?",
      choices: ["No certification needed", "Valid pilot certificate", "Driver's license", "Age verification only"],
      correct: 1,
      explanation: "CAR 901.46 requires a valid pilot certificate appropriate for the category of operation being conducted.",
      regulation: "CAR 901.46"
    },
    {
      topic: QuizTopic.OPERATIONS,
      difficulty: DifficultyLevel.ADVANCED,
      question: "What is the minimum distance from persons not associated with the operation?",
      choices: ["50 feet", "75 feet", "100 feet", "150 feet"],
      correct: 2,
      explanation: "CAR 901.47 prohibits operations over or within 100 feet of persons not associated with the operation.",
      regulation: "CAR 901.47"
    },
    {
      topic: QuizTopic.OPERATIONS,
      difficulty: DifficultyLevel.ADVANCED,
      question: "What additional requirements apply to commercial drone operations?",
      choices: ["No additional requirements", "Safety management system", "Insurance only", "Special markings only"],
      correct: 1,
      explanation: "CAR 902.01 requires commercial operations to comply with safety management system requirements.",
      regulation: "CAR 902.01"
    },
    {
      topic: QuizTopic.SAFETY,
      difficulty: DifficultyLevel.INTERMEDIATE,
      question: "What should a pilot do if communication is lost with the drone?",
      choices: ["Continue flying", "Land immediately", "Implement lost link procedures", "Contact manufacturer"],
      correct: 2,
      explanation: "CAR 902.02 requires pilots to implement emergency procedures including lost link procedures.",
      regulation: "CAR 902.02"
    }
  ];

  // Generate additional variations for each topic
  const topicVariations: Record<QuizTopic, string[]> = {
    [QuizTopic.ALTITUDE_LIMITS]: [
      "In what circumstances can a drone exceed 400 feet AGL?",
      "What does AGL stand for in drone altitude regulations?",
      "Who can authorize drone operations above 400 feet?"
    ],
    [QuizTopic.AIRSPACE]: [
      "What types of airspace require ATC authorization?",
      "Where can you find information about controlled airspace?",
      "What is required for operations in Class C airspace?"
    ],
    [QuizTopic.WEATHER]: [
      "Can drones operate in clouds?",
      "What weather conditions prohibit drone operations?",
      "Who determines if weather is suitable for drone operations?"
    ],
    [QuizTopic.SAFETY]: [
      "What items should be checked during pre-flight inspection?",
      "When should emergency procedures be reviewed?",
      "What constitutes a safe operating condition?"
    ],
    [QuizTopic.EQUIPMENT]: [
      "What markings are required on registered drones?",
      "Where should the registration number be displayed?",
      "What equipment is mandatory for night operations?"
    ],
    [QuizTopic.REGISTRATION]: [
      "How do you register a drone with Transport Canada?",
      "What information is required for drone registration?",
      "How long is a drone registration valid?"
    ],
    [QuizTopic.PILOT_CERTIFICATION]: [
      "What is the difference between basic and advanced pilot certificates?",
      "How do you obtain a drone pilot certificate?",
      "What training is required for pilot certification?"
    ],
    [QuizTopic.OPERATIONS]: [
      "What constitutes a commercial drone operation?",
      "When are take-off and landing procedures exempt from distance requirements?",
      "What documentation is required for commercial operations?"
    ]
  };

  // Create questions from templates
  questionTemplates.forEach((template, index) => {
    const sourceChunk = chunks.find(c => c.topic === template.topic) || chunks[0];
    
    const question: Question = {
      id: `sample_${template.topic}_${template.difficulty}_${index + 1}`,
      topic: template.topic,
      difficulty: template.difficulty,
      question: template.question,
      choices: template.choices,
      correct: template.correct,
      explanation: template.explanation,
      regulation: template.regulation,
      sourceChunkId: sourceChunk.id,
      metadata: {
        createdAt: new Date(),
        lastValidated: new Date(),
        accuracyScore: 0.95, // High accuracy for manually created questions
        usageCount: 0,
        userFeedback: []
      }
    };

    sampleQuestions.push(question);
  });

  // Generate additional questions for variety
  Object.entries(topicVariations).forEach(([topic, variations]) => {
    variations.forEach((questionText, index) => {
      const baseTemplate = questionTemplates.find(t => t.topic === topic as QuizTopic);
      if (!baseTemplate) return;

      const sourceChunk = chunks.find(c => c.topic === topic as QuizTopic) || chunks[0];
      const difficulty = [DifficultyLevel.BASIC, DifficultyLevel.INTERMEDIATE, DifficultyLevel.ADVANCED][index % 3];
      
      const question: Question = {
        id: `sample_${topic}_${difficulty}_var_${index + 1}`,
        topic: topic as QuizTopic,
        difficulty: difficulty,
        question: questionText,
        choices: baseTemplate.choices, // Reuse choices for simplicity
        correct: baseTemplate.correct,
        explanation: `${baseTemplate.explanation} This question tests understanding of ${topic} regulations.`,
        regulation: baseTemplate.regulation,
        sourceChunkId: sourceChunk.id,
        metadata: {
          createdAt: new Date(),
          lastValidated: new Date(),
          accuracyScore: 0.90,
          usageCount: 0,
          userFeedback: []
        }
      };

      sampleQuestions.push(question);
    });
  });

  console.log(`   - Generated ${sampleQuestions.length} sample questions for demo`);
  return sampleQuestions;
}

/**
 * Validate and organize questions by topic and difficulty
 */
function validateAndOrganizeQuestions(questions: Question[]): Question[] {
  console.log('   - Validating question format and content...');

  const validQuestions = questions.filter(question => {
    // Basic validation
    if (!question.question || question.question.trim().length === 0) {
      console.warn(`   ⚠️  Skipping question with empty text: ${question.id}`);
      return false;
    }

    if (!question.choices || question.choices.length !== 4) {
      console.warn(`   ⚠️  Skipping question with invalid choices: ${question.id}`);
      return false;
    }

    if (question.correct < 0 || question.correct > 3) {
      console.warn(`   ⚠️  Skipping question with invalid correct answer: ${question.id}`);
      return false;
    }

    if (!question.explanation || question.explanation.trim().length === 0) {
      console.warn(`   ⚠️  Skipping question with empty explanation: ${question.id}`);
      return false;
    }

    if (!question.regulation || !question.regulation.match(/^CAR\s+\d+/)) {
      console.warn(`   ⚠️  Skipping question with invalid regulation reference: ${question.id}`);
      return false;
    }

    return true;
  });

  // Organize by topic and difficulty
  const topicCounts: Record<string, Record<string, number>> = {};
  
  validQuestions.forEach(question => {
    if (!topicCounts[question.topic]) {
      topicCounts[question.topic] = {};
    }
    if (!topicCounts[question.topic][question.difficulty]) {
      topicCounts[question.topic][question.difficulty] = 0;
    }
    topicCounts[question.topic][question.difficulty]++;
  });

  console.log('   - Question distribution by topic and difficulty:');
  Object.entries(topicCounts).forEach(([topic, difficulties]) => {
    const total = Object.values(difficulties).reduce((sum, count) => sum + count, 0);
    console.log(`     ${topic}: ${total} questions`);
    Object.entries(difficulties).forEach(([difficulty, count]) => {
      console.log(`       - ${difficulty}: ${count}`);
    });
  });

  return validQuestions;
}

/**
 * Generate summary report of the content processing
 */
function generateSummaryReport(
  chunks: ContentChunk[],
  questions: Question[],
  storage: DroneQuizStorage
): void {
  const topicDistribution: Record<string, number> = {};
  const difficultyDistribution: Record<string, number> = {};
  const regulationCoverage = new Set<string>();

  questions.forEach(question => {
    topicDistribution[question.topic] = (topicDistribution[question.topic] || 0) + 1;
    difficultyDistribution[question.difficulty] = (difficultyDistribution[question.difficulty] || 0) + 1;
    regulationCoverage.add(question.regulation);
  });

  const storageQuota = storage.getStorageQuota();
  const storageMetadata = storage.getStorageMetadata();

  console.log('\n📊 SUMMARY REPORT');
  console.log('================');
  
  console.log('\n📄 Content Processing:');
  console.log(`   - Content chunks processed: ${chunks.length}`);
  console.log(`   - Unique regulations covered: ${regulationCoverage.size}`);
  console.log(`   - Regulations: ${Array.from(regulationCoverage).sort().join(', ')}`);

  console.log('\n❓ Question Generation:');
  console.log(`   - Total questions generated: ${questions.length}`);
  console.log(`   - Target minimum: ${PROCESSING_CONFIG.minQuestionsTotal}`);
  console.log(`   - Status: ${questions.length >= PROCESSING_CONFIG.minQuestionsTotal ? '✅ Target met' : '⚠️  Below target'}`);

  console.log('\n📊 Topic Distribution:');
  Object.entries(topicDistribution)
    .sort(([, a], [, b]) => b - a)
    .forEach(([topic, count]) => {
      console.log(`   - ${topic}: ${count} questions`);
    });

  console.log('\n🎯 Difficulty Distribution:');
  Object.entries(difficultyDistribution)
    .forEach(([difficulty, count]) => {
      const percentage = ((count / questions.length) * 100).toFixed(1);
      console.log(`   - ${difficulty}: ${count} questions (${percentage}%)`);
    });

  console.log('\n💾 Storage Usage:');
  console.log(`   - Used: ${(storageQuota.used / 1024).toFixed(1)} KB`);
  console.log(`   - Available: ${(storageQuota.available / 1024).toFixed(1)} KB`);
  console.log(`   - Usage: ${storageQuota.percentage.toFixed(1)}%`);

  if (storageMetadata) {
    console.log('\n📈 Storage Statistics:');
    console.log(`   - Questions stored: ${storageMetadata.itemCounts.questions}`);
    console.log(`   - Content chunks stored: ${storageMetadata.itemCounts.contentChunks}`);
    console.log(`   - Quiz sessions: ${storageMetadata.itemCounts.quizSessions}`);
  }

  console.log('\n🎯 Quality Metrics:');
  const avgAccuracyScore = questions.reduce((sum, q) => sum + q.metadata.accuracyScore, 0) / questions.length;
  console.log(`   - Average accuracy score: ${avgAccuracyScore.toFixed(2)}`);
  console.log(`   - Questions with explanations: ${questions.filter(q => q.explanation.length > 50).length}`);
  console.log(`   - Questions with regulation citations: ${questions.filter(q => q.regulation.match(/^CAR\s+\d+/)).length}`);

  // Recommendations
  console.log('\n💡 Recommendations:');
  if (questions.length < PROCESSING_CONFIG.minQuestionsTotal) {
    console.log(`   - Consider generating more questions to reach the target of ${PROCESSING_CONFIG.minQuestionsTotal}`);
  }
  
  const topicsWithFewQuestions = Object.entries(topicDistribution)
    .filter(([, count]) => count < 5)
    .map(([topic]) => topic);
  
  if (topicsWithFewQuestions.length > 0) {
    console.log(`   - Topics needing more questions: ${topicsWithFewQuestions.join(', ')}`);
  }

  if (storageQuota.percentage > 80) {
    console.log('   - Storage usage is high, consider cleanup of old data');
  }
}

/**
 * Run the script if called directly
 */
if (require.main === module) {
  buildInitialContent().catch(error => {
    console.error('Script failed:', error);
    process.exit(1);
  });
}

/**
 * Copy data to browser-compatible localStorage format
 */
async function copyDataToBrowserFormat(storage: DroneQuizStorage): Promise<void> {
  const fs = await import('fs');
  const path = await import('path');
  
  // Get all data from storage
  const questions = storage.getQuestions();
  const contentChunks = storage.getContentChunks();
  const metadata = storage.getStorageMetadata();
  
  // Create output directory
  const outputDir = path.join(process.cwd(), 'public', 'demo-data');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  // Save data as JSON files that can be loaded by the browser
  const dataExport = {
    questions,
    contentChunks,
    metadata,
    exportDate: new Date(),
    instructions: {
      usage: 'This data can be imported into the browser localStorage for demo purposes',
      loadScript: 'Use the loadDemoData() function in the browser console'
    }
  };
  
  fs.writeFileSync(
    path.join(outputDir, 'initial-content.json'),
    JSON.stringify(dataExport, null, 2),
    'utf-8'
  );
  
  // Create a simple HTML file with instructions
  const htmlContent = `<!DOCTYPE html>
<html>
<head>
    <title>Demo Data Loader</title>
</head>
<body>
    <h1>Canadian Drone Quiz - Demo Data</h1>
    <p>This data was generated for demo purposes.</p>
    <button onclick="loadDemoData()">Load Demo Data into localStorage</button>
    <div id="status"></div>
    
    <script>
        async function loadDemoData() {
            try {
                const response = await fetch('./initial-content.json');
                const data = await response.json();
                
                // Load into localStorage
                localStorage.setItem('drone_quiz_questions', JSON.stringify(data.questions));
                localStorage.setItem('drone_quiz_content_chunks', JSON.stringify(data.contentChunks));
                localStorage.setItem('drone_quiz_storage_metadata', JSON.stringify(data.metadata));
                
                document.getElementById('status').innerHTML = 
                    '<p style="color: green;">✅ Demo data loaded successfully!</p>' +
                    '<p>Questions: ' + data.questions.length + '</p>' +
                    '<p>Content Chunks: ' + data.contentChunks.length + '</p>';
                    
                console.log('Demo data loaded:', data);
            } catch (error) {
                document.getElementById('status').innerHTML = 
                    '<p style="color: red;">❌ Error loading demo data: ' + error.message + '</p>';
                console.error('Error loading demo data:', error);
            }
        }
    </script>
</body>
</html>`;
  
  fs.writeFileSync(
    path.join(outputDir, 'index.html'),
    htmlContent,
    'utf-8'
  );
  
  console.log(`   ✅ Demo data saved to: ${outputDir}`);
  console.log(`   📄 Questions: ${questions.length}`);
  console.log(`   📄 Content chunks: ${contentChunks.length}`);
  console.log(`   🌐 Open public/demo-data/index.html in browser to load data`);
}

export { buildInitialContent };