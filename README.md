# Training Evaluation API

A gamified training content and evaluation API server designed for internal team training. Built for Cloudflare Workers deployment with file-based content storage and Cloudflare D1 database for authentication and scoring.

## Features

- **Gamified Evaluations**: Participants earn scores through assessments with immediate feedback
- **Hierarchical Organization**: Workspaces → Topics → Levels structure
- **Multilingual Support**: Content available in Spanish and English (independent, not translations)
- **File-based Content**: Markdown files for content, JSON files for questions
- **Admin Interface**: RESTful API for managing workspaces, topics, and levels
- **Real-time Scoring**: Immediate feedback and leaderboards
- **Visitor-friendly**: Participants only need to provide their name
- **Cloudflare Workers**: Optimized for edge deployment with D1 database

## Quick Start

### Prerequisites

- Node.js 18+ 
- Cloudflare account (for deployment)
- Wrangler CLI

### Installation

1. **Clone and install dependencies:**
   ```bash
   git clone <repository-url>
   cd training-evaluation-api
   npm install
   ```

2. **Set up Cloudflare D1 database:**
   ```bash
   # Create the database
   npx wrangler d1 create training-evaluation-db
   
   # Update wrangler.toml with the database ID from the output above
   
   # Run migrations locally
   npx wrangler d1 execute training-evaluation-db --local --file=migrations/001_initial_schema.sql
   
   # Seed with sample data (optional)
   npx wrangler d1 execute training-evaluation-db --local --file=seed-data.sql
   ```

3. **Start development server:**
   ```bash
   npm run dev
   ```

   The API will be available at `http://localhost:8787`

### Environment Setup

Update `wrangler.toml` with your database ID:

```toml
[[d1_databases]]
binding = "DB"
database_name = "training-evaluation-db"
database_id = "your-database-id-here"
```

## API Documentation

### Public Endpoints (No Authentication Required)

#### Workspace Management
- **GET** `/api/workspaces`
  - Returns list of all available workspaces
  - Response: `{ success: true, data: [{ id, name, description }] }`

- **GET** `/api/workspaces/{workspaceId}/topics`
  - Returns topics within a specific workspace
  - Response: `{ success: true, data: [{ id, name, title }] }`

#### Content Discovery
- **GET** `/api/topics/{topicId}/levels`
  - Returns levels within a specific topic
  - Response: `{ success: true, data: [{ id, name, order_index }] }`

#### Evaluation System
- **GET** `/api/evaluation/{workspace}/{topic}/{level}?lang={lang}`
  - Returns evaluation content and questions for a specific level
  - Parameters:
    - `workspace`: Workspace identifier
    - `topic`: Topic identifier  
    - `level`: Level identifier
    - `lang`: Language code (`en` or `es`)
  - Response: `{ success: true, data: { id, content, questions: [{ id, text, options }] } }`

- **POST** `/api/evaluation/submit`
  - Submits evaluation answers for scoring
  - Body:
    ```json
    {
      "participantName": "John Doe",
      "evaluationId": "workspace-topic-level-lang",
      "answers": [
        { "questionId": "q1", "selectedAnswer": 2 },
        { "questionId": "q2", "selectedAnswer": 0 }
      ]
    }
    ```
  - Response: `{ success: true, data: { score, totalQuestions, correctAnswers, feedback } }`

#### Scoring and Leaderboards
- **GET** `/api/scores?workspace={}&topic={}&level={}&language={}&participantName={}`
  - Returns scores with optional filtering
  - All query parameters are optional
  - Response: `{ success: true, data: [{ participantName, workspace, topic, level, score, language, completedAt }] }`

- **GET** `/api/leaderboard?workspace={}&topic={}&level={}&language={}`
  - Returns scores ordered from highest to lowest
  - All query parameters are optional for filtering
  - Response: `{ success: true, data: [{ participantName, score, ... }] }`

### Admin Endpoints (Authentication Required)

