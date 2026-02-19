describe('Student Workflow', () => {
  beforeEach(() => {
    cy.loginAsStudent();
    cy.mockStudentData();
  });

  describe('Dashboard', () => {
    it('should display student dashboard', () => {
      cy.visit('/student/dashboard');
      cy.waitForLoading();
      
      cy.get('[data-testid="student-dashboard"]').should('be.visible');
      cy.get('[data-testid="welcome-message"]').should('contain', 'Welcome');
    });

    it('should display upcoming assignments', () => {
      cy.visit('/student/dashboard');
      cy.get('[data-testid="upcoming-assignments"]').should('be.visible');
      cy.get('[data-testid="assignment-item"]').should('have.length.at.least', 1);
    });

    it('should display today\'s schedule', () => {
      cy.visit('/student/dashboard');
      cy.get('[data-testid="today-schedule"]').should('be.visible');
    });

    it('should display grades summary', () => {
      cy.visit('/student/dashboard');
      cy.get('[data-testid="grades-summary"]').should('be.visible');
      cy.get('[data-testid="current-gpa"]').should('be.visible');
    });
  });

  describe('Assignments', () => {
    beforeEach(() => {
      cy.visit('/student/assignments');
      cy.waitForLoading();
    });

    it('should display assignments list', () => {
      cy.get('[data-testid="assignments-list"]').should('be.visible');
      cy.get('[data-testid="assignment-card"]').should('have.length.at.least', 1);
    });

    it('should filter assignments by status', () => {
      cy.get('[data-testid="status-filter"]').click();
      cy.get('[data-value="pending"]').click();
      cy.get('[data-testid="assignment-card"]').should('exist');
    });

    it('should view assignment details', () => {
      cy.get('[data-testid="view-assignment-btn"]').first().click();
      cy.get('[data-testid="assignment-detail"]').should('be.visible');
      cy.get('[data-testid="assignment-instructions"]').should('be.visible');
    });

    it('should submit assignment', () => {
      cy.get('[data-testid="view-assignment-btn"]').first().click();
      cy.get('[data-testid="submit-assignment-btn"]').click();
      
      cy.get('[data-testid="submission-form"]').should('be.visible');
      cy.get('[data-testid="submission-content"]').type('My submission content');
      cy.get('[data-testid="confirm-submit-btn"]').click();
      
      cy.get('[data-testid="success-message"]').should('contain', 'Assignment submitted');
    });

    it('should show submission status', () => {
      cy.get('[data-testid="assignment-card"]').first().within(() => {
        cy.get('[data-testid="submission-status"]').should('be.visible');
      });
    });
  });

  describe('Grades', () => {
    beforeEach(() => {
      cy.visit('/student/grades');
      cy.waitForLoading();
    });

    it('should display grades page', () => {
      cy.get('[data-testid="grades-page"]').should('be.visible');
    });

    it('should display subject grades', () => {
      cy.get('[data-testid="subject-grade-card"]').should('have.length.at.least', 1);
    });

    it('should show grade details', () => {
      cy.get('[data-testid="view-grades-btn"]').first().click();
      cy.get('[data-testid="grade-details"]').should('be.visible');
      cy.get('[data-testid="grade-item"]').should('exist');
    });

    it('should display GPA', () => {
      cy.get('[data-testid="gpa-display"]').should('be.visible');
    });

    it('should show grade trend', () => {
      cy.get('[data-testid="grade-trend"]').should('be.visible');
    });
  });

  describe('Schedule', () => {
    beforeEach(() => {
      cy.visit('/student/schedule');
      cy.waitForLoading();
    });

    it('should display schedule', () => {
      cy.get('[data-testid="schedule-view"]').should('be.visible');
    });

    it('should show weekly schedule', () => {
      cy.get('[data-testid="week-schedule"]').should('be.visible');
      cy.get('[data-testid="schedule-day"]').should('have.length', 5);
    });

    it('should display class periods', () => {
      cy.get('[data-testid="class-period"]').should('have.length.at.least', 1);
    });

    it('should show class details on hover', () => {
      cy.get('[data-testid="class-period"]').first().trigger('mouseover');
      cy.get('[data-testid="class-tooltip"]').should('be.visible');
    });
  });

  describe('Attendance', () => {
    beforeEach(() => {
      cy.visit('/student/attendance');
      cy.waitForLoading();
    });

    it('should display attendance view', () => {
      cy.get('[data-testid="attendance-view"]').should('be.visible');
    });

    it('should show attendance statistics', () => {
      cy.get('[data-testid="attendance-stats"]').should('be.visible');
      cy.get('[data-testid="present-percentage"]').should('be.visible');
    });

    it('should display attendance calendar', () => {
      cy.get('[data-testid="attendance-calendar"]').should('be.visible');
    });

    it('should show attendance history', () => {
      cy.get('[data-testid="attendance-record"]').should('have.length.at.least', 1);
    });
  });

  describe('Resources', () => {
    beforeEach(() => {
      cy.visit('/student/resources');
      cy.waitForLoading();
    });

    it('should display resources page', () => {
      cy.get('[data-testid="resources-page"]').should('be.visible');
    });

    it('should display study materials', () => {
      cy.get('[data-testid="study-materials"]').should('be.visible');
    });

    it('should display lecture videos', () => {
      cy.get('[data-testid="lecture-videos"]').should('be.visible');
    });

    it('should filter resources by subject', () => {
      cy.get('[data-testid="subject-filter"]').click();
      cy.get('[data-value="mathematics"]').click();
      cy.get('[data-testid="resource-item"]').should('exist');
    });
  });

  describe('Messages', () => {
    beforeEach(() => {
      cy.visit('/student/messages');
      cy.waitForLoading();
    });

    it('should display messages', () => {
      cy.get('[data-testid="messages-view"]').should('be.visible');
    });

    it('should send message to teacher', () => {
      cy.get('[data-testid="new-message-btn"]').click();
      cy.get('[data-testid="message-form"]').should('be.visible');
      
      cy.get('[data-testid="message-recipient"]').click();
      cy.get('[data-value="teacher-1"]').click();
      
      cy.get('[data-testid="message-subject"]').type('Question about homework');
      cy.get('[data-testid="message-content"]').type('I need help with problem #5');
      
      cy.get('[data-testid="send-message-btn"]').click();
      cy.get('[data-testid="success-message"]').should('be.visible');
    });
  });
});
