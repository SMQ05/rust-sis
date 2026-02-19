describe('Admin Workflow', () => {
  beforeEach(() => {
    cy.loginAsAdmin();
  });

  describe('Dashboard', () => {
    it('should display admin dashboard', () => {
      cy.visit('/admin/dashboard');
      cy.waitForLoading();
      
      cy.get('[data-testid="admin-dashboard"]').should('be.visible');
      cy.get('[data-testid="daily-stats"]').should('be.visible');
    });

    it('should display key metrics', () => {
      cy.visit('/admin/dashboard');
      cy.get('[data-testid="total-students"]').should('be.visible');
      cy.get('[data-testid="total-teachers"]').should('be.visible');
      cy.get('[data-testid="attendance-rate"]').should('be.visible');
    });

    it('should show pending approvals', () => {
      cy.visit('/admin/dashboard');
      cy.get('[data-testid="pending-approvals"]').should('be.visible');
    });

    it('should show system alerts', () => {
      cy.visit('/admin/dashboard');
      cy.get('[data-testid="system-alerts"]').should('be.visible');
    });
  });

  describe('User Management', () => {
    beforeEach(() => {
      cy.visit('/admin/users');
      cy.waitForLoading();
    });

    it('should display users list', () => {
      cy.get('[data-testid="users-list"]').should('be.visible');
      cy.get('[data-testid="user-row"]').should('have.length.at.least', 1);
    });

    it('should filter users by role', () => {
      cy.get('[data-testid="role-filter"]').click();
      cy.get('[data-value="teacher"]').click();
      cy.get('[data-testid="user-row"]').should('exist');
    });

    it('should search for users', () => {
      cy.get('[data-testid="user-search"]').type('John');
      cy.get('[data-testid="user-row"]').should('have.length.at.least', 1);
    });

    it('should create new user', () => {
      cy.get('[data-testid="create-user-btn"]').click();
      cy.get('[data-testid="user-form"]').should('be.visible');
      
      cy.get('[data-testid="first-name"]').type('Test');
      cy.get('[data-testid="last-name"]').type('User');
      cy.get('[data-testid="email"]').type('test.user@school.com');
      cy.get('[data-testid="role"]').click();
      cy.get('[data-value="teacher"]').click();
      
      cy.get('[data-testid="save-user-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'User created');
    });

    it('should edit user', () => {
      cy.get('[data-testid="edit-user-btn"]').first().click();
      cy.get('[data-testid="user-form"]').should('be.visible');
      
      cy.get('[data-testid="first-name"]').clear().type('Updated');
      cy.get('[data-testid="save-user-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'User updated');
    });

    it('should deactivate user', () => {
      cy.get('[data-testid="deactivate-user-btn"]').first().click();
      cy.get('[data-testid="confirm-dialog"]').should('be.visible');
      cy.get('[data-testid="confirm-deactivate-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'User deactivated');
    });
  });

  describe('Class Management', () => {
    beforeEach(() => {
      cy.visit('/admin/classes');
      cy.waitForLoading();
    });

    it('should display classes list', () => {
      cy.get('[data-testid="classes-list"]').should('be.visible');
      cy.get('[data-testid="class-card"]').should('have.length.at.least', 1);
    });

    it('should create new class', () => {
      cy.get('[data-testid="create-class-btn"]').click();
      cy.get('[data-testid="class-form"]').should('be.visible');
      
      cy.get('[data-testid="class-name"]').type('Grade 11 - C');
      cy.get('[data-testid="class-grade"]').select('11');
      cy.get('[data-testid="class-section"]').type('C');
      cy.get('[data-testid="class-room"]').type('301');
      cy.get('[data-testid="class-capacity"]').clear().type('30');
      
      cy.get('[data-testid="save-class-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Class created');
    });

    it('should assign teacher to class', () => {
      cy.get('[data-testid="view-class-btn"]').first().click();
      cy.get('[data-testid="class-detail"]').should('be.visible');
      
      cy.get('[data-testid="assign-teacher-btn"]').click();
      cy.get('[data-testid="teacher-select"]').click();
      cy.get('[data-value="teacher-1"]').click();
      cy.get('[data-testid="confirm-assign-btn"]').click();
      
      cy.get('[data-testid="success-message"]').should('contain', 'Teacher assigned');
    });

    it('should manage class schedule', () => {
      cy.get('[data-testid="view-class-btn"]').first().click();
      cy.get('[data-testid="schedule-tab"]').click();
      
      cy.get('[data-testid="add-period-btn"]').click();
      cy.get('[data-testid="period-form"]').should('be.visible');
      
      cy.get('[data-testid="day-select"]').select('monday');
      cy.get('[data-testid="start-time"]').type('08:00');
      cy.get('[data-testid="end-time"]').type('08:45');
      cy.get('[data-testid="subject-select"]').click();
      cy.get('[data-value="math"]').click();
      
      cy.get('[data-testid="save-period-btn"]').click();
      cy.get('[data-testid="success-message"]).should('be.visible');
    });
  });

  describe('Schedule Management', () => {
    beforeEach(() => {
      cy.visit('/admin/schedule');
      cy.waitForLoading();
    });

    it('should display schedule management page', () => {
      cy.get('[data-testid="schedule-management"]').should('be.visible');
    });

    it('should show all class schedules', () => {
      cy.get('[data-testid="class-schedule"]').should('have.length.at.least', 1);
    });

    it('should detect schedule conflicts', () => {
      cy.get('[data-testid="check-conflicts-btn"]').click();
      cy.get('[data-testid="conflict-report"]').should('be.visible');
    });
  });

  describe('Announcements', () => {
    beforeEach(() => {
      cy.visit('/admin/announcements');
      cy.waitForLoading();
    });

    it('should display announcements list', () => {
      cy.get('[data-testid="announcements-list"]').should('be.visible');
      cy.get('[data-testid="announcement-item"]').should('have.length.at.least', 1);
    });

    it('should create new announcement', () => {
      cy.get('[data-testid="create-announcement-btn"]').click();
      cy.get('[data-testid="announcement-form"]').should('be.visible');
      
      cy.get('[data-testid="announcement-title"]').type('Important Notice');
      cy.get('[data-testid="announcement-content"]').type('This is an important announcement');
      cy.get('[data-testid="announcement-category"]').select('general');
      cy.get('[data-testid="announcement-priority"]').select('high');
      
      // Select target audience
      cy.get('[data-testid="target-teachers"]').check();
      cy.get('[data-testid="target-parents"]').check();
      
      cy.get('[data-testid="publish-announcement-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Announcement published');
    });

    it('should edit announcement', () => {
      cy.get('[data-testid="edit-announcement-btn"]').first().click();
      cy.get('[data-testid="announcement-form"]').should('be.visible');
      
      cy.get('[data-testid="announcement-title"]').clear().type('Updated Title');
      cy.get('[data-testid="save-announcement-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Announcement updated');
    });

    it('should delete announcement', () => {
      cy.get('[data-testid="delete-announcement-btn"]').first().click();
      cy.get('[data-testid="confirm-dialog"]').should('be.visible');
      cy.get('[data-testid="confirm-delete-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Announcement deleted');
    });
  });

  describe('Reports', () => {
    beforeEach(() => {
      cy.visit('/admin/reports');
      cy.waitForLoading();
    });

    it('should display reports page', () => {
      cy.get('[data-testid="reports-page"]').should('be.visible');
    });

    it('should generate attendance report', () => {
      cy.get('[data-testid="generate-attendance-report"]').click();
      cy.get('[data-testid="report-config-form"]').should('be.visible');
      
      cy.get('[data-testid="report-date-range"]').click();
      cy.get('[data-testid="select-date-range"]').click();
      
      cy.get('[data-testid="generate-report-btn"]').click();
      cy.get('[data-testid="report-download-link"]').should('be.visible');
    });

    it('should generate academic report', () => {
      cy.get('[data-testid="generate-academic-report"]').click();
      cy.get('[data-testid="report-config-form"]').should('be.visible');
      
      cy.get('[data-testid="report-format"]').select('pdf');
      cy.get('[data-testid="generate-report-btn"]').click();
      
      cy.readFile('cypress/downloads/report.pdf', { timeout: 10000 });
    });

    it('should schedule recurring report', () => {
      cy.get('[data-testid="schedule-report-btn"]').first().click();
      cy.get('[data-testid="schedule-form"]').should('be.visible');
      
      cy.get('[data-testid="schedule-frequency"]').select('weekly');
      cy.get('[data-testid="schedule-day"]').select('monday');
      
      cy.get('[data-testid="save-schedule-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Report scheduled');
    });
  });

  describe('Settings', () => {
    beforeEach(() => {
      cy.visit('/admin/settings');
      cy.waitForLoading();
    });

    it('should display settings page', () => {
      cy.get('[data-testid="settings-page"]').should('be.visible');
    });

    it('should update school settings', () => {
      cy.get('[data-testid="school-name"]').clear().type('New School Name');
      cy.get('[data-testid="contact-email"]').clear().type('new@school.com');
      cy.get('[data-testid="contact-phone"]').clear().type('+1-555-9999');
      
      cy.get('[data-testid="save-settings-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Settings saved');
    });

    it('should update academic year settings', () => {
      cy.get('[data-testid="academic-year-tab"]').click();
      
      cy.get('[data-testid="start-date"]').type('2024-08-01');
      cy.get('[data-testid="end-date"]').type('2025-06-30');
      cy.get('[data-testid="grading-system"]').select('gpa');
      
      cy.get('[data-testid="save-academic-settings-btn"]').click();
      cy.get('[data-testid="success-message"]').should('be.visible');
    });

    it('should configure working days', () => {
      cy.get('[data-testid="schedule-settings-tab"]').click();
      
      cy.get('[data-testid="working-days-saturday"]').uncheck();
      cy.get('[data-testid="periods-per-day"]').clear().type('7');
      
      cy.get('[data-testid="save-schedule-settings-btn"]').click();
      cy.get('[data-testid="success-message"]).should('be.visible');
    });
  });

  describe('Operations', () => {
    beforeEach(() => {
      cy.visit('/admin/operations');
      cy.waitForLoading();
    });

    it('should display operations page', () => {
      cy.get('[data-testid="operations-page"]').should('be.visible');
    });

    it('should show daily statistics', () => {
      cy.get('[data-testid="daily-stats-card"]').should('be.visible');
      cy.get('[data-testid="present-count"]').should('be.visible');
      cy.get('[data-testid="absent-count"]').should('be.visible');
    });

    it('should show behavior incidents', () => {
      cy.get('[data-testid="behavior-incidents"]').should('be.visible');
    });

    it('should show fee status', () => {
      cy.get('[data-testid="fee-status"]').should('be.visible');
    });
  });
});
