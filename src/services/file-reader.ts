import { FileReaderService } from './interfaces';
import { Question } from '../types/models';

/**
 * File Reader Service Implementation
 * Handles reading Markdown content files and JSON question files from the repository
 * Supports multilingual content structure (en/es)
 */
export class FileReaderServiceImpl implements FileReaderService {
  private contentCache = new Map<string, { content: string; timestamp: number; accessCount: number }>();
  private questionCache = new Map<string, { questions: Question[]; timestamp: number; accessCount: number }>();
  private readonly maxCacheSize = 100; // Maximum number of items in each cache
  private readonly cacheExpiryMs = 30 * 60 * 1000; // 30 minutes cache expiry

  /**
   * Read Markdown content file for a specific workspace/topic/level
   */
  async getContent(workspace: string, topic: string, level: string): Promise<string> {
    // Validate input parameters
    this.validatePathParameters(workspace, topic, level);
    
    const cacheKey = `content:${workspace}:${topic}:${level}`;
    
    // Check cache first
    const cachedItem = this.contentCache.get(cacheKey);
    if (cachedItem && !this.isCacheExpired(cachedItem.timestamp)) {
      // Update access count for LRU tracking
      cachedItem.accessCount++;
      return cachedItem.content;
    }

    try {
      const filePath = `content/${workspace}/${topic}/${level}.md`;
      const rawContent = await this.readFile(filePath);
      
      // Preprocess content for performance
      const processedContent = this.preprocessContent(rawContent);
      
      // Cache the content with metadata
      this.setCacheItem(this.contentCache, cacheKey, {
        content: processedContent,
        timestamp: Date.now(),
        accessCount: 1
      });
      
      return processedContent;
    } catch (error) {
      throw new Error(`Failed to read content file for ${workspace}/${topic}/${level}: ${error}`);
    }
  }

  /**
   * Read and parse JSON question file for a specific workspace/topic/level/language
   */
  async getQuestions(workspace: string, topic: string, level: string, lang: string): Promise<Question[]> {
    // Validate input parameters
    this.validatePathParameters(workspace, topic, level);
    
    // Validate language parameter
    if (!['en', 'es'].includes(lang)) {
      throw new Error(`Unsupported language: ${lang}. Supported languages are: en, es`);
    }

    const cacheKey = `questions:${workspace}:${topic}:${level}:${lang}`;
    
    // Check cache first
    const cachedItem = this.questionCache.get(cacheKey);
    if (cachedItem && !this.isCacheExpired(cachedItem.timestamp)) {
      // Update access count for LRU tracking
      cachedItem.accessCount++;
      return cachedItem.questions;
    }

    try {
      const filePath = `questions/${workspace}/${topic}/${level}-${lang}.json`;
      const fileContent = await this.readFile(filePath);
      
      // Parse and validate JSON content
      const questions = this.parseAndValidateQuestions(fileContent, filePath);
      
      // Cache the questions with metadata
      this.setCacheItem(this.questionCache, cacheKey, {
        questions,
        timestamp: Date.now(),
        accessCount: 1
      });
      
      return questions;
    } catch (error) {
      if (error instanceof Error && error.message.includes('Failed to read file')) {
        throw new Error(`Questions file not found for ${workspace}/${topic}/${level} in language ${lang}`);
      }
      throw error;
    }
  }

  /**
   * Validate question format according to the specification
   */
  validateQuestionFormat(questions: Question[]): boolean {
    if (!Array.isArray(questions)) {
      return false;
    }

    for (const question of questions) {
      // Check required fields
      if (!question.id || typeof question.id !== 'string') {
        return false;
      }
      
      if (!question.text || typeof question.text !== 'string') {
        return false;
      }
      
      if (!Array.isArray(question.options) || question.options.length === 0) {
        return false;
      }
      
      // Validate all options are strings
      if (!question.options.every(option => typeof option === 'string')) {
        return false;
      }
      
      // Validate correctAnswer is a valid index
      if (typeof question.correctAnswer !== 'number' || 
          question.correctAnswer < 0 || 
          question.correctAnswer >= question.options.length) {
        return false;
      }
      
      // Explanation is optional but must be string if present
      if (question.explanation !== undefined && typeof question.explanation !== 'string') {
        return false;
      }
    }

    return true;
  }

