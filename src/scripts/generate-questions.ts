#!/usr/bin/env tsx

/**
 * CLI utility for generating questions from content chunks
 * Usage: npm run generate-questions [options]
 */

import { questionManager } from '../lib/question-manager';
import { storage } from '../lib/storage';
import { QuizTopic, DifficultyLevel } from '../types';

interface CLIOptions {
  topic?: QuizTopic;
  difficulty?: DifficultyLevel;
  count?: number;
  cleanup?: boolean;
  stats?: boolean;
  export?: boolean;
  help?: boolean;
}

/**
 * Parse command line arguments
 */
function parseArgs(): CLIOptions {
  const args = process.argv.slice(2);
  const options: CLIOptions = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    switch (arg) {
      case '--topic':
      case '-t':
        const topic = args[++i] as QuizTopic;
        if (Object.values(QuizTopic).includes(topic)) {
          options.topic = topic;
        } else {
          console.error(`Invalid topic: ${topic}`);
          console.error(`Valid topics: ${Object.values(QuizTopic).join(', ')}`);
          process.exit(1);
        }
        break;
        
      case '--difficulty':
      case '-d':
        const difficulty = args[++i] as DifficultyLevel;
        if (Object.values(DifficultyLevel).includes(difficulty)) {
          options.difficulty = difficulty;
        } else {
          console.error(`Invalid difficulty: ${difficulty}`);
          console.error(`Valid difficulties: ${Object.values(DifficultyLevel).join(', ')}`);
          process.exit(1);
        }
        break;
        
      case '--count':
      case '-c':
        const count = parseInt(args[++i]);
        if (isNaN(count) || count < 1 || count > 50) {
          console.error('Count must be a number between 1 and 50');
          process.exit(1);
        }
        options.count = count;
        break;
        
      case '--cleanup':
        options.cleanup = true;
        break;
        
      case '--stats':
      case '-s':
        options.stats = true;
        break;
        
      case '--export':
      case '-e':
        options.export = true;
        break;
        
      case '--help':
      case '-h':
        options.help = true;
        break;
        
      default:
        console.error(`Unknown option: ${arg}`);
        options.help = true;
        break;
    }
  }

  return options;
}

/**
 * Display help information
 */
function showHelp() {
  console.log(`
Canadian Drone Quiz - Question Generator

Usage: npm run generate-questions [options]

Options:
  -t, --topic <topic>        Generate questions for specific topic
                            Valid topics: ${Object.values(QuizTopic).join(', ')}
  
  -d, --difficulty <level>   Generate questions for specific difficulty
                            Valid levels: ${Object.values(DifficultyLevel).join(', ')}
  
  -c, --count <number>       Number of questions to generate (1-50)
  
  --cleanup                  Clean up low-quality questions before generating
  
  -s, --stats               Show question bank statistics
  
  -e, --export              Export question bank to JSON file
  
  -h, --help                Show this help message

Examples:
  npm run generate-questions --stats
  npm run generate-questions --topic ALTITUDE_LIMITS --count 10
  npm run generate-questions --difficulty BASIC --count 5
  npm run generate-questions --cleanup --topic AIRSPACE
  npm run generate-questions --export
`);
}

/**
 * Display question bank statistics
 */
function displayStats() {
  console.log('\n📊 Question Bank Statistics');
  console.log('═'.repeat(50));
  
  const stats = questionManager.getQuestionBankStats();
  
  console.log(`Total Questions: ${stats.totalQuestions}`);
  console.log(`Average Quality Score: ${stats.averageQualityScore.toFixed(2)}`);
  console.log(`Last Generated: ${stats.lastGenerated ? stats.lastGenerated.toLocaleDateString() : 'Never'}`);
  
  console.log('\nQuestions by Topic:');
  Object.entries(stats.questionsByTopic).forEach(([topic, count]) => {
    if (count > 0) {
      console.log(`  ${topic}: ${count}`);
    }
  });
  
  console.log('\nQuestions by Difficulty:');
  Object.entries(stats.questionsByDifficulty).forEach(([difficulty, count]) => {
    if (count > 0) {
      console.log(`  ${difficulty}: ${count}`);
    }
  });
  
  console.log('\nStorage Usage:');
  console.log(`  Used: ${(stats.storageUsage.used / 1024).toFixed(1)} KB`);
  console.log(`  Available: ${(stats.storageUsage.available / 1024).toFixed(1)} KB`);
  console.log(`  Percentage: ${stats.storageUsage.percentage.toFixed(1)}%`);
}

/**
 * Generate questions based on options
 */
