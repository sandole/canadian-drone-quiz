import { NextRequest, NextResponse } from 'next/server';
import { PDFProcessor, PDFProcessingResult } from '../../../lib/pdf-processor';
import { ContentValidator } from '../../../lib/content-validator';

/**
 * Maximum file size for PDF uploads (10MB)
 */
const MAX_FILE_SIZE = 10 * 1024 * 1024;

/**
 * Supported content types
 */
const SUPPORTED_TYPES = ['application/pdf'];

/**
 * POST handler for PDF processing
 */
export async function POST(request: NextRequest) {
  try {
    // Check content type
    const contentType = request.headers.get('content-type');
    if (!contentType?.includes('multipart/form-data')) {
      return NextResponse.json(
        { error: 'Content-Type must be multipart/form-data' },
        { status: 400 }
      );
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get('pdf') as File;

    if (!file) {
      return NextResponse.json(
        { error: 'No PDF file provided' },
        { status: 400 }
      );
    }

    // Validate file type
    if (!SUPPORTED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: `Unsupported file type: ${file.type}. Only PDF files are supported.` },
        { status: 400 }
      );
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File too large: ${file.size} bytes. Maximum size is ${MAX_FILE_SIZE} bytes.` },
        { status: 400 }
      );
    }

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Process PDF
    const processor = new PDFProcessor();
    const result = await processor.processPDF(buffer);

    // Validate processed content
    const validator = new ContentValidator();
    const validation = validator.validateChunks(result.chunks);

    // Prepare response
    const response = {
      success: true,
      processing: {
        totalPages: result.totalPages,
        totalWords: result.totalWords,
        processingTime: result.processingTime,
        chunksCreated: result.chunks.length,
        errors: result.errors
      },
      validation: {
        isValid: validation.isValid,
        score: validation.score,
        issuesCount: validation.issues.length,
        recommendations: validation.recommendations
      },
      chunks: result.chunks.map(chunk => ({
        id: chunk.id,
        regulation: chunk.regulation,
        topic: chunk.topic,
        difficulty: chunk.difficulty,
        wordCount: chunk.metadata.wordCount,
        qualityScore: chunk.metadata.qualityScore,
        keywords: chunk.keywords.slice(0, 5), // Limit keywords in response
        sourcePage: chunk.sourcePage
      })),
      // Include full chunks only if validation passes
      fullChunks: validation.isValid ? result.chunks : undefined
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('PDF processing error:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: 'Internal server error during PDF processing',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

/**
 * GET handler for API information
 */
export async function GET() {
  return NextResponse.json({
    endpoint: '/api/process-pdf',
    method: 'POST',
    description: 'Process PDF files and extract structured content chunks for Canadian drone regulations',
    parameters: {
      pdf: 'PDF file (multipart/form-data)',
      maxSize: `${MAX_FILE_SIZE} bytes`,
      supportedTypes: SUPPORTED_TYPES
    },
    response: {
      success: 'boolean',
      processing: {
        totalPages: 'number',
        totalWords: 'number',
        processingTime: 'number (ms)',
        chunksCreated: 'number',
        errors: 'string[]'
      },
      validation: {
        isValid: 'boolean',
        score: 'number (0-1)',
        issuesCount: 'number',
        recommendations: 'string[]'
      },
      chunks: 'ContentChunk[] (summary)',
      fullChunks: 'ContentChunk[] (if validation passes)'
    }
  });
}