  /**
   * Clear cache for specific content or all cache
   */
  clearCache(type?: 'content' | 'questions'): void {
    if (type === 'content') {
      this.contentCache.clear();
    } else if (type === 'questions') {
      this.questionCache.clear();
    } else {
      this.contentCache.clear();
      this.questionCache.clear();
    }
  }

  /**
   * Get cache statistics for monitoring
   */
  getCacheStats(): { 
    contentCacheSize: number; 
    questionCacheSize: number;
    contentHitRate: number;
    questionHitRate: number;
    expiredEntries: number;
  } {
    const expiredContent = Array.from(this.contentCache.values())
      .filter(item => this.isCacheExpired(item.timestamp)).length;
    const expiredQuestions = Array.from(this.questionCache.values())
      .filter(item => this.isCacheExpired(item.timestamp)).length;

    return {
      contentCacheSize: this.contentCache.size,
      questionCacheSize: this.questionCache.size,
      contentHitRate: this.calculateHitRate(this.contentCache),
      questionHitRate: this.calculateHitRate(this.questionCache),
      expiredEntries: expiredContent + expiredQuestions
    };
  }

  /**
   * Clean up expired cache entries
   */
  cleanupExpiredCache(): void {
    // Clean content cache
    for (const [key, item] of this.contentCache.entries()) {
      if (this.isCacheExpired(item.timestamp)) {
        this.contentCache.delete(key);
      }
    }

    // Clean question cache
    for (const [key, item] of this.questionCache.entries()) {
      if (this.isCacheExpired(item.timestamp)) {
        this.questionCache.delete(key);
      }
    }
  }

  /**
   * Preload frequently accessed content for performance
   */
  async preloadContent(contentPaths: Array<{ workspace: string; topic: string; level: string; languages?: string[] }>): Promise<void> {
    const preloadPromises: Promise<void>[] = [];

    for (const path of contentPaths) {
      // Preload content
      preloadPromises.push(
        this.getContent(path.workspace, path.topic, path.level).catch(() => {
          // Ignore errors during preloading
        }).then(() => {})
      );

      // Preload questions for specified languages
      const languages = path.languages || ['en', 'es'];
      for (const lang of languages) {
        preloadPromises.push(
          this.getQuestions(path.workspace, path.topic, path.level, lang).catch(() => {
            // Ignore errors during preloading
          }).then(() => {})
        );
      }
    }

    await Promise.allSettled(preloadPromises);
  }

