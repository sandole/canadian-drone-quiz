# Question Generation and Management System

This document describes the comprehensive question generation and management system implemented for the Canadian Drone Quiz App.

## Overview

The question generation system uses RAG (Retrieval-Augmented Generation) principles to create high-quality multiple choice questions from Canadian drone regulations. It leverages HuggingFace's free tier APIs for question generation while maintaining strict quality controls and cost efficiency.

## Architecture

### Core Components

1. **QuestionManager** (`src/lib/question-manager.ts`)
   - Main orchestrator for question generation workflows
   - Handles batch processing with rate limiting
   - Implements quality validation and scoring
   - Manages question bank operations

2. **HuggingFace Integration** (`src/lib/huggingface.ts`)
   - API integration with retry logic and rate limiting
   - Optimized prompts for Canadian drone regulations
   - Usage tracking to stay within free tier limits

3. **Storage System** (`src/lib/storage.ts`)
   - localStorage-based persistence with quota management
   - Data serialization with Date object handling
   - Schema migrations and cleanup utilities

4. **Content Validator** (`src/lib/content-validator.ts`)
   - Validates regulation content integrity
   - Ensures proper chunking and context preservation
   - Quality scoring for content chunks

## Features

### Question Generation Workflow

```typescript
import { questionManager } from '@/lib/question-manager';
import { QuizTopic, DifficultyLevel } from '@/types';

// Generate questions for specific topic
const result = await questionManager.generateQuestionsForTopic(
  QuizTopic.ALTITUDE_LIMITS,
  DifficultyLevel.BASIC,
  5
);

// Generate balanced questions across all topics
const balancedResult = await questionManager.generateQuestionsFromAllChunks({
  maxQuestions: 20,
  balanceDistribution: true,
});
```

### Quality Validation

- **Content Validation**: Ensures questions reference proper regulations
- **Structure Validation**: Validates question format and choices
- **Quality Scoring**: Calculates quality scores based on multiple factors
- **User Feedback Integration**: Updates quality scores based on usage patterns

### Batch Processing

- **Rate Limiting**: Respects HuggingFace API limits with exponential backoff
- **Batch Size Control**: Configurable batch sizes for optimal performance
- **Error Handling**: Graceful handling of API failures with retry logic
- **Progress Tracking**: Detailed reporting of generation progress

### Question Bank Management

```typescript
// Get comprehensive statistics
const stats = questionManager.getQuestionBankStats();

// Clean up low-quality questions
const cleanupResult = questionManager.cleanupQuestionBank({
  minQualityScore: 0.7,
  maxAge: 90, // days
});

// Export question bank
const exportData = questionManager.exportQuestionBank();

// Import questions
const importResult = questionManager.importQuestionBank(questions);
```

## API Endpoints

### POST /api/question-manager

Comprehensive question management API with multiple actions:

#### Generate Questions
```bash
curl -X POST /api/question-manager \
  -H "Content-Type: application/json" \
  -d '{
    "action": "generate",
    "options": {
      "topics": ["ALTITUDE_LIMITS"],
      "difficulties": ["BASIC"],
      "maxQuestions": 5
    }
  }'
```

#### Get Statistics
```bash
curl -X GET /api/question-manager
```

#### Cleanup Questions
```bash
curl -X POST /api/question-manager \
  -H "Content-Type: application/json" \
  -d '{
    "action": "cleanup",
    "options": {
      "minQualityScore": 0.7,
      "maxAge": 60
    }
  }'
```

#### Export Question Bank
```bash
curl -X POST /api/question-manager \
  -H "Content-Type: application/json" \
  -d '{"action": "export"}'
```

#### Get Question Quality Metrics
```bash
curl -X POST /api/question-manager \
  -H "Content-Type: application/json" \
  -d '{
    "action": "quality",
    "options": {"questionId": "q1"}
  }'
```

## React Hook Integration

### useQuestionManager Hook