#### Authentication
- **POST** `/admin/login`
  - Authenticates administrator and returns JWT token
  - Body: `{ "username": "admin", "password": "password" }`
  - Response: `{ success: true, token: "jwt-token", message: "Login successful" }`

- **POST** `/admin/logout`
  - Logs out administrator (client-side token removal)
  - Headers: `Authorization: Bearer {token}`
  - Response: `{ success: true, message: "Logout successful" }`

#### Admin User Management
- **GET** `/admin/profile`
  - Returns current admin profile information
  - Headers: `Authorization: Bearer {token}`
  - Response: `{ success: true, data: { id, username, created_at } }`

- **GET** `/admin/users`
  - Lists all administrator accounts
  - Headers: `Authorization: Bearer {token}`
  - Response: `{ success: true, data: [{ id, username, created_at }] }`

- **POST** `/admin/users`
  - Creates new administrator account
  - Headers: `Authorization: Bearer {token}`
  - Body: `{ "username": "newadmin", "password": "securepassword" }`
  - Response: `{ success: true, data: { id, username, created_at }, message: "Administrator created successfully" }`

- **PUT** `/admin/users/{id}/password`
  - Updates administrator password
  - Headers: `Authorization: Bearer {token}`
  - Body: `{ "password": "newpassword" }`
  - Response: `{ success: true, message: "Password updated successfully" }`

#### Workspace Management
- **GET** `/admin/workspaces`
  - Returns workspaces with management information and topic counts
  - Headers: `Authorization: Bearer {token}`
  - Response: `{ success: true, data: [{ id, name, description, created_at, topic_count }] }`

- **POST** `/admin/workspaces`
  - Creates new workspace
  - Headers: `Authorization: Bearer {token}`
  - Body: `{ "id": "new-workspace", "name": "New Workspace", "description": "Description" }`
  - Response: `{ success: true, data: { id, name, description, created_at }, message: "Workspace created successfully" }`

- **PUT** `/admin/workspaces/{id}`
  - Updates existing workspace
  - Headers: `Authorization: Bearer {token}`
  - Body: `{ "name": "Updated Name", "description": "Updated Description" }`
  - Response: `{ success: true, data: { id, name, description, created_at }, message: "Workspace updated successfully" }`

- **DELETE** `/admin/workspaces/{id}`
  - Deletes workspace and all associated content (topics, levels, scores)
  - Headers: `Authorization: Bearer {token}`
  - Response: `{ success: true, message: "Workspace deleted successfully" }`

#### Topic Management
- **GET** `/admin/workspaces/{workspaceId}/topics`
  - Returns topics in workspace for admin management
  - Headers: `Authorization: Bearer {token}`
  - Response: `{ success: true, data: [{ id, workspace_id, name, title, question_source, custom_questions, created_at }] }`

- **POST** `/admin/workspaces/{workspaceId}/topics`
  - Creates new topic in specific workspace
  - Headers: `Authorization: Bearer {token}`
  - Body: `{ "id": "topic-id", "name": "topic-name", "title": "Topic Title", "questionSource": "database|custom", "customQuestions": "..." }`
  - Response: `{ success: true, data: { id, workspace_id, name, title, question_source, created_at }, message: "Topic created successfully" }`

- **POST** `/admin/topics`
  - Creates new topic (workspace specified in body)
  - Headers: `Authorization: Bearer {token}`
  - Body: `{ "workspaceId": "workspace-id", "id": "topic-id", "name": "topic-name", "title": "Topic Title", "questionSource": "database|custom" }`
  - Response: `{ success: true, data: { id, workspace_id, name, title, question_source, created_at }, message: "Topic created successfully" }`

- **PUT** `/admin/topics/{id}`
  - Updates topic configuration
  - Headers: `Authorization: Bearer {token}`
  - Body: `{ "title": "New Title", "questionSource": "database|custom", "customQuestions": "..." }`
  - Response: `{ success: true, data: { id, workspace_id, name, title, question_source, created_at }, message: "Topic updated successfully" }`

