// Environment variables configuration
export const env = {
  HUGGINGFACE_API_KEY: process.env.HUGGINGFACE_API_KEY || '',
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
} as const;

// Validate required environment variables
export function validateEnv() {
  const requiredVars = ['HUGGINGFACE_API_KEY'] as const;
  
  for (const varName of requiredVars) {
    if (!env[varName]) {
      throw new Error(`Missing required environment variable: ${varName}`);
    }
  }
}