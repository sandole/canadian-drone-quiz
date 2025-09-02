import { ContentChunk } from '../types';

/**
 * Validation result for content chunks
 */
export interface ValidationResult {
  isValid: boolean;
  score: number;
  issues: ValidationIssue[];
  recommendations: string[];
}

/**
 * Validation issue details
 */
export interface ValidationIssue {
  type: ValidationIssueType;
  severity: 'low' | 'medium' | 'high';
  message: string;
  location?: string;
}

/**
 * Types of validation issues
 */
export enum ValidationIssueType {
  INCOMPLETE_REGULATION = 'incomplete_regulation',
  MISSING_CONTEXT = 'missing_context',
  INVALID_REFERENCE = 'invalid_reference',
  POOR_CHUNKING = 'poor_chunking',
  LOW_QUALITY_CONTENT = 'low_quality_content',
  INCONSISTENT_FORMATTING = 'inconsistent_formatting'
}

/**
 * Content validator for ensuring regulation integrity
 */
export class ContentValidator {
  
  /**
   * Validate a single content chunk
   */
  validateChunk(chunk: ContentChunk): ValidationResult {
    const issues: ValidationIssue[] = [];
    let score = 1.0;

    // Check regulation reference format
    const regValidation = this.validateRegulationReference(chunk.regulation);
    if (!regValidation.isValid) {
      issues.push(...regValidation.issues);
      score -= 0.2;
    }

    // Check content completeness
    const contentValidation = this.validateContentCompleteness(chunk.content);
    if (!contentValidation.isValid) {
      issues.push(...contentValidation.issues);
      score -= 0.3;
    }

    // Check content quality
    const qualityValidation = this.validateContentQuality(chunk);
    if (!qualityValidation.isValid) {
      issues.push(...qualityValidation.issues);
      score -= 0.2;
    }

    // Check metadata consistency
    const metadataValidation = this.validateMetadata(chunk);
    if (!metadataValidation.isValid) {
      issues.push(...metadataValidation.issues);
      score -= 0.1;
    }

    const recommendations = this.generateRecommendations(issues);

    return {
      isValid: score >= 0.7,
      score: Math.max(0, score),
      issues,
      recommendations
    };
  }

  /**
   * Validate multiple chunks for consistency
   */
  validateChunks(chunks: ContentChunk[]): ValidationResult {
    if (chunks.length === 0) {
      return {
        isValid: true,
        score: 0,
        issues: [],
        recommendations: []
      };
    }

    const allIssues: ValidationIssue[] = [];
    let totalScore = 0;

    // Validate individual chunks
    for (const chunk of chunks) {
      const result = this.validateChunk(chunk);
      allIssues.push(...result.issues);
      totalScore += result.score;
    }

    // Check for cross-chunk consistency
    const consistencyIssues = this.validateChunkConsistency(chunks);
    allIssues.push(...consistencyIssues);

    const averageScore = totalScore / chunks.length;
    const finalScore = consistencyIssues.length > 0 ? averageScore * 0.9 : averageScore;

    return {
      isValid: finalScore >= 0.7 && allIssues.filter(i => i.severity === 'high').length === 0,
      score: finalScore,
      issues: allIssues,
      recommendations: this.generateRecommendations(allIssues)
    };
  }

  /**
   * Validate regulation reference format
   */
  private validateRegulationReference(regulation: string): ValidationResult {
    const issues: ValidationIssue[] = [];
    
    // Check for valid CAR format
    const carPattern = /^CAR\s+\d+(?:\.\d+)*(?:\([a-z]\))?$/;
    const generalPattern = /^[A-Z][A-Z_]+[A-Z0-9_]*$/;
    
    if (!carPattern.test(regulation) && !generalPattern.test(regulation)) {
      issues.push({
        type: ValidationIssueType.INVALID_REFERENCE,
        severity: 'medium',
        message: `Invalid regulation reference format: "${regulation}". Expected CAR format (e.g., "CAR 901.40") or general format.`,
        location: 'regulation'
      });
    }

    return {
      isValid: issues.length === 0,
      score: issues.length === 0 ? 1.0 : 0.5,
      issues,
      recommendations: []
    };
  }