  /**
   * Validate path parameters to prevent injection attacks
   */
  private validatePathParameters(workspace: string, topic: string, level: string): void {
    const invalidChars = /[<>:"|?*\\/]/;
    const pathTraversal = /\.\./;

    if (!workspace || !topic || !level) {
      throw new Error('Workspace, topic, and level parameters are required');
    }

    if (invalidChars.test(workspace) || invalidChars.test(topic) || invalidChars.test(level)) {
      throw new Error('Invalid characters in path parameters');
    }

    if (pathTraversal.test(workspace) || pathTraversal.test(topic) || pathTraversal.test(level)) {
      throw new Error('Path traversal not allowed');
    }
  }

  /**
   * Check if cache entry is expired
   */
  private isCacheExpired(timestamp: number): boolean {
    return Date.now() - timestamp > this.cacheExpiryMs;
  }

  /**
   * Set cache item with LRU eviction
   */
  private setCacheItem<T extends { accessCount: number; timestamp: number }>(cache: Map<string, T>, key: string, value: T): void {
    // If cache is at max size, remove least recently used item
    if (cache.size >= this.maxCacheSize) {
      this.evictLeastRecentlyUsed(cache);
    }

    cache.set(key, value);
  }

  /**
   * Evict least recently used cache entry
   */
  private evictLeastRecentlyUsed<T extends { accessCount: number; timestamp: number }>(cache: Map<string, T>): void {
    let lruKey = '';
    let lruScore = Infinity;

    for (const [key, item] of cache.entries()) {
      // Score based on access count and age (lower is worse)
      const score = item.accessCount / (Date.now() - item.timestamp);
      if (score < lruScore) {
        lruScore = score;
        lruKey = key;
      }
    }

    if (lruKey) {
      cache.delete(lruKey);
    }
  }

  /**
   * Calculate cache hit rate
   */
  private calculateHitRate<T extends { accessCount: number }>(cache: Map<string, T>): number {
    if (cache.size === 0) return 0;

    const totalAccesses = Array.from(cache.values())
      .reduce((sum, item) => sum + item.accessCount, 0);
    
    return cache.size > 0 ? totalAccesses / cache.size : 0;
  }

  /**
   * Preprocess content for performance optimization
   */
  private preprocessContent(content: string): string {
    // Remove excessive whitespace
    let processed = content.replace(/\n\s*\n\s*\n/g, '\n\n');
    
    // Normalize line endings
    processed = processed.replace(/\r\n/g, '\n');
    
    // Trim trailing whitespace from lines
    processed = processed.replace(/[ \t]+$/gm, '');
    
    return processed.trim();
  }

  /**
   * Parse and validate JSON questions with comprehensive error handling
   */
  private parseAndValidateQuestions(fileContent: string, filePath: string): Question[] {
    let parsedContent;
    
    try {
      parsedContent = JSON.parse(fileContent);
    } catch (parseError) {
      throw new Error(`Invalid JSON format in questions file: ${filePath}`);
    }

    // Validate top-level structure
    if (!parsedContent || typeof parsedContent !== 'object') {
      throw new Error(`Invalid question file format: root must be an object in ${filePath}`);
    }

    if (!parsedContent.questions || !Array.isArray(parsedContent.questions)) {
      throw new Error(`Invalid question file format: missing 'questions' array in ${filePath}`);
    }

    const questions = parsedContent.questions as Question[];
    
    // Validate each question
    if (!this.validateQuestionFormat(questions)) {
      throw new Error(`Invalid question format in file: ${filePath}`);
    }

    // Additional validation for duplicate IDs
    const questionIds = new Set();
    for (const question of questions) {
      if (questionIds.has(question.id)) {
        throw new Error(`Duplicate question ID '${question.id}' in file: ${filePath}`);
      }
      questionIds.add(question.id);
    }

    return questions;
  }

  /**
   * Private method to read file content
   * In Cloudflare Workers, this would use the fetch API or file system access
   */
  private async readFile(filePath: string): Promise<string> {
    try {
      // In a real Cloudflare Workers environment, you would use:
      // - fetch() to read from a URL
      // - or access files bundled with the worker
      // - or use Cloudflare R2 for file storage
      
      // For now, we'll simulate file reading with a basic implementation
      // This would need to be adapted based on how files are served in the actual deployment
      
      // Validate file path to prevent directory traversal
      if (filePath.includes('..') || filePath.includes('//') || filePath.startsWith('/')) {
        throw new Error('Invalid file path');
      }

      // In development/testing, we might use Node.js fs module
      // In production Cloudflare Workers, this would be different
      if (typeof process !== 'undefined' && process.versions?.node) {
        // Node.js environment (development/testing)
        const fs = await import('fs/promises');
        return await fs.readFile(filePath, 'utf-8');
      } else {
        // Cloudflare Workers environment - try to read from bundled assets
        try {
          // In Cloudflare Workers, we can use fetch to read local files
          // This assumes files are served as static assets
          const response = await fetch(`/${filePath}`);
          if (!response.ok) {
            throw new Error(`File not found: ${filePath}`);
          }
          return await response.text();
        } catch (fetchError) {
          // Fallback: try to read from a hardcoded content map for development
          const content = this.getHardcodedContent(filePath);
          if (content) {
            return content;
          }
          throw new Error(`File reading failed: ${fetchError}`);
        }
      }
    } catch (error) {
      throw new Error(`Failed to read file ${filePath}: ${error}`);
    }
  }

  /**
   * Hardcoded content for development/testing when files can't be read
   */
  private getHardcodedContent(filePath: string): string | null {
    const contentMap: Record<string, string> = {
      'content/javascript-fundamentals/variables/beginner.md': `# Variables and Data Types - Beginner Level

## Introduction

Welcome to the JavaScript Variables and Data Types course! In this beginner-level module, you'll learn the fundamental concepts of variables and how to work with different data types in JavaScript.

## Learning Objectives

By the end of this level, you will be able to:
- Understand what variables are and why they're important
- Declare variables using \`var\`, \`let\`, and \`const\`
- Identify and work with different JavaScript data types
- Understand the difference between primitive and reference types

## Content

### What are Variables?

Variables are containers that store data values. In JavaScript, you can think of a variable as a labeled box where you can put different types of information.

### Variable Declaration

JavaScript provides three ways to declare variables:

1. **\`var\`** - Function-scoped or globally-scoped
2. **\`let\`** - Block-scoped (ES6+)
3. **\`const\`** - Block-scoped, cannot be reassigned (ES6+)

\`\`\`javascript
var name = "John";
let age = 25;
const PI = 3.14159;
\`\`\`

### Data Types

JavaScript has several built-in data types:

#### Primitive Types
- **String**: Text data (\`"Hello World"\`)
- **Number**: Numeric data (\`42\`, \`3.14\`)
- **Boolean**: True or false values (\`true\`, \`false\`)
- **Undefined**: Variable declared but not assigned
- **Null**: Intentional absence of value
- **Symbol**: Unique identifier (ES6+)

#### Reference Types
- **Object**: Collections of key-value pairs
- **Array**: Ordered lists of values
- **Function**: Reusable blocks of code

### Examples

\`\`\`javascript
// String
let firstName = "Alice";
let lastName = 'Smith';

// Number
let score = 95;
let temperature = -5.5;

// Boolean
let isActive = true;
let isComplete = false;

// Array
let colors = ["red", "green", "blue"];

// Object
let person = {
  name: "Bob",
  age: 30,
  city: "New York"
};
\`\`\`

## Summary

Variables are essential building blocks in JavaScript programming. Understanding how to declare variables and work with different data types will form the foundation for more advanced programming concepts.

Ready to test your knowledge? Let's move on to the evaluation questions!`,

      'questions/javascript-fundamentals/variables/beginner-en.json': JSON.stringify({
        "questions": [
          {
            "id": "q1",
            "text": "Which keyword is used to declare a block-scoped variable in modern JavaScript?",
            "options": ["var", "let", "const", "variable"],
            "correctAnswer": 1,
            "explanation": "The 'let' keyword declares block-scoped variables that can be reassigned, introduced in ES6."
          },
          {
            "id": "q2",
            "text": "What data type is the value 'Hello World'?",
            "options": ["Number", "String", "Boolean", "Object"],
            "correctAnswer": 1,
            "explanation": "Text enclosed in quotes (single or double) is a String data type in JavaScript."
          },
          {
            "id": "q3",
            "text": "Which of the following is a primitive data type in JavaScript?",
            "options": ["Array", "Object", "Function", "Boolean"],
            "correctAnswer": 3,
            "explanation": "Boolean is a primitive data type that can hold either true or false values."
          }
        ]
      }),

      'questions/javascript-fundamentals/variables/beginner-es.json': JSON.stringify({
        "questions": [
          {
            "id": "q1",
            "text": "¿Qué palabra clave se usa para declarar una variable con alcance de bloque en JavaScript moderno?",
            "options": ["var", "let", "const", "variable"],
            "correctAnswer": 1,
            "explanation": "La palabra clave 'let' declara variables con alcance de bloque que pueden ser reasignadas, introducida en ES6."
          },
          {
            "id": "q2",
            "text": "¿Qué tipo de dato es el valor 'Hola Mundo'?",
            "options": ["Number", "String", "Boolean", "Object"],
            "correctAnswer": 1,
            "explanation": "El texto encerrado entre comillas (simples o dobles) es un tipo de dato String en JavaScript."
          },
          {
            "id": "q3",
            "text": "¿Cuál de los siguientes es un tipo de dato primitivo en JavaScript?",
            "options": ["Array", "Object", "Function", "Boolean"],
            "correctAnswer": 3,
            "explanation": "Boolean es un tipo de dato primitivo que puede contener valores true o false."
          }
        ]
      })
    };

    return contentMap[filePath] || null;
  }
}

// Export a singleton instance
export const fileReaderService = new FileReaderServiceImpl();