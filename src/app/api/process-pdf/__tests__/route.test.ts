import { POST, GET } from '../route';
import { NextRequest } from 'next/server';

// Mock the PDF processor and validator
jest.mock('../../../../lib/pdf-processor');
jest.mock('../../../../lib/content-validator');

describe('/api/process-pdf', () => {
  describe('GET', () => {
    it('should return API information', async () => {
      const response = await GET();
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.endpoint).toBe('/api/process-pdf');
      expect(data.method).toBe('POST');
      expect(data.description).toContain('Canadian drone regulations');
    });
  });

  describe('POST', () => {
    let mockRequest: Partial<NextRequest>;

    beforeEach(() => {
      // Mock successful PDF processing
      const { PDFProcessor } = require('../../../../lib/pdf-processor');
      PDFProcessor.mockImplementation(() => ({
        processPDF: jest.fn().mockResolvedValue({
          chunks: [
            {
              id: 'test_chunk',
              content: 'Test regulation content',
              regulation: 'CAR 901.40',
              topic: 'altitude_limits',
              difficulty: 'basic',
              keywords: ['altitude', 'test'],
              sourcePage: 1,
              metadata: {
                processedAt: new Date(),
                wordCount: 4,
                qualityScore: 0.8,
                questionCount: 0
              }
            }
          ],
          totalPages: 1,
          totalWords: 4,
          processingTime: 100,
          errors: []
        })
      }));

      // Mock successful validation
      const { ContentValidator } = require('../../../../lib/content-validator');
      ContentValidator.mockImplementation(() => ({
        validateChunks: jest.fn().mockReturnValue({
          isValid: true,
          score: 0.9,
          issues: [],
          recommendations: []
        })
      }));
    });

    it('should process valid PDF file successfully', async () => {
      const formData = new FormData();
      const mockFile = new File(['mock pdf content'], 'test.pdf', { type: 'application/pdf' });
      formData.append('pdf', mockFile);

      mockRequest = {
        headers: new Headers({ 'content-type': 'multipart/form-data' }),
        formData: jest.fn().mockResolvedValue(formData)
      } as any;

      const response = await POST(mockRequest as NextRequest);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.processing.chunksCreated).toBe(1);
      expect(data.validation.isValid).toBe(true);
      expect(data.chunks).toHaveLength(1);
      expect(data.fullChunks).toBeDefined();
    });

    it('should reject non-multipart content type', async () => {
      mockRequest = {
        headers: new Headers({ 'content-type': 'application/json' })
      } as any;

      const response = await POST(mockRequest as NextRequest);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('multipart/form-data');
    });

    it('should reject request without PDF file', async () => {
      const formData = new FormData();
      // No file added

      mockRequest = {
        headers: new Headers({ 'content-type': 'multipart/form-data' }),
        formData: jest.fn().mockResolvedValue(formData)
      } as any;

      const response = await POST(mockRequest as NextRequest);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('No PDF file provided');
    });

    it('should reject unsupported file types', async () => {
      const formData = new FormData();
      const mockFile = new File(['mock content'], 'test.txt', { type: 'text/plain' });
      formData.append('pdf', mockFile);

      mockRequest = {
        headers: new Headers({ 'content-type': 'multipart/form-data' }),
        formData: jest.fn().mockResolvedValue(formData)
      } as any;

      const response = await POST(mockRequest as NextRequest);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Unsupported file type');
    });

    it('should reject files that are too large', async () => {
      const formData = new FormData();
      // Create a file that reports a large size without actually using that much memory
      const mockFile = new File(['small content'], 'large.pdf', { 
        type: 'application/pdf',
        size: 11 * 1024 * 1024 // 11MB - larger than 10MB limit
      });
      formData.append('pdf', mockFile);

      mockRequest = {
        headers: new Headers({ 'content-type': 'multipart/form-data' }),
        formData: jest.fn().mockResolvedValue(formData)
      } as any;

      const response = await POST(mockRequest as NextRequest);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('File too large');
    });

    it('should handle PDF processing errors gracefully', async () => {
      // Mock PDF processing failure
      const { PDFProcessor } = require('../../../../lib/pdf-processor');
      PDFProcessor.mockImplementation(() => ({
        processPDF: jest.fn().mockRejectedValue(new Error('PDF processing failed'))
      }));

      const formData = new FormData();
      const mockFile = new File(['mock pdf content'], 'test.pdf', { type: 'application/pdf' });
      formData.append('pdf', mockFile);

      mockRequest = {
        headers: new Headers({ 'content-type': 'multipart/form-data' }),
        formData: jest.fn().mockResolvedValue(formData)
      } as any;

      const response = await POST(mockRequest as NextRequest);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.success).toBe(false);
      expect(data.error).toContain('Internal server error');
    });

    it('should return limited chunks when validation fails', async () => {
      // Mock failed validation
      const { ContentValidator } = require('../../../../lib/content-validator');
      ContentValidator.mockImplementation(() => ({
        validateChunks: jest.fn().mockReturnValue({
          isValid: false,
          score: 0.5,
          issues: [{ type: 'test_issue', severity: 'high', message: 'Test issue' }],
          recommendations: ['Fix the issues']
        })
      }));

      const formData = new FormData();
      const mockFile = new File(['mock pdf content'], 'test.pdf', { type: 'application/pdf' });
      formData.append('pdf', mockFile);

      mockRequest = {
        headers: new Headers({ 'content-type': 'multipart/form-data' }),
        formData: jest.fn().mockResolvedValue(formData)
      } as any;

      const response = await POST(mockRequest as NextRequest);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.validation.isValid).toBe(false);
      expect(data.chunks).toBeDefined(); // Summary chunks still provided
      expect(data.fullChunks).toBeUndefined(); // Full chunks not provided when validation fails
    });
  });
});