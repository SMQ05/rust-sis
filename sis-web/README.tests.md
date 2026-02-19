# School Information System - Test Suite Documentation

## Overview

This comprehensive test suite covers all aspects of the School Information System frontend, including unit tests, integration tests, E2E tests, accessibility tests, and visual regression tests.

## Test Structure

```
sis-web/
├── src/
│   ├── components/__tests__/    # Component unit tests
│   │   ├── teacher/
│   │   ├── student/
│   │   ├── parent/
│   │   ├── admin/
│   │   └── shared/
│   ├── hooks/__tests__/         # Hook tests
│   ├── stores/__tests__/        # Store tests
│   ├── mocks/                   # MSW mocks
│   │   ├── server.ts
│   │   ├── handlers.ts
│   │   └── data.ts
│   └── test/                    # Test utilities
│       ├── setup.ts
│       ├── test-utils.tsx
│       └── fixtures.ts
├── cypress/
│   ├── e2e/                     # E2E tests
│   │   ├── auth.cy.ts
│   │   ├── teacher.cy.ts
│   │   ├── student.cy.ts
│   │   ├── parent.cy.ts
│   │   ├── admin.cy.ts
│   │   ├── rbac.cy.ts
│   │   └── accessibility.cy.ts
│   ├── fixtures/                # Test fixtures
│   └── support/                 # Test support
│       ├── commands.ts
│       ├── e2e.ts
│       └── component.ts
├── .storybook/                  # Storybook config
│   ├── main.ts
│   └── preview.tsx
├── vitest.config.ts             # Vitest configuration
└── cypress.config.ts            # Cypress configuration
```

## Running Tests

### Unit Tests (Vitest)

```bash
# Run all unit tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run tests with UI
npm run test:ui
```

### E2E Tests (Cypress)

```bash
# Run E2E tests headlessly
npm run test:e2e

# Open Cypress test runner
npm run test:e2e:open

# Run tests in Chrome
npm run test:e2e:chrome
```

### Visual Regression Tests

```bash
# Run Storybook
npm run storybook

# Run Chromatic visual tests
npm run test:visual
```

### Accessibility Tests

Accessibility tests are integrated into E2E tests using cypress-axe:

```bash
npm run test:e2e -- --spec "cypress/e2e/accessibility.cy.ts"
```

## Test Categories

### 1. Unit Tests

#### Store Tests
- `authStore.test.ts` - Authentication state management
- `teacherStore.test.ts` - Teacher UI state management

#### Hook Tests
- `useRBAC.test.ts` - Role-based access control
- `useTeacherData.test.ts` - Teacher data fetching
- `useStudentData.test.ts` - Student data fetching
- `useParentData.test.ts` - Parent data fetching

#### Component Tests
- Teacher components (AttendanceSection, AssignmentManager, etc.)
- Admin components (UserManagement, ClassManagement, etc.)
- Shared components (LoadingStates, etc.)

### 2. Integration Tests (E2E)

#### Auth Flow (`auth.cy.ts`)
- Login/Logout functionality
- Session persistence
- Form validation
- Error handling

#### Teacher Workflow (`teacher.cy.ts`)
- Dashboard navigation
- Attendance management
- Gradebook operations
- Assignment management
- Student roster
- Messaging

#### Student Workflow (`student.cy.ts`)
- Dashboard access
- Assignments view/submit
- Grades view
- Schedule view
- Attendance view
- Resources access

#### Parent Workflow (`parent.cy.ts`)
- Dashboard with children
- Progress monitoring
- Grades view
- Attendance monitoring
- Fee payments
- Communication

#### Admin Workflow (`admin.cy.ts`)
- Dashboard overview
- User management
- Class management
- Schedule management
- Announcements
- Reports generation
- Settings configuration

### 3. RBAC Tests (`rbac.cy.ts`)

- Institute Owner restrictions (cannot edit grades)
- Admin restrictions (cannot modify academic data)
- Teacher restrictions (cannot access other classes)
- Parent restrictions (cannot see other children)
- Student restrictions (cannot access admin features)
- URL tampering protection
- API-level RBAC enforcement

### 4. Accessibility Tests (`accessibility.cy.ts`)

- WCAG 2.1 AA compliance
- Keyboard navigation
- Screen reader support
- Color contrast
- Form labels and ARIA attributes
- Modal dialogs
- Responsive design

## Mock Data

All API calls are mocked using MSW (Mock Service Worker) with realistic data in:
- `src/mocks/data.ts` - Mock data for all entities
- `src/mocks/handlers.ts` - API request handlers
- `src/mocks/server.ts` - MSW server setup

## Test Data Fixtures

Test fixtures are located in:
- `src/test/fixtures.ts` - TypeScript fixtures for unit tests
- `cypress/fixtures/` - JSON fixtures for E2E tests

## Coverage Requirements

- Statements: 70%
- Branches: 60%
- Functions: 70%
- Lines: 70%

## Best Practices

1. **Test Organization**: Tests are organized by feature and role
2. **Mocking**: External dependencies are mocked consistently
3. **Accessibility**: All components are tested for accessibility
4. **RBAC**: Every role is tested for proper access control
5. **Error Handling**: Error states are tested thoroughly
6. **Loading States**: Loading and skeleton states are verified

## Continuous Integration

Recommended CI/CD pipeline:

```yaml
stages:
  - lint
  - unit-test
  - build
  - e2e-test
  - visual-test

lint:
  script: npm run lint

unit-test:
  script: npm run test:coverage

e2e-test:
  script: npm run test:e2e

visual-test:
  script: npm run test:visual
```

## Adding New Tests

### Unit Test Example

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { render } from '../test/test-utils';
import MyComponent from './MyComponent';

describe('MyComponent', () => {
  it('should render correctly', () => {
    render(<MyComponent />);
    expect(screen.getByText('Expected Text')).toBeInTheDocument();
  });
});
```

### E2E Test Example

```typescript
describe('Feature', () => {
  beforeEach(() => {
    cy.loginAsTeacher();
    cy.visit('/feature');
  });

  it('should work correctly', () => {
    cy.get('[data-testid="element"]').click();
    cy.get('[data-testid="result"]').should('contain', 'Expected');
  });
});
```

## Troubleshooting

### Common Issues

1. **Tests failing due to network timeout**: Check MSW setup
2. **Coverage not collected**: Verify vitest.config.ts coverage settings
3. **E2E tests flaky**: Add appropriate wait commands
4. **Type errors**: Run `npm run type-check`

### Debug Mode

```bash
# Debug unit tests
npm run test:watch -- --reporter=verbose

# Debug E2E tests
npm run test:e2e:open
```
