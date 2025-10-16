# Design Document

## Overview

The Training Evaluation API is a gamified learning management system designed for Cloudflare Workers deployment. The system uses a hybrid storage approach: file-based storage for content and questions (Markdown/JSON) within the repository, and a lightweight database for user authentication and score tracking. The architecture supports multilingual content (Spanish/English) and provides both participant evaluation endpoints and administrative management interfaces.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Cloudflare Workers Runtime"
        API[API Router]
        Auth[Auth Middleware]
        FileReader[File Reader Service]
        ScoreService[Score Service]
        EvalService[Evaluation Service]
    end
    
    subgraph "Storage Layer"
        DB[(Cloudflare D1 Database)]
        Files[Repository Files]
    end
    
    subgraph "File Structure"
        Content[content/workspace/topic/level.md]
        Questions[questions/workspace/topic/level-lang.json]
    end
    
    API --> Auth
    API --> FileReader
    API --> ScoreService
    API --> EvalService
    
    Auth --> DB
    ScoreService --> DB
    FileReader --> Files
    EvalService --> Files
    
    Files --> Content
    Files --> Questions
```

### Database Choice: Cloudflare D1

For Cloudflare Workers compatibility, we'll use **Cloudflare D1** (SQLite-based) for:
- Administrator authentication
- Participant score storage
- Workspace/topic/level metadata
- Audit logs

### File-Based Content Storage

Repository structure for content and questions:
```
content/
├── workspace-1/
│   ├── topic-1/
│   │   ├── level-1.md
│   │   ├── level-2.md
│   └── topic-2/
└── workspace-2/
questions/
├── workspace-1/
│   ├── topic-1/
│   │   ├── level-1-en.json
│   │   ├── level-1-es.json
│   │   ├── level-2-en.json
│   └── topic-2/
└── workspace-2/
```

## Components and Interfaces

### 1. API Router Component

**Purpose:** Central request routing and response handling

**Endpoints:**
- `GET /api/workspaces` - List available workspaces
- `GET /api/workspaces/{id}/topics` - List topics in workspace
- `GET /api/topics/{id}/levels` - List levels in topic
- `GET /api/evaluation/{workspace}/{topic}/{level}?lang={lang}` - Get evaluation content
- `POST /api/evaluation/submit` - Submit evaluation answers
- `GET /api/scores` - Get all scores
- `GET /api/leaderboard` - Get scores ordered by rank
- `POST /admin/login` - Administrator authentication
- `GET /admin/workspaces` - Admin workspace management
- `POST /admin/workspaces` - Create workspace
- `PUT /admin/topics/{id}` - Update topic configuration

### 2. File Reader Service

**Purpose:** Efficiently read and parse content and question files

**Interface:**
```typescript
interface FileReaderService {
  getContent(workspace: string, topic: string, level: string): Promise<string>
  getQuestions(workspace: string, topic: string, level: string, lang: string): Promise<Question[]>
  validateQuestionFormat(questions: Question[]): boolean
}

interface Question {
  id: string
  text: string
  options: string[]
  correctAnswer: number
  explanation?: string
}
```

### 3. Evaluation Service

**Purpose:** Handle evaluation logic and scoring

**Interface:**
```typescript
interface EvaluationService {
  getEvaluation(workspace: string, topic: string, level: string, lang: string): Promise<EvaluationData>
  submitEvaluation(participantName: string, answers: Answer[], evaluationId: string): Promise<EvaluationResult>
  calculateScore(answers: Answer[], correctAnswers: Question[]): number
}

interface EvaluationData {
  id: string
  content: string
  questions: PublicQuestion[]
}

interface PublicQuestion {
  id: string
  text: string
  options: string[]
}

interface EvaluationResult {
  score: number
  totalQuestions: number
  correctAnswers: number
  feedback: QuestionFeedback[]
}
```

### 4. Score Service

**Purpose:** Manage participant scores and leaderboards

**Interface:**
```typescript
interface ScoreService {
  saveScore(participantName: string, workspace: string, topic: string, level: string, score: number, lang: string): Promise<void>
  getScores(filters?: ScoreFilters): Promise<Score[]>
  getLeaderboard(filters?: ScoreFilters): Promise<Score[]>
}

