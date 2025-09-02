/**
 * Mock localStorage for Node.js environment
 * This allows the storage system to work during content generation scripts
 */

import fs from 'fs';
import path from 'path';

class NodeStorageMock {
  private storageDir: string;
  private data: Map<string, string> = new Map();

  constructor() {
    this.storageDir = path.join(process.cwd(), '.temp-storage');
    this.ensureStorageDir();
    this.loadExistingData();
  }

  private ensureStorageDir(): void {
    if (!fs.existsSync(this.storageDir)) {
      fs.mkdirSync(this.storageDir, { recursive: true });
    }
  }

  private loadExistingData(): void {
    try {
      const files = fs.readdirSync(this.storageDir);
      files.forEach(file => {
        if (file.endsWith('.json')) {
          const key = file.replace('.json', '');
          const filePath = path.join(this.storageDir, file);
          const content = fs.readFileSync(filePath, 'utf-8');
          this.data.set(key, content);
        }
      });
    } catch (error) {
      // Ignore errors during loading
    }
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
    const filePath = path.join(this.storageDir, `${key}.json`);
    fs.writeFileSync(filePath, value, 'utf-8');
  }

  getItem(key: string): string | null {
    return this.data.get(key) || null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
    const filePath = path.join(this.storageDir, `${key}.json`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  clear(): void {
    this.data.clear();
    if (fs.existsSync(this.storageDir)) {
      const files = fs.readdirSync(this.storageDir);
      files.forEach(file => {
        fs.unlinkSync(path.join(this.storageDir, file));
      });
    }
  }

  get length(): number {
    return this.data.size;
  }

  key(index: number): string | null {
    const keys = Array.from(this.data.keys());
    return keys[index] || null;
  }
}

/**
 * Setup localStorage mock for Node.js environment
 */
export function setupNodeStorageMock(): void {
  if (typeof window === 'undefined' && typeof localStorage === 'undefined') {
    const mockStorage = new NodeStorageMock();
    
    // @ts-ignore - We're intentionally adding localStorage to global
    global.localStorage = mockStorage;
    
    console.log('✅ Node.js localStorage mock initialized');
  }
}

/**
 * Cleanup temporary storage files
 */
export function cleanupNodeStorage(): void {
  const storageDir = path.join(process.cwd(), '.temp-storage');
  if (fs.existsSync(storageDir)) {
    const files = fs.readdirSync(storageDir);
    files.forEach(file => {
      fs.unlinkSync(path.join(storageDir, file));
    });
    fs.rmdirSync(storageDir);
    console.log('✅ Temporary storage cleaned up');
  }
}