- **DELETE** `/admin/topics/{id}`
  - Deletes topic and all associated levels and scores
  - Headers: `Authorization: Bearer {token}`
  - Response: `{ success: true, message: "Topic deleted successfully" }`

#### Level Management
- **GET** `/admin/topics/{topicId}/levels`
  - Returns levels in topic for admin management
  - Headers: `Authorization: Bearer {token}`
  - Response: `{ success: true, data: [{ id, topic_id, name, order_index, created_at }] }`

- **POST** `/admin/topics/{topicId}/levels`
  - Creates new level in specific topic
  - Headers: `Authorization: Bearer {token}`
  - Body: `{ "id": "level-id", "name": "level-name", "orderIndex": 1 }`
  - Response: `{ success: true, data: { id, topic_id, name, order_index, created_at }, message: "Level created successfully" }`

- **POST** `/admin/levels`
  - Creates new level (topic specified in body)
  - Headers: `Authorization: Bearer {token}`
  - Body: `{ "topicId": "topic-id", "id": "level-id", "name": "level-name", "orderIndex": 1 }`
  - Response: `{ success: true, data: { id, topic_id, name, order_index, created_at }, message: "Level created successfully" }`

- **PUT** `/admin/levels/{id}`
  - Updates level configuration
  - Headers: `Authorization: Bearer {token}`
  - Body: `{ "name": "updated-name", "orderIndex": 2 }`
  - Response: `{ success: true, data: { id, topic_id, name, order_index, created_at }, message: "Level updated successfully" }`

- **DELETE** `/admin/levels/{id}`
  - Deletes level and associated scores
  - Headers: `Authorization: Bearer {token}`
  - Response: `{ success: true, message: "Level deleted successfully" }`

## Content Structure

The application uses a file-based approach for storing content and questions:

```
content/
├── javascript-fundamentals/          # Workspace directory
│   ├── variables/                    # Topic directory
│   │   ├── beginner.md              # Level content (Markdown)
│   │   ├── intermediate.md
│   │   └── advanced.md
│   └── functions/
│       ├── beginner.md
│       └── intermediate.md
└── web-development/
    └── html/
        └── beginner.md

questions/
├── javascript-fundamentals/          # Workspace directory
│   ├── variables/                    # Topic directory
│   │   ├── beginner-en.json         # English questions
│   │   ├── beginner-es.json         # Spanish questions
│   │   ├── intermediate-en.json
│   │   └── intermediate-es.json
│   └── functions/
│       ├── beginner-en.json
│       └── beginner-es.json
└── web-development/
    └── html/
        ├── beginner-en.json
        └── beginner-es.json
```

### Content Format (Markdown)

```markdown
# Level Title

## Introduction
Brief introduction to the topic...

## Learning Objectives
- Objective 1
- Objective 2

## Content
Main content here with examples...

## Summary
Summary of key points...
```

### Question Format (JSON)

```json
{
  "questions": [
    {
      "id": "q1",
      "text": "What is the correct way to declare a variable?",
      "options": ["var x", "let x", "const x", "All of the above"],
      "correctAnswer": 3,
      "explanation": "All three keywords can be used to declare variables in JavaScript."
    }
  ]
}
```

## Testing the API

### Manual Testing

1. **Start the development server:**
   ```bash
   npm run dev
   ```

2. **Test public endpoints:**
   ```bash
   # Get workspaces
   curl http://localhost:8787/api/workspaces
   
   # Get evaluation content
   curl "http://localhost:8787/api/evaluation/javascript-fundamentals/variables/beginner?lang=en"
   
   # Submit evaluation
   curl -X POST http://localhost:8787/api/evaluation/submit \
     -H "Content-Type: application/json" \
     -d '{
       "participantName": "Test User",
       "evaluationId": "javascript-fundamentals-variables-beginner-en",
       "answers": [{"questionId": "q1", "selectedAnswer": 1}]
     }'
   
   # Get leaderboard
   curl http://localhost:8787/api/leaderboard
   ```

