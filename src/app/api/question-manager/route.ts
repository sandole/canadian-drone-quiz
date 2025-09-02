import { NextRequest, NextResponse } from 'next/server';
import { QuizTopic, DifficultyLevel } from '@/types';
import { questionManager, GenerationWorkflowOptions } from '@/lib/question-manager';
import { getAPIUsageStats } from '@/lib/huggingface';

/**
 * Request interface for question management operations
 */
interface QuestionManagerRequest {
    action: 'generate' | 'stats' | 'cleanup' | 'export' | 'quality';
    options?: {
        topics?: QuizTopic[];
        difficulties?: DifficultyLevel[];
        maxQuestions?: number;
        prioritizeTopics?: boolean;
        balanceDistribution?: boolean;
        // Cleanup options
        minQualityScore?: number;
        minUsageCount?: number;
        maxAge?: number;
        // Quality options
        questionId?: string;
    };
}

/**
 * GET /api/question-manager
 * 
 * Get question bank statistics and status information
 */
export async function GET(request: NextRequest) {
    try {
        const stats = questionManager.getQuestionBankStats();
        const apiUsage = getAPIUsageStats();

        return NextResponse.json({
            success: true,
            stats,
            apiUsage,
            timestamp: new Date().toISOString(),
        });

    } catch (error) {
        console.error('Error getting question bank stats:', error);

        return NextResponse.json(
            {
                error: 'Failed to retrieve question bank statistics',
                details: error instanceof Error ? error.message : 'Unknown error',
            },
            { status: 500 }
        );
    }
}

/**
 * POST /api/question-manager
 * 
 * Perform question management operations including generation, cleanup, and analysis
 */
export async function POST(request: NextRequest) {
    try {
        const body: QuestionManagerRequest = await request.json();
        const { action, options = {} } = body;

        if (!action || typeof action !== 'string') {
            return NextResponse.json(
                { error: 'Action is required and must be a string' },
                { status: 400 }
            );
        }

        switch (action) {
            case 'generate':
                return await handleGenerateAction(options);

            case 'stats':
                return await handleStatsAction(options);

            case 'cleanup':
                return await handleCleanupAction(options);

            case 'export':
                return await handleExportAction();

            case 'quality':
                return await handleQualityAction(options);

            default:
                return NextResponse.json(
                    { error: `Unknown action: ${action}. Valid actions: generate, stats, cleanup, export, quality` },
                    { status: 400 }
                );
        }

    } catch (error) {
        console.error('Error in question manager API:', error);

        // Handle JSON parsing errors
        if (error instanceof SyntaxError) {
            return NextResponse.json(
                { error: 'Invalid JSON in request body' },
                { status: 400 }
            );
        }

        return NextResponse.json(
            {
                error: 'Internal server error in question manager',
                details: error instanceof Error ? error.message : 'Unknown error',
            },
            { status: 500 }
        );
    }
}

/**
 * Handle question generation action
 */
async function handleGenerateAction(options: any) {
    try {
        // Validate generation options
        const generationOptions: GenerationWorkflowOptions = {};

        if (options.topics) {
            if (!Array.isArray(options.topics)) {
                return NextResponse.json(
                    { error: 'Topics must be an array' },
                    { status: 400 }
                );
            }

            const validTopics = options.topics.filter((topic: any) =>
                Object.values(QuizTopic).includes(topic)
            );

            if (validTopics.length !== options.topics.length) {
                return NextResponse.json(
                    { error: `Invalid topics. Valid topics: ${Object.values(QuizTopic).join(', ')}` },
                    { status: 400 }
                );
            }

            generationOptions.topics = validTopics;
        }

        if (options.difficulties) {
            if (!Array.isArray(options.difficulties)) {
                return NextResponse.json(
                    { error: 'Difficulties must be an array' },
                    { status: 400 }
                );
            }

            const validDifficulties = options.difficulties.filter((difficulty: any) =>
                Object.values(DifficultyLevel).includes(difficulty)
            );

            if (validDifficulties.length !== options.difficulties.length) {
                return NextResponse.json(
                    { error: `Invalid difficulties. Valid difficulties: ${Object.values(DifficultyLevel).join(', ')}` },
                    { status: 400 }
                );
            }

            generationOptions.difficulties = validDifficulties;
        }

        if (options.maxQuestions !== undefined) {
            if (typeof options.maxQuestions !== 'number' || options.maxQuestions < 1 || options.maxQuestions > 50) {
                return NextResponse.json(
                    { error: 'maxQuestions must be a number between 1 and 50' },
                    { status: 400 }
                );
            }
            generationOptions.maxQuestions = options.maxQuestions;
        }

        if (options.prioritizeTopics !== undefined) {
            generationOptions.prioritizeTopics = Boolean(options.prioritizeTopics);
        }

        if (options.balanceDistribution !== undefined) {
            generationOptions.balanceDistribution = Boolean(options.balanceDistribution);
        }

        // Generate questions
        const result = await questionManager.generateQuestionsFromAllChunks(generationOptions);

        return NextResponse.json({
            success: result.success,
            result,
            apiUsage: getAPIUsageStats(),
        }, {
            status: result.success ? 200 : 422
        });

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return NextResponse.json(
            {
                error: 'Question generation failed',
                details: errorMessage,
                apiUsage: getAPIUsageStats(),
            },
            { status: 500 }
        );
    }
}

