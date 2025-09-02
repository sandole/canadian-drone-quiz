import { PDFProcessor, PDFProcessingResult } from './pdf-processor';
import { ContentValidator, ValidationResult } from './content-validator';
import { ContentChunk } from '../types';

/**
 * Utility functions for PDF processing operations
 */

/**
 * Process a PDF file and return validated content chunks
 */
export async function processPDFFile(
  pdfBuffer: Buffer,
  validateContent: boolean = true
): Promise<{
  chunks: ContentChunk[];
  processing: PDFProcessingResult;
  validation?: ValidationResult;
}> {
  const processor = new PDFProcessor();
  const processing = await processor.processPDF(pdfBuffer);

  let validation: ValidationResult | undefined;
  
  if (validateContent && processing.chunks.length > 0) {
    const validator = new ContentValidator();
    validation = validator.validateChunks(processing.chunks);
  }

  return {
    chunks: processing.chunks,
    processing,
    validation
  };
}

/**
 * Validate existing content chunks
 */
export function validateContentChunks(chunks: ContentChunk[]): ValidationResult {
  const validator = new ContentValidator();
  return validator.validateChunks(chunks);
}

/**
 * Filter chunks by quality score threshold
 */
export function filterChunksByQuality(
  chunks: ContentChunk[], 
  minQualityScore: number = 0.5
): ContentChunk[] {
  return chunks.filter(chunk => chunk.metadata.qualityScore >= minQualityScore);
}

/**
 * Get processing statistics from chunks
 */
export function getProcessingStats(chunks: ContentChunk[]) {
  const totalWords = chunks.reduce((sum, chunk) => sum + chunk.metadata.wordCount, 0);
  const averageQuality = chunks.length > 0 
    ? chunks.reduce((sum, chunk) => sum + chunk.metadata.qualityScore, 0) / chunks.length 
    : 0;
  
  const topicDistribution = chunks.reduce((acc, chunk) => {
    acc[chunk.topic] = (acc[chunk.topic] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const difficultyDistribution = chunks.reduce((acc, chunk) => {
    acc[chunk.difficulty] = (acc[chunk.difficulty] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return {
    totalChunks: chunks.length,
    totalWords,
    averageQuality,
    topicDistribution,
    difficultyDistribution
  };
}