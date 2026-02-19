describe('Teacher Workflow', () => {
  beforeEach(() => {
    cy.loginAsTeacher();
    cy.mockTeacherData();
  });

  describe('Dashboard', () => {
    it('should display dashboard with stats', () => {
      cy.visit('/teacher/dashboard');
      cy.waitForLoading();
      
      cy.get('[data-testid="stat-total-students"]').should('be.visible');
      cy.get('[data-testid="stat-classes-today"]').should('be.visible');
      cy.get('[data-testid="stat-pending-assignments"]').should('be.visible');
      cy.get('[data-testid="stat-ungraded-submissions"]').should('be.visible');
    });

    it('should display today\'s schedule', () => {
      cy.visit('/teacher/dashboard');
      cy.get('[data-testid="today-schedule"]').should('be.visible');
      cy.get('[data-testid="schedule-item"]').should('have.length.at.least', 1);
    });

    it('should allow class selection', () => {
      cy.visit('/teacher/dashboard');
      cy.get('[data-testid="class-selector"]').click();
      cy.get('[data-testid="class-option"]').first().click();
      cy.get('[data-testid="selected-class-name"]').should('be.visible');
    });

    it('should navigate to attendance from quick actions', () => {
      cy.visit('/teacher/dashboard');
      cy.get('[data-testid="quick-action-attendance"]').click();
      cy.url().should('include', '/teacher/attendance');
    });

    it('should navigate to assignments from quick actions', () => {
      cy.visit('/teacher/dashboard');
      cy.get('[data-testid="quick-action-assignment"]').click();
      cy.url().should('include', '/teacher/assignments');
    });
  });

  describe('Attendance Management', () => {
    beforeEach(() => {
      cy.visit('/teacher/attendance');
      cy.waitForLoading();
    });

    it('should display attendance section', () => {
      cy.get('[data-testid="attendance-section"]').should('be.visible');
      cy.get('[data-testid="attendance-date-picker"]').should('be.visible');
    });

    it('should show student list', () => {
      cy.get('[data-testid="student-attendance-card"]').should('have.length.at.least', 1);
    });

    it('should mark student as present', () => {
      cy.get('[data-testid="mark-present-btn"]').first().click();
      cy.get('[data-testid="attendance-status-present"]').first().should('be.visible');
    });

    it('should mark student as absent', () => {
      cy.get('[data-testid="mark-absent-btn"]').first().click();
      cy.get('[data-testid="attendance-status-absent"]').first().should('be.visible');
    });

    it('should mark student as late', () => {
      cy.get('[data-testid="mark-late-btn"]').first().click();
      cy.get('[data-testid="attendance-status-late"]').first().should('be.visible');
    });

    it('should switch between grid and list view', () => {
      cy.get('[data-testid="view-list-btn"]').click();
      cy.get('[data-testid="attendance-table"]').should('be.visible');
      
      cy.get('[data-testid="view-grid-btn"]').click();
      cy.get('[data-testid="attendance-grid"]').should('be.visible');
    });

    it('should filter students by search', () => {
      cy.get('[data-testid="student-search"]').type('Alice');
      cy.get('[data-testid="student-attendance-card"]').should('have.length', 1);
    });

    it('should save attendance', () => {
      cy.get('[data-testid="mark-present-btn"]').first().click();
      cy.get('[data-testid="save-attendance-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Attendance saved successfully');
    });

    it('should show attendance statistics', () => {
      cy.get('[data-testid="attendance-stats"]').should('be.visible');
      cy.get('[data-testid="present-count"]').should('be.visible');
      cy.get('[data-testid="absent-count"]').should('be.visible');
    });

    it('should view attendance history', () => {
      cy.get('[data-testid="view-history-btn"]').first().click();
      cy.get('[data-testid="attendance-history-dialog"]').should('be.visible');
      cy.get('[data-testid="close-dialog-btn"]').click();
    });
  });

  describe('Gradebook', () => {
    beforeEach(() => {
      cy.visit('/teacher/gradebook');
      cy.waitForLoading();
    });

    it('should display gradebook', () => {
      cy.get('[data-testid="gradebook-section"]').should('be.visible');
    });

    it('should display student grades', () => {
      cy.get('[data-testid="gradebook-row"]').should('have.length.at.least', 1);
    });

    it('should filter by assignment type', () => {
      cy.get('[data-testid="gradebook-filter"]').click();
      cy.get('[data-value="quiz"]').click();
      cy.get('[data-testid="gradebook-row"]').should('exist');
    });

    it('should search for students', () => {
      cy.get('[data-testid="gradebook-search"]').type('Alice');
      cy.get('[data-testid="gradebook-row"]').should('have.length', 1);
    });

    it('should update student grade', () => {
      cy.get('[data-testid="grade-input"]').first().clear().type('95');
      cy.get('[data-testid="save-grades-btn"]').click();
      cy.get('[data-testid="success-message"]').should('be.visible');
    });
  });

  describe('Assignments', () => {
    beforeEach(() => {
      cy.visit('/teacher/assignments');
      cy.waitForLoading();
    });

    it('should display assignments list', () => {
      cy.get('[data-testid="assignments-list"]').should('be.visible');
      cy.get('[data-testid="assignment-card"]').should('have.length.at.least', 1);
    });

    it('should create new assignment', () => {
      cy.get('[data-testid="create-assignment-btn"]').click();
      cy.get('[data-testid="assignment-form"]').should('be.visible');
      
      cy.fillAssignmentForm({
        title: 'Test Assignment',
        description: 'This is a test assignment',
        type: 'homework',
        maxScore: 100,
      });
      
      cy.get('[data-testid="save-assignment-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Assignment created');
    });

    it('should edit assignment', () => {
      cy.get('[data-testid="edit-assignment-btn"]').first().click();
      cy.get('[data-testid="assignment-form"]').should('be.visible');
      
      cy.get('[data-testid="assignment-title"]').clear().type('Updated Title');
      cy.get('[data-testid="save-assignment-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Assignment updated');
    });

    it('should delete assignment', () => {
      cy.get('[data-testid="delete-assignment-btn"]').first().click();
      cy.get('[data-testid="confirm-dialog"]').should('be.visible');
      cy.get('[data-testid="confirm-delete-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Assignment deleted');
    });

    it('should filter assignments by status', () => {
      cy.get('[data-testid="status-filter"]').click();
      cy.get('[data-value="published"]').click();
      cy.get('[data-testid="assignment-card"]').should('exist');
    });
  });

  describe('Student Roster', () => {
    beforeEach(() => {
      cy.visit('/teacher/students');
      cy.waitForLoading();
    });

    it('should display student roster', () => {
      cy.get('[data-testid="student-roster"]').should('be.visible');
      cy.get('[data-testid="student-row"]').should('have.length.at.least', 1);
    });

    it('should search for students', () => {
      cy.get('[data-testid="roster-search"]').type('Alice');
      cy.get('[data-testid="student-row"]').should('have.length', 1);
    });

    it('should filter by IEP status', () => {
      cy.get('[data-testid="iep-filter"]').click();
      cy.get('[data-testid="student-row"]').each(($row) => {
        cy.wrap($row).should('have.attr', 'data-has-iep', 'true');
      });
    });

    it('should view student details', () => {
      cy.get('[data-testid="view-student-btn"]').first().click();
      cy.get('[data-testid="student-detail-dialog"]').should('be.visible');
    });
  });

  describe('Messages', () => {
    beforeEach(() => {
      cy.visit('/teacher/messages');
      cy.waitForLoading();
    });

    it('should display messages', () => {
      cy.get('[data-testid="messages-list"]').should('be.visible');
    });

    it('should send new message', () => {
      cy.get('[data-testid="new-message-btn"]').click();
      cy.get('[data-testid="message-form"]').should('be.visible');
      
      cy.get('[data-testid="message-recipient"]').type('parent@test.com');
      cy.get('[data-testid="message-subject"]').type('Test Subject');
      cy.get('[data-testid="message-content"]').type('Test message content');
      
      cy.get('[data-testid="send-message-btn"]').click();
      cy.get('[data-testid="success-message"]').should('be.visible');
    });
  });
});
