/**
 * Demo data loader for Canadian Drone Quiz
 * Loads initial content into localStorage for demo purposes
 */

import { DroneQuizStorage } from './storage';
import { Question, ContentChunk } from '@/types';

/**
 * Check if demo data is already loaded
 */
export function isDemoDataLoaded(): boolean {
  const storage = DroneQuizStorage.getInstance();
  const questions = storage.getQuestions();
  const chunks = storage.getContentChunks();
  
  return questions.length > 0 && chunks.length > 0;
}

/**
 * Load demo data from the generated JSON file
 */
export async function loadDemoData(): Promise<{
  success: boolean;
  message: string;
  questionsLoaded: number;
  chunksLoaded: number;
}> {
  try {
    // Check if data is already loaded
    if (isDemoDataLoaded()) {
      const storage = DroneQuizStorage.getInstance();
      return {
        success: true,
        message: 'Demo data already loaded',
        questionsLoaded: storage.getQuestions().length,
        chunksLoaded: storage.getContentChunks().length,
      };
    }

    // Fetch demo data
    const response = await fetch('/demo-data/initial-content.json');
    if (!response.ok) {
      throw new Error(`Failed to fetch demo data: ${response.status} ${response.statusText}`);
    }

    const demoData = await response.json();
    
    if (!demoData.questions || !demoData.contentChunks) {
      throw new Error('Invalid demo data format');
    }

    // Load data into storage
    const storage = DroneQuizStorage.getInstance();
    
    // Store content chunks first
    const chunksStored = storage.storeContentChunks(demoData.contentChunks);
    if (!chunksStored) {
      throw new Error('Failed to store content chunks');
    }

    // Store questions
    const questionsStored = storage.storeQuestions(demoData.questions);
    if (!questionsStored) {
      throw new Error('Failed to store questions');
    }

    console.log('✅ Demo data loaded successfully:', {
      questions: demoData.questions.length,
      contentChunks: demoData.contentChunks.length,
    });

    return {
      success: true,
      message: 'Demo data loaded successfully',
      questionsLoaded: demoData.questions.length,
      chunksLoaded: demoData.contentChunks.length,
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Failed to load demo data:', errorMessage);
    
    return {
      success: false,
      message: `Failed to load demo data: ${errorMessage}`,
      questionsLoaded: 0,
      chunksLoaded: 0,
    };
  }
}

/**
 * Get demo data statistics
 */
export function getDemoDataStats(): {
  isLoaded: boolean;
  questions: number;
  contentChunks: number;
  topicDistribution: Record<string, number>;
  difficultyDistribution: Record<string, number>;
} {
  const storage = DroneQuizStorage.getInstance();
  const questions = storage.getQuestions();
  const chunks = storage.getContentChunks();
  
  const topicDistribution: Record<string, number> = {};
  const difficultyDistribution: Record<string, number> = {};
  
  questions.forEach(question => {
    topicDistribution[question.topic] = (topicDistribution[question.topic] || 0) + 1;
    difficultyDistribution[question.difficulty] = (difficultyDistribution[question.difficulty] || 0) + 1;
  });

  return {
    isLoaded: questions.length > 0 && chunks.length > 0,
    questions: questions.length,
    contentChunks: chunks.length,
    topicDistribution,
    difficultyDistribution,
  };
}

/**
 * Clear demo data from localStorage
 */
export function clearDemoData(): void {
  const storage = DroneQuizStorage.getInstance();
  storage.clearAll();
  console.log('✅ Demo data cleared');
}

/**
 * Auto-load demo data on app initialization (if not already loaded)
 */
export async function autoLoadDemoData(): Promise<void> {
  if (typeof window === 'undefined') {
    return; // Skip in server-side rendering
  }

  try {
    if (!isDemoDataLoaded()) {
      console.log('🚁 Loading demo data for Canadian Drone Quiz...');
      const result = await loadDemoData();
      
      if (result.success) {
        console.log(`✅ Auto-loaded ${result.questionsLoaded} questions and ${result.chunksLoaded} content chunks`);
      } else {
        console.warn('⚠️ Failed to auto-load demo data:', result.message);
      }
    }
  } catch (error) {
    console.warn('⚠️ Error during auto-load:', error);
  }
}

/**
 * Export demo data for backup or sharing
 */
export function exportDemoData(): string {
  const storage = DroneQuizStorage.getInstance();
  return storage.exportData();
}

/**
 * Import demo data from backup
 */
export function importDemoData(jsonData: string): boolean {
  const storage = DroneQuizStorage.getInstance();
  return storage.importData(jsonData);
}