3. **Test admin endpoints:**
   ```bash
   # Login and get token
   TOKEN=$(curl -X POST http://localhost:8787/admin/login \
     -H "Content-Type: application/json" \
     -d '{"username": "admin", "password": "password"}' \
     | jq -r '.token')
   
   # Get admin profile
   curl http://localhost:8787/admin/profile \
     -H "Authorization: Bearer $TOKEN"
   
   # Get admin workspaces
   curl http://localhost:8787/admin/workspaces \
     -H "Authorization: Bearer $TOKEN"
   
   # Create new workspace
   curl -X POST http://localhost:8787/admin/workspaces \
     -H "Authorization: Bearer $TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"id": "test-workspace", "name": "Test Workspace", "description": "A test workspace"}'
   
   # Create new topic
   curl -X POST http://localhost:8787/admin/topics \
     -H "Authorization: Bearer $TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"workspaceId": "test-workspace", "id": "test-topic", "name": "test", "title": "Test Topic"}'
   
   # Create new level
   curl -X POST http://localhost:8787/admin/levels \
     -H "Authorization: Bearer $TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"topicId": "test-topic", "id": "test-level", "name": "beginner", "orderIndex": 1}'
   
   # Update topic
   curl -X PUT http://localhost:8787/admin/topics/test-topic \
     -H "Authorization: Bearer $TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"title": "Updated Test Topic"}'
   
   # Delete level
   curl -X DELETE http://localhost:8787/admin/levels/test-level \
     -H "Authorization: Bearer $TOKEN"
   ```

### Automated Testing

Run the test suite:
```bash
npm test
```

## Database Schema

The application uses Cloudflare D1 (SQLite) with the following tables:

- **administrators**: Admin user accounts
- **workspaces**: Top-level content organization
- **topics**: Content topics within workspaces  
- **levels**: Individual levels within topics
- **scores**: Participant evaluation results
- **audit_logs**: Administrative action tracking

## Deployment

### Development Deployment
```bash
# Deploy to Cloudflare Workers
npm run deploy

# Run migrations on remote database
npx wrangler d1 execute training-evaluation-db --remote --file=migrations/001_initial_schema.sql
```

### Production Setup

1. **Update wrangler.toml for production:**
   ```toml
   [env.production]
   vars = { ENVIRONMENT = "production" }
   ```

2. **Deploy to production:**
   ```bash
   npx wrangler deploy --env production
   ```

3. **Set up environment variables:**
   ```bash
   npx wrangler secret put JWT_SECRET --env production
   npx wrangler secret put ADMIN_PASSWORD_SALT --env production
   ```

## Security Considerations

- **Authentication**: JWT-based admin authentication
- **Rate Limiting**: Built-in rate limiting for admin endpoints
- **Input Validation**: All inputs are validated and sanitized
- **CORS**: Configured for cross-origin requests
- **File Access**: Restricted to designated content directories

## Performance Optimization

- **Caching**: Content files are cached in memory
- **Database Indexing**: Optimized queries with proper indexes
- **Edge Deployment**: Cloudflare Workers edge computing
- **Minimal Dependencies**: Lightweight runtime footprint

## Troubleshooting

### Common Issues

1. **Database connection errors:**
   - Verify database ID in wrangler.toml
   - Ensure migrations have been run
   - Check D1 database exists in Cloudflare dashboard

2. **Content not found errors:**
   - Verify file structure matches expected format
   - Check file paths and naming conventions
   - Ensure content files exist for requested language

3. **Authentication failures:**
   - Verify admin user exists in database
   - Check JWT secret configuration
   - Ensure proper Authorization header format

### Logs and Debugging

- **Local development:** Check console output
- **Production:** Use `wrangler tail` for real-time logs
- **Database queries:** Enable query logging in development

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes and add tests
4. Submit a pull request

## License

This project is licensed under the MIT License.