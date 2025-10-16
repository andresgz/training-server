# Content Structure Guide

This document explains how to organize content and questions for the Training Evaluation API.

## Directory Structure

The file reader service expects content to be organized in the following structure:

```
content/
├── workspace-1/
│   ├── topic-1/
│   │   ├── level-1.md
│   │   ├── level-2.md
│   │   └── level-3.md
│   └── topic-2/
│       ├── level-1.md
│       └── level-2.md
└── workspace-2/
    └── topic-1/
        └── level-1.md

questions/
├── workspace-1/
│   ├── topic-1/
│   │   ├── level-1-en.json
│   │   ├── level-1-es.json
│   │   ├── level-2-en.json
│   │   ├── level-2-es.json
│   │   ├── level-3-en.json
│   │   └── level-3-es.json
│   └── topic-2/
│       ├── level-1-en.json
│       └── level-1-es.json
└── workspace-2/
    └── topic-1/
        ├── level-1-en.json
        └── level-1-es.json
```

## Content Files (Markdown)

Content files should be written in Markdown format and contain the learning material for each level.

### Example Content File (`content/workspace-1/topic-1/level-1.md`)

```markdown
# Level 1: Introduction to Topic

## Introduction
Brief introduction to the topic and what participants will learn.

## Learning Objectives
- Objective 1: Understand basic concepts
- Objective 2: Apply knowledge in simple scenarios
- Objective 3: Identify key principles

## Content
Main content goes here. You can use all standard Markdown features:

### Subsections
- Bullet points
- **Bold text**
- *Italic text*
- `Code snippets`

### Code Examples
```javascript
function example() {
    return "Hello, World!";
}
```

## Summary
Summarize the key points covered in this level.
```

## Question Files (JSON)

Question files must follow a specific JSON format and be named with the language suffix (`-en.json` for English, `-es.json` for Spanish).

### Example Question File (`questions/workspace-1/topic-1/level-1-en.json`)

```json
{
  "questions": [
    {
      "id": "q1",
      "text": "What is the main purpose of this level?",
      "options": [
        "To introduce basic concepts",
        "To test advanced knowledge",
        "To provide entertainment",
        "To confuse participants"
      ],
      "correctAnswer": 0,
      "explanation": "This level introduces basic concepts as stated in the learning objectives."
    },
    {
      "id": "q2",
      "text": "How many learning objectives are listed?",
      "options": [
        "Two",
        "Three",
        "Four",
        "Five"
      ],
      "correctAnswer": 1,
      "explanation": "There are three learning objectives listed in the content."
    }
  ]
}
```

### Question Format Requirements

Each question must include:
- `id`: Unique identifier for the question (string)
- `text`: The question text (string)
- `options`: Array of answer choices (array of strings)
- `correctAnswer`: Index of the correct answer (number, 0-based)
- `explanation`: Optional explanation of the correct answer (string)

### Validation Rules

1. **Question IDs must be unique** within each file
2. **correctAnswer must be a valid index** (0 to options.length - 1)
3. **All options must be strings**
4. **At least 2 options required** per question
5. **Text and ID fields are required**

## Supported Languages

Currently supported languages:
- `en` - English
- `es` - Spanish

Each level can have questions in multiple languages, but they don't need to be translations of each other. Questions can be completely different for each language.

## File Naming Conventions

- **Content files**: `{level}.md` (e.g., `level-1.md`, `advanced.md`)
- **Question files**: `{level}-{language}.json` (e.g., `level-1-en.json`, `advanced-es.json`)
- **Directory names**: Use lowercase with hyphens for spaces (e.g., `web-development`, `data-science`)

## Best Practices

1. **Keep content focused**: Each level should cover a specific set of concepts
2. **Progressive difficulty**: Structure levels from basic to advanced
3. **Clear learning objectives**: Always include what participants will learn
4. **Relevant questions**: Ensure questions test the content covered
5. **Helpful explanations**: Provide explanations for correct answers
6. **Consistent formatting**: Use consistent Markdown formatting across files
7. **Meaningful IDs**: Use descriptive question IDs (e.g., `basic-concept-1`, `advanced-application-2`)

## Error Handling

The file reader service will provide helpful error messages for:
- Missing files
- Invalid JSON format
- Invalid question structure
- Unsupported languages
- Path traversal attempts
- Invalid characters in file paths

## Caching and Performance

The file reader service includes built-in caching and optimization:
- **In-memory caching**: Frequently accessed files are cached
- **Content preprocessing**: Markdown content is optimized for performance
- **Cache expiration**: Cache entries expire after 30 minutes
- **LRU eviction**: Least recently used items are removed when cache is full
- **Preloading support**: Frequently used content can be preloaded

## Example Usage

```typescript
import { fileReaderService } from './services/file-reader';

// Read content
const content = await fileReaderService.getContent('workspace-1', 'topic-1', 'level-1');

// Read questions
const questions = await fileReaderService.getQuestions('workspace-1', 'topic-1', 'level-1', 'en');

// Preload content for better performance
await fileReaderService.preloadContent([
  { workspace: 'workspace-1', topic: 'topic-1', level: 'level-1', languages: ['en', 'es'] }
]);

// Get cache statistics
const stats = fileReaderService.getCacheStats();
console.log(`Content cache size: ${stats.contentCacheSize}`);
```