/**
 * Handle statistics action
 */
async function handleStatsAction(options: any) {
    try {
        const stats = questionManager.getQuestionBankStats();

        // Get detailed quality metrics if requested
        let qualityMetrics = undefined;
        if (options.includeQualityMetrics) {
            // This could be extended to get metrics for all questions
            // For now, just return basic stats
            qualityMetrics = {
                message: 'Quality metrics feature available for individual questions',
            };
        }

        return NextResponse.json({
            success: true,
            stats,
            qualityMetrics,
            apiUsage: getAPIUsageStats(),
            timestamp: new Date().toISOString(),
        });

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return NextResponse.json(
            {
                error: 'Failed to retrieve statistics',
                details: errorMessage,
            },
            { status: 500 }
        );
    }
}

/**
 * Handle cleanup action
 */
async function handleCleanupAction(options: any) {
    try {
        const cleanupOptions: {
            minQualityScore?: number;
            minUsageCount?: number;
            maxAge?: number;
        } = {};

        if (options.minQualityScore !== undefined) {
            if (typeof options.minQualityScore !== 'number' || options.minQualityScore < 0 || options.minQualityScore > 1) {
                return NextResponse.json(
                    { error: 'minQualityScore must be a number between 0 and 1' },
                    { status: 400 }
                );
            }
            cleanupOptions.minQualityScore = options.minQualityScore;
        }

        if (options.minUsageCount !== undefined) {
            if (typeof options.minUsageCount !== 'number' || options.minUsageCount < 0) {
                return NextResponse.json(
                    { error: 'minUsageCount must be a non-negative number' },
                    { status: 400 }
                );
            }
            cleanupOptions.minUsageCount = options.minUsageCount;
        }

        if (options.maxAge !== undefined) {
            if (typeof options.maxAge !== 'number' || options.maxAge < 1) {
                return NextResponse.json(
                    { error: 'maxAge must be a positive number (days)' },
                    { status: 400 }
                );
            }
            cleanupOptions.maxAge = options.maxAge;
        }

        const result = questionManager.cleanupQuestionBank(cleanupOptions);

        return NextResponse.json({
            success: result.errors.length === 0,
            result,
            timestamp: new Date().toISOString(),
        });

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return NextResponse.json(
            {
                error: 'Cleanup operation failed',
                details: errorMessage,
            },
            { status: 500 }
        );
    }
}

/**
 * Handle export action
 */
async function handleExportAction() {
    try {
        const exportData = questionManager.exportQuestionBank();

        return NextResponse.json({
            success: true,
            export: exportData,
            timestamp: new Date().toISOString(),
        }, {
            headers: {
                'Content-Type': 'application/json',
                'Content-Disposition': `attachment; filename="question-bank-${new Date().toISOString().split('T')[0]}.json"`,
            },
        });

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return NextResponse.json(
            {
                error: 'Export operation failed',
                details: errorMessage,
            },
            { status: 500 }
        );
    }
}

/**
 * Handle quality analysis action
 */
async function handleQualityAction(options: any) {
    try {
        if (!options.questionId || typeof options.questionId !== 'string') {
            return NextResponse.json(
                { error: 'questionId is required for quality analysis' },
                { status: 400 }
            );
        }

        const qualityMetrics = questionManager.getQuestionQualityMetrics(options.questionId);

        if (!qualityMetrics) {
            return NextResponse.json(
                { error: 'Question not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            qualityMetrics,
            timestamp: new Date().toISOString(),
        });

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return NextResponse.json(
            {
                error: 'Quality analysis failed',
                details: errorMessage,
            },
            { status: 500 }
        );
    }
}