```typescript
import { useQuestionManager } from '@/hooks/useQuestionManager';

function QuestionGeneratorComponent() {
  const {
    isGenerating,
    stats,
    lastGenerationResult,
    error,
    generateQuestions,
    loadStats,
    cleanupQuestionBank,
    exportQuestionBank,
  } = useQuestionManager();

  const handleGenerate = async () => {
    try {
      await generateQuestions({
        topics: [QuizTopic.SAFETY],
        maxQuestions: 10,
      });
    } catch (error) {
      console.error('Generation failed:', error);
    }
  };

  return (
    <div>
      {isGenerating && <p>Generating questions...</p>}
      {stats && <p>Total questions: {stats.totalQuestions}</p>}
      <button onClick={handleGenerate}>Generate Questions</button>
    </div>
  );
}
```

## CLI Utility

### Command Line Interface

```bash
# Show statistics
npm run generate-questions --stats

# Generate questions for specific topic
npm run generate-questions --topic ALTITUDE_LIMITS --count 10

# Generate questions with specific difficulty
npm run generate-questions --difficulty BASIC --count 5

# Clean up and generate
npm run generate-questions --cleanup --topic AIRSPACE

# Export question bank
npm run generate-questions --export

# Show help
npm run generate-questions --help
```

### Available Options

- `--topic, -t`: Generate for specific topic (ALTITUDE_LIMITS, AIRSPACE, etc.)
- `--difficulty, -d`: Generate for specific difficulty (BASIC, INTERMEDIATE, ADVANCED)
- `--count, -c`: Number of questions to generate (1-50)
- `--cleanup`: Clean up low-quality questions first
- `--stats, -s`: Show question bank statistics
- `--export, -e`: Export question bank to JSON
- `--help, -h`: Show help information

## Configuration

### Generation Configuration

```typescript
const config: QuestionGenerationConfig = {
  batchSize: 2,                    // Questions per batch
  maxQuestionsPerChunk: 3,         // Max questions per content chunk
  minQualityScore: 0.7,            // Minimum quality threshold
  delayBetweenBatches: 3000,       // Delay in milliseconds
  retryAttempts: 2,                // Number of retry attempts
  enableQualityValidation: true,   // Enable quality validation
};
```

### HuggingFace Configuration

```typescript
const HUGGINGFACE_CONFIG = {
  baseUrl: 'https://api-inference.huggingface.co/models',
  model: 'microsoft/DialoGPT-medium',
  maxRetries: 3,
  retryDelay: 1000,
  timeout: 30000,
  maxTokens: 800,
  rateLimitDelay: 2000,
};
```

## Quality Metrics

### Question Quality Factors

1. **Content Quality** (40%)
   - Regulation reference accuracy
   - Question clarity and specificity
   - Answer choice diversity

2. **Structure Quality** (30%)
   - Proper multiple choice format
   - Appropriate question length
   - Clear explanation with citations

3. **Usage Performance** (30%)
   - User answer accuracy rates
   - Response time patterns
   - User feedback ratings

### Quality Score Calculation

```typescript
function calculateQuestionQuality(question: Question): number {
  let score = 0.5; // Base score
  
  // Question length appropriateness
  if (question.question.length >= 20 && question.question.length <= 150) {
    score += 0.2;
  }
  
  // Choice diversity
  const variance = calculateChoiceVariance(question.choices);
  if (variance >= 20) {
    score += 0.1;
  }
  
  // Explanation quality
  if (question.explanation.includes(question.regulation)) {
    score += 0.2;
  }
  
  // Avoid vague language
  if (!hasVagueWords(question.question)) {
    score += 0.1;
  }
  
  return Math.min(1.0, score);
}
```

## Storage Management

### localStorage Schema

```typescript
interface StorageSchema {
  questions: Question[];           // Generated questions
  contentChunks: ContentChunk[];   // Processed regulation content
  quizSessions: QuizSession[];     // User quiz sessions
  userProgress: UserProgress;      // Persistent user progress
  metadata: StorageMetadata;       // Storage management info
}
```

### Storage Quotas and Cleanup

- **Maximum Storage**: 4.5MB (safe limit for 5MB localStorage)
- **Automatic Cleanup**: Removes old sessions and unused questions
- **Manual Cleanup**: Configurable cleanup with quality thresholds
- **Data Migration**: Schema versioning with automatic migrations

## Error Handling

### API Error Types

```typescript
class HuggingFaceError extends Error {
  constructor(message: string, statusCode?: number, retryable: boolean = false);
}

class RateLimitError extends HuggingFaceError {
  constructor(message: string = 'Rate limit exceeded');
}
```

