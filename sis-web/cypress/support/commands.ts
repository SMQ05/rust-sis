/// <reference types="cypress" />

// ***********************************************
// Custom commands for School Information System
// ***********************************************

// Login as different user roles
Cypress.Commands.add('loginAsTeacher', () => {
  cy.session('teacher', () => {
    cy.visit('/login');
    cy.get('[data-testid="email-input"]').type('teacher@test.com');
    cy.get('[data-testid="password-input"]').type('password');
    cy.get('[data-testid="login-button"]').click();
    cy.url().should('not.include', '/login');
  });
});

Cypress.Commands.add('loginAsStudent', () => {
  cy.session('student', () => {
    cy.visit('/login');
    cy.get('[data-testid="email-input"]').type('student@test.com');
    cy.get('[data-testid="password-input"]').type('password');
    cy.get('[data-testid="login-button"]').click();
    cy.url().should('not.include', '/login');
  });
});

Cypress.Commands.add('loginAsParent', () => {
  cy.session('parent', () => {
    cy.visit('/login');
    cy.get('[data-testid="email-input"]').type('parent@test.com');
    cy.get('[data-testid="password-input"]').type('password');
    cy.get('[data-testid="login-button"]').click();
    cy.url().should('not.include', '/login');
  });
});

Cypress.Commands.add('loginAsAdmin', () => {
  cy.session('admin', () => {
    cy.visit('/login');
    cy.get('[data-testid="email-input"]').type('admin@test.com');
    cy.get('[data-testid="password-input"]').type('password');
    cy.get('[data-testid="login-button"]').click();
    cy.url().should('not.include', '/login');
  });
});

Cypress.Commands.add('loginAsInstituteOwner', () => {
  cy.session('institute_owner', () => {
    cy.visit('/login');
    cy.get('[data-testid="email-input"]').type('owner@test.com');
    cy.get('[data-testid="password-input"]').type('password');
    cy.get('[data-testid="login-button"]').click();
    cy.url().should('not.include', '/login');
  });
});

Cypress.Commands.add('loginAsLibrarian', () => {
  cy.session('librarian', () => {
    cy.visit('/login');
    cy.get('[data-testid="email-input"]').type('librarian@test.com');
    cy.get('[data-testid="password-input"]').type('password');
    cy.get('[data-testid="login-button"]').click();
    cy.url().should('not.include', '/login');
  });
});

// Logout command
Cypress.Commands.add('logout', () => {
  cy.get('[data-testid="user-menu"]').click();
  cy.get('[data-testid="logout-button"]').click();
  cy.url().should('include', '/login');
});

// Check accessibility
Cypress.Commands.add('checkA11y', (context?: string) => {
  cy.injectAxe();
  cy.checkA11y(context, {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21aa'],
    },
  });
});

// Wait for loading to complete
Cypress.Commands.add('waitForLoading', () => {
  cy.get('[data-testid="loading-indicator"]', { timeout: 10000 }).should('not.exist');
});

// API mocking helpers
Cypress.Commands.add('mockTeacherData', () => {
  cy.intercept('GET', '/api/v1/teacher/classes', {
    fixture: 'teacher/classes.json',
  }).as('getClasses');
  
  cy.intercept('GET', '/api/v1/teacher/dashboard-stats', {
    fixture: 'teacher/dashboard-stats.json',
  }).as('getDashboardStats');
});

Cypress.Commands.add('mockStudentData', () => {
  cy.intercept('GET', '/api/v1/student/assignments', {
    fixture: 'student/assignments.json',
  }).as('getAssignments');
  
  cy.intercept('GET', '/api/v1/student/grades', {
    fixture: 'student/grades.json',
  }).as('getGrades');
});

// Form helpers
Cypress.Commands.add('fillAssignmentForm', (assignment: {
  title: string;
  description: string;
  type: string;
  maxScore: number;
}) => {
  cy.get('[data-testid="assignment-title"]').type(assignment.title);
  cy.get('[data-testid="assignment-description"]').type(assignment.description);
  cy.get('[data-testid="assignment-type"]').click();
  cy.get(`[data-value="${assignment.type}"]`).click();
  cy.get('[data-testid="assignment-max-score"]').clear().type(String(assignment.maxScore));
});

// Navigation helpers
Cypress.Commands.add('navigateTo', (section: string) => {
  cy.get(`[data-testid="nav-${section}"]`).click();
});

// Wait for network idle
Cypress.Commands.add('waitForNetworkIdle', () => {
  cy.intercept('*', (req) => {
    req.reply((res) => {
      res.send();
    });
  });
});

// Declare global Cypress namespace augmentation
declare global {
  namespace Cypress {
    interface Chainable {
      loginAsTeacher(): Chainable<void>;
      loginAsStudent(): Chainable<void>;
      loginAsParent(): Chainable<void>;
      loginAsAdmin(): Chainable<void>;
      loginAsInstituteOwner(): Chainable<void>;
      loginAsLibrarian(): Chainable<void>;
      logout(): Chainable<void>;
      checkA11y(context?: string): Chainable<void>;
      waitForLoading(): Chainable<void>;
      mockTeacherData(): Chainable<void>;
      mockStudentData(): Chainable<void>;
      fillAssignmentForm(assignment: {
        title: string;
        description: string;
        type: string;
        maxScore: number;
      }): Chainable<void>;
      navigateTo(section: string): Chainable<void>;
      waitForNetworkIdle(): Chainable<void>;
    }
  }
}

export {};