async function generateQuestions(options: CLIOptions) {
  console.log('\n🤖 Generating Questions');
  console.log('═'.repeat(50));
  
  const generationOptions: any = {};
  
  if (options.topic) {
    generationOptions.topics = [options.topic];
    console.log(`Topic: ${options.topic}`);
  }
  
  if (options.difficulty) {
    generationOptions.difficulties = [options.difficulty];
    console.log(`Difficulty: ${options.difficulty}`);
  }
  
  if (options.count) {
    generationOptions.maxQuestions = options.count;
    console.log(`Count: ${options.count}`);
  }
  
  console.log('\nStarting generation...');
  const startTime = Date.now();
  
  try {
    const result = await questionManager.generateQuestionsFromAllChunks(generationOptions);
    const duration = Date.now() - startTime;
    
    console.log('\n✅ Generation Complete');
    console.log(`Duration: ${(duration / 1000).toFixed(1)}s`);
    console.log(`Requested: ${result.totalRequested}`);
    console.log(`Generated: ${result.totalGenerated}`);
    console.log(`Failed: ${result.totalFailed}`);
    console.log(`Average Quality: ${result.qualityStats.averageScore.toFixed(2)}`);
    
    if (result.errors.length > 0) {
      console.log('\n⚠️  Errors:');
      result.errors.forEach(error => console.log(`  - ${error}`));
    }
    
    if (result.questions.length > 0) {
      console.log('\n📝 Sample Generated Question:');
      const sample = result.questions[0];
      console.log(`Q: ${sample.question}`);
      console.log(`Choices: ${sample.choices.join(', ')}`);
      console.log(`Correct: ${sample.choices[sample.correct]}`);
      console.log(`Regulation: ${sample.regulation}`);
    }
    
  } catch (error) {
    console.error('\n❌ Generation Failed');
    console.error(error instanceof Error ? error.message : 'Unknown error');
    process.exit(1);
  }
}

/**
 * Clean up low-quality questions
 */
function cleanupQuestions() {
  console.log('\n🧹 Cleaning Up Questions');
  console.log('═'.repeat(50));
  
  const result = questionManager.cleanupQuestionBank({
    minQualityScore: 0.7,
    minUsageCount: 0,
    maxAge: 90,
  });
  
  console.log(`Removed: ${result.removed} questions`);
  console.log(`Remaining: ${result.remaining} questions`);
  
  if (result.errors.length > 0) {
    console.log('\n⚠️  Errors:');
    result.errors.forEach(error => console.log(`  - ${error}`));
  }
}

/**
 * Export question bank
 */
function exportQuestionBank() {
  console.log('\n📤 Exporting Question Bank');
  console.log('═'.repeat(50));
  
  try {
    const exportData = questionManager.exportQuestionBank();
    const filename = `question-bank-${new Date().toISOString().split('T')[0]}.json`;
    
    // In a real CLI, you'd write to file system
    console.log(`Export would be saved to: ${filename}`);
    console.log(`Total questions: ${exportData.questions.length}`);
    console.log(`File size: ${(exportData.metadata.totalSize / 1024).toFixed(1)} KB`);
    console.log(`Export date: ${exportData.exportDate.toLocaleString()}`);
    
  } catch (error) {
    console.error('\n❌ Export Failed');
    console.error(error instanceof Error ? error.message : 'Unknown error');
    process.exit(1);
  }
}

/**
 * Check if content chunks are available
 */
function checkContentChunks(): boolean {
  const chunks = storage.getContentChunks();
  
  if (chunks.length === 0) {
    console.error('\n❌ No content chunks found');
    console.error('Please process some PDF content first using the /api/process-pdf endpoint');
    return false;
  }
  
  console.log(`\n📚 Found ${chunks.length} content chunks`);
  return true;
}

/**
 * Main CLI function
 */
async function main() {
  const options = parseArgs();
  
  if (options.help) {
    showHelp();
    return;
  }
  
  console.log('🚁 Canadian Drone Quiz - Question Generator');
  console.log('═'.repeat(50));
  
  // Always show stats first
  if (options.stats || (!options.cleanup && !options.export && !options.topic && !options.difficulty && !options.count)) {
    displayStats();
  }
  
  // Check for content chunks if we need to generate
  if (options.topic || options.difficulty || options.count) {
    if (!checkContentChunks()) {
      process.exit(1);
    }
  }
  
  // Perform cleanup if requested
  if (options.cleanup) {
    cleanupQuestions();
  }
  
  // Generate questions if requested
  if (options.topic || options.difficulty || options.count) {
    await generateQuestions(options);
  }
  
  // Export if requested
  if (options.export) {
    exportQuestionBank();
  }
  
  console.log('\n✨ Done!');
}

// Run the CLI
if (require.main === module) {
  main().catch(error => {
    console.error('\n💥 Unexpected error:', error);
    process.exit(1);
  });
}

export { main as generateQuestionsCLI };