  /**
   * Validate content completeness
   */
  private validateContentCompleteness(content: string): ValidationResult {
    const issues: ValidationIssue[] = [];
    
    // Check for minimum content length
    if (content.length < 100) {
      issues.push({
        type: ValidationIssueType.POOR_CHUNKING,
        severity: 'high',
        message: 'Content chunk is too short and may lack sufficient context.',
        location: 'content'
      });
    }

    // Check for incomplete sentences
    if (!content.trim().endsWith('.') && !content.trim().endsWith(':') && !content.trim().endsWith(';')) {
      issues.push({
        type: ValidationIssueType.INCOMPLETE_REGULATION,
        severity: 'medium',
        message: 'Content appears to end abruptly without proper sentence completion.',
        location: 'content'
      });
    }

    // Check for missing context indicators
    const contextIndicators = ['shall', 'must', 'may', 'should', 'pilot', 'aircraft', 'operation'];
    const hasContext = contextIndicators.some(indicator => 
      content.toLowerCase().includes(indicator)
    );
    
    if (!hasContext) {
      issues.push({
        type: ValidationIssueType.MISSING_CONTEXT,
        severity: 'low',
        message: 'Content may lack regulatory context or key aviation terms.',
        location: 'content'
      });
    }

    return {
      isValid: issues.filter(i => i.severity === 'high').length === 0,
      score: issues.length === 0 ? 1.0 : Math.max(0.3, 1.0 - (issues.length * 0.2)),
      issues,
      recommendations: []
    };
  }

  /**
   * Validate content quality
   */
  private validateContentQuality(chunk: ContentChunk): ValidationResult {
    const issues: ValidationIssue[] = [];
    
    // Check quality score from metadata
    if (chunk.metadata.qualityScore < 0.5) {
      issues.push({
        type: ValidationIssueType.LOW_QUALITY_CONTENT,
        severity: 'medium',
        message: `Content quality score is low (${chunk.metadata.qualityScore.toFixed(2)}). Consider reviewing chunking strategy.`,
        location: 'metadata'
      });
    }

    // Check word count appropriateness
    if (chunk.metadata.wordCount < 20) {
      issues.push({
        type: ValidationIssueType.POOR_CHUNKING,
        severity: 'medium',
        message: 'Content chunk has very few words and may not provide sufficient information.',
        location: 'content'
      });
    }

    // Check for formatting issues
    if (chunk.content.includes('  ') || chunk.content.includes('\t')) {
      issues.push({
        type: ValidationIssueType.INCONSISTENT_FORMATTING,
        severity: 'low',
        message: 'Content contains inconsistent spacing or formatting.',
        location: 'content'
      });
    }

    return {
      isValid: issues.length === 0,
      score: issues.length === 0 ? 1.0 : Math.max(0.4, 1.0 - (issues.length * 0.15)),
      issues,
      recommendations: []
    };
  }

  /**
   * Validate metadata consistency
   */
  private validateMetadata(chunk: ContentChunk): ValidationResult {
    const issues: ValidationIssue[] = [];
    
    // Check if word count matches actual content
    const actualWordCount = chunk.content.trim().split(/\s+/).length;
    const metadataWordCount = chunk.metadata.wordCount;
    
    if (Math.abs(actualWordCount - metadataWordCount) > 5) {
      issues.push({
        type: ValidationIssueType.INCONSISTENT_FORMATTING,
        severity: 'low',
        message: `Word count mismatch: metadata shows ${metadataWordCount}, actual is ${actualWordCount}.`,
        location: 'metadata'
      });
    }

    // Check if keywords are relevant
    const contentLower = chunk.content.toLowerCase();
    const irrelevantKeywords = chunk.keywords.filter(keyword => 
      !contentLower.includes(keyword.toLowerCase())
    );
    
    if (irrelevantKeywords.length > 0) {
      issues.push({
        type: ValidationIssueType.INCONSISTENT_FORMATTING,
        severity: 'low',
        message: `Keywords not found in content: ${irrelevantKeywords.join(', ')}.`,
        location: 'keywords'
      });
    }

    return {
      isValid: issues.length === 0,
      score: issues.length === 0 ? 1.0 : 0.8,
      issues,
      recommendations: []
    };
  }