interface Score {
  participantName: string
  workspace: string
  topic: string
  level: string
  score: number
  language: string
  completedAt: Date
}
```

### 5. Authentication Service

**Purpose:** Handle administrator authentication

**Interface:**
```typescript
interface AuthService {
  authenticate(username: string, password: string): Promise<AuthResult>
  validateToken(token: string): Promise<boolean>
  generateToken(userId: string): string
}
```

## Data Models

### Database Schema (Cloudflare D1)

```sql
-- Administrators table
CREATE TABLE administrators (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Workspaces table
CREATE TABLE workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Topics table
CREATE TABLE topics (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  question_source TEXT, -- 'database' or 'custom'
  custom_questions TEXT, -- JSON string if custom
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);

-- Levels table
CREATE TABLE levels (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL,
  name TEXT NOT NULL,
  order_index INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (topic_id) REFERENCES topics(id)
);

-- Scores table
CREATE TABLE scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  participant_name TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  level_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  total_questions INTEGER NOT NULL,
  language TEXT NOT NULL,
  completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (topic_id) REFERENCES topics(id),
  FOREIGN KEY (level_id) REFERENCES levels(id)
);

-- Audit logs table
CREATE TABLE audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  details TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES administrators(id)
);
```

### File Format Specifications

**Question JSON Format:**
```json
{
  "questions": [
    {
      "id": "q1",
      "text": "What is the capital of France?",
      "options": ["London", "Berlin", "Paris", "Madrid"],
      "correctAnswer": 2,
      "explanation": "Paris is the capital and largest city of France."
    }
  ]
}
```

**Content Markdown Format:**
```markdown
# Level Title

## Introduction
Brief introduction to the topic...

## Learning Objectives
- Objective 1
- Objective 2

## Content
Main content here...
```

## Error Handling

### Error Response Format
```typescript
interface ErrorResponse {
  error: string
  message: string
  code: number
  details?: any
}
```

### Error Categories

1. **Validation Errors (400)**
   - Invalid question format
   - Missing required fields
   - Invalid language parameter

2. **Authentication Errors (401)**
   - Invalid credentials
   - Expired token
   - Missing authentication

3. **Not Found Errors (404)**
   - Workspace/topic/level not found
   - Content file missing
   - Question file missing

4. **Server Errors (500)**
   - Database connection issues
   - File reading errors
   - Unexpected exceptions

### Error Handling Strategy

- Use try-catch blocks around all async operations
- Log errors for debugging while returning user-friendly messages
- Implement circuit breaker pattern for database operations
- Graceful degradation when optional features fail

## Testing Strategy

### Unit Testing
- Test individual service methods
- Mock file system and database operations
- Validate question format parsing
- Test score calculation logic

### Integration Testing
- Test complete API endpoints
- Verify file reading with actual test files
- Test database operations with test database
- Validate multilingual content serving

### End-to-End Testing
- Test complete evaluation workflow
- Verify admin interface functionality
- Test score tracking and leaderboards
- Validate authentication flow

### Performance Testing
- Load testing for concurrent evaluations
- File reading performance optimization
- Database query performance
- Cloudflare Workers memory usage

### Test Data Structure
```
test-data/
├── content/
│   └── test-workspace/
│       └── test-topic/
│           └── test-level.md
├── questions/
│   └── test-workspace/
│       └── test-topic/
│           ├── test-level-en.json
│           └── test-level-es.json
└── fixtures/
    ├── users.json
    └── expected-responses.json
```

## Security Considerations

### Authentication Security
- Use bcrypt for password hashing
- Implement JWT tokens with expiration
- Rate limiting on login attempts
- Secure token storage recommendations

### Data Protection
- Validate all input data
- Sanitize file paths to prevent directory traversal
- Implement CORS policies
- Use HTTPS only in production

### File Access Security
- Restrict file access to designated directories
- Validate file extensions
- Implement file size limits
- Prevent arbitrary file execution

## Performance Optimization

### Caching Strategy
- Cache frequently accessed content files
- Cache question files in memory
- Implement ETags for content versioning
- Use Cloudflare's edge caching

### File Reading Optimization
- Lazy loading of content files
- Batch file operations when possible
- Compress large content files
- Implement file watching for development

### Database Optimization
- Index frequently queried columns
- Use prepared statements
- Implement connection pooling
- Optimize leaderboard queries

## Deployment Configuration

### Cloudflare Workers Setup
```javascript
// wrangler.toml configuration
name = "training-evaluation-api"
main = "src/index.js"
compatibility_date = "2024-01-01"

[env.production]
vars = { ENVIRONMENT = "production" }

[[env.production.d1_databases]]
binding = "DB"
database_name = "training-evaluation-db"
database_id = "your-database-id"
```

### Environment Variables
- `JWT_SECRET` - Secret for JWT token signing
- `ADMIN_PASSWORD_SALT` - Salt for password hashing
- `ENVIRONMENT` - Environment identifier
- `LOG_LEVEL` - Logging level configuration