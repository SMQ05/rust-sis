# SIS Development Guide

## Table of Contents
1. [Development Environment](#development-environment)
2. [Project Setup](#project-setup)
3. [Coding Standards](#coding-standards)
4. [Testing](#testing)
5. [Git Workflow](#git-workflow)
6. [Database Migrations](#database-migrations)
7. [Debugging](#debugging)

## Development Environment

### Required Tools

```bash
# Go
brew install go  # macOS
# or
go version  # Verify: go version go1.24.x

# Node.js
brew install node@20
node --version  # v20.x.x

# Docker
brew install docker docker-compose

# Kubernetes tools
brew install kubectl helm

# Database tools
brew install postgresql redis

# Other tools
brew install git make jq
```

### IDE Setup

**VS Code Extensions:**
- Go (golang.go)
- ESLint (dbaeumer.vscode-eslint)
- Prettier (esbenp.prettier-vscode)
- Tailwind CSS (bradlc.vscode-tailwindcss)
- Docker (ms-azuretools.vscode-docker)
- Kubernetes (ms-kubernetes-tools.vscode-kubernetes-tools)

**Recommended Settings:**
```json
{
  "go.useLanguageServer": true,
  "go.formatTool": "gofumpt",
  "go.lintTool": "golangci-lint",
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  }
}
```

## Project Setup

### 1. Clone and Install

```bash
# Clone repository
git clone https://github.com/yourorg/sis.git
cd sis

# Setup Git hooks
make setup-hooks

# Install dependencies
make install-all
```

### 2. Environment Configuration

```bash
# Backend
cd backend
cp .env.example .env
# Edit .env with your settings

# Frontend
cd ../sis-web
cp .env.example .env.local
# Edit .env.local
```

### 3. Start Development Services

```bash
# Start infrastructure (Postgres, Redis, RabbitMQ)
docker-compose up -d

# Run database migrations
cd backend
go run cmd/migrate/main.go up

# Seed development data
go run cmd/seed/main.go
```

### 4. Start Applications

```bash
# Terminal 1: Backend
cd backend
go run cmd/api/main.go

# Terminal 2: Frontend
cd sis-web
npm run dev

# Terminal 3: WebSocket (if separate)
cd backend
go run cmd/websocket/main.go
```

Access the application:
- Frontend: http://localhost:5173
- API: http://localhost:8080
- API Docs: http://localhost:8080/swagger
- RabbitMQ: http://localhost:15672 (guest/guest)
- Redis: localhost:6379

## Coding Standards

### Go Standards

**File Structure:**
```
internal/
├── domain/
│   └── students/
│       ├── service.go      # Business logic
│       ├── repository.go   # Data access
│       └── dto.go          # Data transfer objects
├── handlers/
│   └── students_handler.go # HTTP handlers
└── models/
    └── student.go          # Domain models
```

**Naming Conventions:**
```go
// Exported types use PascalCase
type StudentService struct { }

// Unexported types use camelCase
type studentRepository struct { }

// Interfaces with -er suffix
type StudentRepository interface { }

// Constants use UPPER_SNAKE_CASE
const MAX_STUDENTS_PER_CLASS = 30

// Errors start with Err
var ErrStudentNotFound = errors.New("student not found")
```

**Error Handling:**
```go
// Wrap errors with context
if err != nil {
    return fmt.Errorf("failed to get student %s: %w", id, err)
}

// Use custom error types for domain errors
var ErrInvalidGrade = &ValidationError{Field: "grade", Message: "invalid grade level"}

// Check error types
if errors.Is(err, ErrStudentNotFound) {
    return http.StatusNotFound
}
```

**Context Usage:**
```go
// Always accept context as first parameter
func (s *Service) GetStudent(ctx context.Context, id string) (*Student, error) {
    ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
    defer cancel()
    
    // Use context for database queries
    return s.repo.FindByID(ctx, id)
}
```

### TypeScript/React Standards

**Component Structure:**
```typescript
// imports
import React from 'react';
import { useStudentData } from '@/hooks/useStudentData';

// types
interface StudentCardProps {
  studentId: string;
  showActions?: boolean;
}

// component
export const StudentCard: React.FC<StudentCardProps> = ({ 
  studentId, 
  showActions = false 
}) => {
  const { data, isLoading } = useStudentData(studentId);
  
  if (isLoading) return <LoadingSkeleton />;
  
  return (
    <Card>
      {/* Component JSX */}
    </Card>
  );
};
```

**Hooks Pattern:**
```typescript
// Custom hook
export const useStudentData = (studentId: string) => {
  const queryClient = useQueryClient();
  
  const query = useQuery({
    queryKey: ['student', studentId],
    queryFn: () => api.getStudent(studentId),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
  
  const updateMutation = useMutation({
    mutationFn: api.updateStudent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', studentId] });
    },
  });
  
  return {
    ...query,
    update: updateMutation.mutate,
  };
};
```

**State Management:**
```typescript
// Zustand store
interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  
  login: async (email, password) => {
    const user = await api.login(email, password);
    set({ user, isAuthenticated: true });
  },
  
  logout: () => {
    set({ user: null, isAuthenticated: false });
  },
}));
```

## Testing

### Backend Tests

```bash
# Run all tests
go test ./...

# Run with coverage
go test ./... -cover

# Run specific package
go test ./internal/handlers -v

# Run with race detection
go test ./... -race

# Generate coverage report
go test ./... -coverprofile=coverage.out
go tool cover -html=coverage.out
```

**Test Structure:**
```go
func TestStudentService_GetStudent(t *testing.T) {
    // Arrange
    mockRepo := new(mock.StudentRepository)
    service := NewStudentService(mockRepo)
    
    mockRepo.On("FindByID", mock.Anything, "123").
        Return(&Student{ID: "123", Name: "John"}, nil)
    
    // Act
    student, err := service.GetStudent(context.Background(), "123")
    
    // Assert
    assert.NoError(t, err)
    assert.Equal(t, "John", student.Name)
    mockRepo.AssertExpectations(t)
}
```

### Frontend Tests

```bash
# Unit tests
npm run test

# Watch mode
npm run test:watch

# Coverage
npm run test:coverage

# E2E tests
npm run test:e2e

# Specific test
npm run test -- StudentCard.test.tsx
```

**Test Example:**
```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import { StudentCard } from './StudentCard';

describe('StudentCard', () => {
  it('renders student information', () => {
    render(<StudentCard studentId="123" />);
    
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Grade 10')).toBeInTheDocument();
  });
  
  it('calls onEdit when edit button clicked', () => {
    const onEdit = jest.fn();
    render(<StudentCard studentId="123" showActions onEdit={onEdit} />);
    
    fireEvent.click(screen.getByText('Edit'));
    expect(onEdit).toHaveBeenCalledWith('123');
  });
});
```

### Integration Tests

```bash
# Start test environment
docker-compose -f docker-compose.test.yml up -d

# Run integration tests
cd backend
go test ./tests/integration -tags=integration

# Cleanup
docker-compose -f docker-compose.test.yml down
```

## Git Workflow

### Branch Naming

```
feature/STU-123-add-student-search
bugfix/STU-456-fix-attendance-bug
hotfix/PROD-789-critical-fix
refactor/cleanup-student-service
docs/update-api-documentation
```

### Commit Messages

```
type(scope): subject

body (optional)

footer (optional)
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation
- `style`: Formatting
- `refactor`: Code restructuring
- `test`: Tests
- `chore`: Maintenance

**Examples:**
```
feat(students): add advanced search with filters

Implement search by name, grade, and enrollment date.
Includes fuzzy matching and pagination.

Closes STU-123

fix(grades): prevent negative scores

docs(api): update authentication documentation
```

### Pull Request Process

1. Create feature branch
2. Make changes with tests
3. Run linting and tests locally
4. Push branch and create PR
5. Request review from team
6. Address review comments
7. Merge after approval

**PR Template:**
```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests passed
- [ ] Manual testing completed

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Documentation updated
- [ ] No new warnings
```

## Database Migrations

### Creating Migrations

```bash
# Create new migration
cd backend
go run cmd/migrate/main.go create -name add_student_indexes

# This creates:
# internal/database/migrations/007_add_student_indexes.up.sql
# internal/database/migrations/007_add_student_indexes.down.sql
```

### Migration SQL

```sql
-- 007_add_student_indexes.up.sql
CREATE INDEX CONCURRENTLY idx_students_school_id ON students(school_id);
CREATE INDEX CONCURRENTLY idx_students_grade ON students(grade_level);
CREATE INDEX CONCURRENTLY idx_attendance_date ON attendance(attendance_date, school_id);

-- Add comment
COMMENT ON TABLE students IS 'Student enrollment records';

-- 007_add_student_indexes.down.sql
DROP INDEX CONCURRENTLY IF EXISTS idx_students_school_id;
DROP INDEX CONCURRENTLY IF EXISTS idx_students_grade;
DROP INDEX CONCURRENTLY IF EXISTS idx_attendance_date;
```

### Running Migrations

```bash
# Migrate up
go run cmd/migrate/main.go up

# Migrate to specific version
go run cmd/migrate/main.go goto 7

# Rollback one
go run cmd/migrate/main.go down 1

# Check status
go run cmd/migrate/main.go status

# Dry run
go run cmd/migrate/main.go up --dry-run
```

### Migration Best Practices

1. **Always have down migrations**
2. **Use CONCURRENTLY for index creation**
3. **Keep migrations small and focused**
4. **Test migrations on staging first**
5. **Never modify existing migrations after push**

## Debugging

### Backend Debugging

**VS Code Launch Configuration:**
```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug API",
      "type": "go",
      "request": "launch",
      "mode": "auto",
      "program": "${workspaceFolder}/backend/cmd/api",
      "envFile": "${workspaceFolder}/backend/.env"
    }
  ]
}
```

**Using Delve:**
```bash
# Start with debugger
dlv debug ./cmd/api

# Set breakpoint
(dlv) break main.main
(dlv) continue

# Inspect variables
(dlv) print student
(dlv) locals

# Stack trace
(dlv) stack
```

**Logging:**
```go
// Structured logging
log.Info().
    Str("student_id", studentID).
    Str("user_id", userID).
    Msg("student updated")

// Debug logging
log.Debug().
    Interface("payload", req).
    Msg("processing request")

// Error with context
log.Error().
    Err(err).
    Str("operation", "update_grade").
    Msg("failed to update grade")
```

### Frontend Debugging

**React DevTools:**
- Install browser extension
- Inspect component props and state
- Profile performance

**Console Methods:**
```typescript
// Grouped logging
console.group('Student Update');
console.log('ID:', studentId);
console.log('Data:', data);
console.groupEnd();

// Table output
console.table(students);

// Time execution
console.time('fetch');
await fetchStudents();
console.timeEnd('fetch');
```

**Network Debugging:**
```typescript
// Axios interceptors for debugging
api.interceptors.request.use((config) => {
  console.log('API Request:', config.method, config.url);
  return config;
});

api.interceptors.response.use(
  (response) => {
    console.log('API Response:', response.status, response.config.url);
    return response;
  },
  (error) => {
    console.error('API Error:', error.response?.status, error.message);
    return Promise.reject(error);
  }
);
```

### Database Debugging

```sql
-- Enable query logging
SET log_min_duration_statement = 0;

-- Find slow queries
SELECT query, calls, mean_time, total_time
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;

-- Check active connections
SELECT * FROM pg_stat_activity 
WHERE state = 'active';

-- Analyze query plan
EXPLAIN ANALYZE 
SELECT * FROM students 
WHERE school_id = '...' 
AND grade = '10';

-- Lock monitoring
SELECT * FROM pg_locks 
WHERE NOT granted;
```

## Performance Profiling

### Go Profiling

```bash
# CPU profiling
go test -cpuprofile=cpu.prof -bench=.
go tool pprof cpu.prof

# Memory profiling
go test -memprofile=mem.prof -bench=.
go tool pprof mem.prof

# HTTP pprof endpoints (enabled in debug mode)
curl http://localhost:8080/debug/pprof/heap > heap.prof
curl http://localhost:8080/debug/pprof/profile?seconds=30 > cpu.prof
```

### React Profiling

```typescript
// Use React DevTools Profiler
import { Profiler } from 'react';

const onRender = (id, phase, actualDuration) => {
  console.log('Profiler:', { id, phase, actualDuration });
};

<Profiler id="StudentList" onRender={onRender}>
  <StudentList />
</Profiler>
```

## Troubleshooting

### Common Issues

**Port already in use:**
```bash
# Find and kill process
lsof -ti:8080 | xargs kill -9
# or
fuser -k 8080/tcp
```

**Database connection refused:**
```bash
# Check Postgres is running
docker-compose ps

# Restart services
docker-compose restart postgres

# Check logs
docker-compose logs postgres
```

**Go module issues:**
```bash
# Clean module cache
go clean -modcache

# Re-download dependencies
go mod download

# Update dependencies
go get -u ./...
go mod tidy
```

**Node module issues:**
```bash
# Clean install
rm -rf node_modules package-lock.json
npm install

# Clear cache
npm cache clean --force
```

## Resources

- [Go Documentation](https://golang.org/doc/)
- [React Documentation](https://react.dev/)
- [Material-UI](https://mui.com/)
- [TanStack Query](https://tanstack.com/query/latest)
- [Kubernetes Docs](https://kubernetes.io/docs/)

## Contributing

See [CONTRIBUTING.md](../CONTRIBUTING.md) for contribution guidelines.