  /**
   * Validate consistency across multiple chunks
   */
  private validateChunkConsistency(chunks: ContentChunk[]): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    
    // Check for duplicate content
    const contentMap = new Map<string, string[]>();
    chunks.forEach(chunk => {
      const normalizedContent = chunk.content.toLowerCase().replace(/\s+/g, ' ').trim();
      if (!contentMap.has(normalizedContent)) {
        contentMap.set(normalizedContent, []);
      }
      contentMap.get(normalizedContent)!.push(chunk.id);
    });

    contentMap.forEach((chunkIds, content) => {
      if (chunkIds.length > 1) {
        issues.push({
          type: ValidationIssueType.POOR_CHUNKING,
          severity: 'medium',
          message: `Duplicate content found in chunks: ${chunkIds.join(', ')}.`,
          location: 'content'
        });
      }
    });

    // Check for regulation reference consistency
    const regulationPattern = /^CAR\s+(\d+)/i;
    const regulationGroups = new Map<string, ContentChunk[]>();
    
    chunks.forEach(chunk => {
      const match = chunk.regulation.match(regulationPattern);
      if (match) {
        const baseRegulation = match[1];
        if (!regulationGroups.has(baseRegulation)) {
          regulationGroups.set(baseRegulation, []);
        }
        regulationGroups.get(baseRegulation)!.push(chunk);
      }
    });

    // Check for topic consistency within regulation groups
    regulationGroups.forEach((groupChunks, regulation) => {
      const topics = new Set(groupChunks.map(chunk => chunk.topic));
      if (topics.size > 2) {
        issues.push({
          type: ValidationIssueType.INCONSISTENT_FORMATTING,
          severity: 'low',
          message: `CAR ${regulation} chunks have inconsistent topic classifications: ${Array.from(topics).join(', ')}.`,
          location: 'topic'
        });
      }
    });

    return issues;
  }

  /**
   * Generate recommendations based on validation issues
   */
  private generateRecommendations(issues: ValidationIssue[]): string[] {
    const recommendations: string[] = [];
    const issueTypes = new Set(issues.map(issue => issue.type));

    if (issueTypes.has(ValidationIssueType.INCOMPLETE_REGULATION)) {
      recommendations.push('Consider adjusting chunk boundaries to preserve complete regulatory statements.');
    }

    if (issueTypes.has(ValidationIssueType.POOR_CHUNKING)) {
      recommendations.push('Review chunking strategy to ensure appropriate content size and context preservation.');
    }

    if (issueTypes.has(ValidationIssueType.INVALID_REFERENCE)) {
      recommendations.push('Verify regulation reference format follows CAR standards (e.g., "CAR 901.40").');
    }

    if (issueTypes.has(ValidationIssueType.LOW_QUALITY_CONTENT)) {
      recommendations.push('Improve content quality by ensuring complete sentences and regulatory context.');
    }

    if (issueTypes.has(ValidationIssueType.MISSING_CONTEXT)) {
      recommendations.push('Include more regulatory context or aviation-specific terminology in chunks.');
    }

    if (issueTypes.has(ValidationIssueType.INCONSISTENT_FORMATTING)) {
      recommendations.push('Standardize content formatting and ensure metadata accuracy.');
    }

    return recommendations;
  }
}