### Error Recovery Strategies

1. **Exponential Backoff**: Increasing delays between retry attempts
2. **Graceful Degradation**: Continue with partial results on failures
3. **User Feedback**: Clear error messages with actionable suggestions
4. **Fallback Mechanisms**: Use cached questions when API is unavailable

## Testing

### Test Coverage

- **Unit Tests**: Core logic and utilities (95%+ coverage)
- **Integration Tests**: API endpoints and workflows
- **React Hook Tests**: Component integration and state management
- **Error Scenario Tests**: Failure modes and recovery

### Running Tests

```bash
# Run all question manager tests
npm test -- --testPathPatterns="question-manager"

# Run specific test file
npm test src/lib/__tests__/question-manager.test.ts

# Run with coverage
npm test -- --coverage --testPathPatterns="question-manager"
```

## Performance Considerations

### Optimization Strategies

1. **Batch Processing**: Process multiple requests concurrently
2. **Caching**: Aggressive caching to minimize API calls
3. **Rate Limiting**: Respect API limits to avoid throttling
4. **Quality Filtering**: Pre-filter content to improve generation success
5. **Storage Optimization**: Efficient serialization and compression

### Monitoring and Metrics

- **API Usage Tracking**: Monitor monthly quota consumption
- **Generation Success Rates**: Track successful vs failed generations
- **Quality Score Trends**: Monitor question quality over time
- **Storage Usage**: Track localStorage consumption and cleanup effectiveness

## Best Practices

### Content Preparation

1. **High-Quality Chunks**: Ensure content chunks are well-formed and complete
2. **Proper Regulation References**: Validate CAR section references
3. **Topic Classification**: Accurate topic and difficulty classification
4. **Keyword Extraction**: Relevant keywords for better question generation

### Generation Workflow

1. **Start Small**: Begin with small batches to test quality
2. **Monitor Quality**: Regularly check quality scores and user feedback
3. **Balance Topics**: Ensure even distribution across topics
4. **Regular Cleanup**: Remove low-quality questions periodically

### Quality Assurance

1. **Manual Review**: Periodically review generated questions
2. **User Feedback**: Collect and act on user feedback
3. **Performance Monitoring**: Track question performance in quizzes
4. **Continuous Improvement**: Refine prompts and validation rules

## Troubleshooting

### Common Issues

1. **Rate Limit Exceeded**
   - Solution: Increase delays between batches
   - Monitor: Check API usage statistics

2. **Low Quality Questions**
   - Solution: Improve content chunks and prompts
   - Monitor: Track quality scores and user feedback

3. **Storage Quota Exceeded**
   - Solution: Run cleanup or increase cleanup frequency
   - Monitor: Check storage usage regularly

4. **Generation Failures**
   - Solution: Check content chunk quality and API connectivity
   - Monitor: Review error logs and retry patterns

### Debug Mode

Enable detailed logging by setting environment variables:

```bash
DEBUG=question-manager npm run generate-questions --stats
VERBOSE_LOGGING=true npm run dev
```

## Future Enhancements

### Planned Features

1. **Advanced Quality Metrics**: More sophisticated quality scoring
2. **A/B Testing**: Test different generation strategies
3. **Machine Learning**: Learn from user interactions to improve quality
4. **Multi-Language Support**: Generate questions in French
5. **Advanced Analytics**: Detailed performance and usage analytics

### Integration Opportunities

1. **External APIs**: Integration with Transport Canada APIs
2. **Content Management**: CMS integration for regulation updates
3. **Analytics Platforms**: Integration with analytics services
4. **Notification Systems**: Alerts for quality issues or quota limits

## Contributing

### Development Setup

1. Clone the repository
2. Install dependencies: `npm install`
3. Set up environment variables (see `.env.example`)
4. Run tests: `npm test`
5. Start development server: `npm run dev`

### Code Style

- Follow TypeScript best practices
- Use meaningful variable and function names
- Add comprehensive JSDoc comments
- Write tests for new features
- Follow the existing error handling patterns

### Pull Request Guidelines

1. Include tests for new functionality
2. Update documentation as needed
3. Ensure all tests pass
4. Follow the existing code style
5. Add appropriate error handling