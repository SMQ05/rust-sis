describe('Parent Workflow', () => {
  beforeEach(() => {
    cy.loginAsParent();
  });

  describe('Dashboard', () => {
    it('should display parent dashboard', () => {
      cy.visit('/parent/dashboard');
      cy.waitForLoading();
      
      cy.get('[data-testid="parent-dashboard"]').should('be.visible');
      cy.get('[data-testid="children-section"]').should('be.visible');
    });

    it('should display all children', () => {
      cy.visit('/parent/dashboard');
      cy.get('[data-testid="child-card"]').should('have.length.at.least', 1);
    });

    it('should switch between children', () => {
      cy.visit('/parent/dashboard');
      cy.get('[data-testid="child-card"]').eq(1).click();
      cy.get('[data-testid="selected-child-name"]').should('be.visible');
    });
  });

  describe('Child Progress', () => {
    beforeEach(() => {
      cy.visit('/parent/progress');
      cy.waitForLoading();
    });

    it('should display progress page', () => {
      cy.get('[data-testid="progress-page"]').should('be.visible');
    });

    it('should show child GPA', () => {
      cy.get('[data-testid="gpa-display"]').should('be.visible');
    });

    it('should show subject progress', () => {
      cy.get('[data-testid="subject-progress"]').should('have.length.at.least', 1);
    });

    it('should show attendance rate', () => {
      cy.get('[data-testid="attendance-rate"]').should('be.visible');
    });

    it('should show assignment completion rate', () => {
      cy.get('[data-testid="completion-rate"]').should('be.visible');
    });

    it('should display teacher comments', () => {
      cy.get('[data-testid="teacher-comments"]').should('be.visible');
    });
  });

  describe('Grades', () => {
    beforeEach(() => {
      cy.visit('/parent/grades');
      cy.waitForLoading();
    });

    it('should display grades page', () => {
      cy.get('[data-testid="grades-page"]').should('be.visible');
    });

    it('should show recent grades', () => {
      cy.get('[data-testid="grade-item"]').should('have.length.at.least', 1);
    });

    it('should view grade details', () => {
      cy.get('[data-testid="view-grade-btn"]').first().click();
      cy.get('[data-testid="grade-detail"]').should('be.visible');
    });

    it('should filter grades by subject', () => {
      cy.get('[data-testid="subject-filter"]').click();
      cy.get('[data-value="mathematics"]').click();
      cy.get('[data-testid="grade-item"]').should('exist');
    });
  });

  describe('Attendance Monitor', () => {
    beforeEach(() => {
      cy.visit('/parent/attendance');
      cy.waitForLoading();
    });

    it('should display attendance page', () => {
      cy.get('[data-testid="attendance-page"]').should('be.visible');
    });

    it('should show attendance summary', () => {
      cy.get('[data-testid="attendance-summary"]').should('be.visible');
      cy.get('[data-testid="present-days"]').should('be.visible');
      cy.get('[data-testid="absent-days"]').should('be.visible');
    });

    it('should display attendance calendar', () => {
      cy.get('[data-testid="attendance-calendar"]').should('be.visible');
    });

    it('should submit absence excuse', () => {
      cy.get('[data-testid="submit-excuse-btn"]').click();
      cy.get('[data-testid="excuse-form"]').should('be.visible');
      
      cy.get('[data-testid="excuse-date"]').type('2024-01-15');
      cy.get('[data-testid="excuse-reason"]').select('Sick');
      cy.get('[data-testid="excuse-note"]').type('Doctor appointment');
      
      cy.get('[data-testid="submit-excuse-confirm"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Excuse submitted');
    });
  });

  describe('Fees and Payments', () => {
    beforeEach(() => {
      cy.visit('/parent/fees');
      cy.waitForLoading();
    });

    it('should display fees page', () => {
      cy.get('[data-testid="fees-page"]').should('be.visible');
    });

    it('should show family ledger', () => {
      cy.get('[data-testid="family-ledger"]').should('be.visible');
      cy.get('[data-testid="total-outstanding"]').should('be.visible');
      cy.get('[data-testid="total-paid"]').should('be.visible');
    });

    it('should display invoices', () => {
      cy.get('[data-testid="invoices-list"]').should('be.visible');
      cy.get('[data-testid="invoice-item"]').should('have.length.at.least', 1);
    });

    it('should view invoice details', () => {
      cy.get('[data-testid="view-invoice-btn"]').first().click();
      cy.get('[data-testid="invoice-detail"]').should('be.visible');
    });

    it('should make payment', () => {
      cy.get('[data-testid="pay-invoice-btn"]').first().click();
      cy.get('[data-testid="payment-form"]').should('be.visible');
      
      cy.get('[data-testid="payment-amount"]').clear().type('100');
      cy.get('[data-testid="payment-method"]').click();
      cy.get('[data-value="card-1"]').click();
      
      cy.get('[data-testid="confirm-payment-btn"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Payment successful');
    });

    it('should download invoice PDF', () => {
      cy.get('[data-testid="download-invoice-btn"]').first().click();
      // Check if download was initiated
      cy.readFile('cypress/downloads/invoice-*.pdf', { timeout: 10000 });
    });

    it('should show payment history', () => {
      cy.get('[data-testid="payment-history"]').click();
      cy.get('[data-testid="payment-list"]').should('be.visible');
    });
  });

  describe('Behavior View', () => {
    beforeEach(() => {
      cy.visit('/parent/behavior');
      cy.waitForLoading();
    });

    it('should display behavior page', () => {
      cy.get('[data-testid="behavior-page"]').should('be.visible');
    });

    it('should show merit points', () => {
      cy.get('[data-testid="merit-points"]').should('be.visible');
    });

    it('should display recent behaviors', () => {
      cy.get('[data-testid="recent-positive"]').should('be.visible');
      cy.get('[data-testid="recent-incidents"]').should('be.visible');
    });

    it('should show detentions if any', () => {
      cy.get('[data-testid="detentions-section"]').should('exist');
    });
  });

  describe('Enrollment', () => {
    beforeEach(() => {
      cy.visit('/parent/enrollment');
      cy.waitForLoading();
    });

    it('should display enrollment page', () => {
      cy.get('[data-testid="enrollment-page"]').should('be.visible');
    });

    it('should show current enrollments', () => {
      cy.get('[data-testid="current-enrollment"]').should('be.visible');
    });

    it('should show re-enrollment options', () => {
      cy.get('[data-testid="re-enrollment-section"]').should('be.visible');
    });

    it('should submit re-enrollment', () => {
      cy.get('[data-testid="re-enroll-btn"]').click();
      cy.get('[data-testid="re-enrollment-form"]').should('be.visible');
      
      cy.get('[data-testid="accept-fees-checkbox"]').check();
      cy.get('[data-testid="confirm-re-enroll-btn"]').click();
      
      cy.get('[data-testid="success-message"]').should('contain', 'Re-enrollment submitted');
    });
  });

  describe('Communication', () => {
    beforeEach(() => {
      cy.visit('/parent/messages');
      cy.waitForLoading();
    });

    it('should display messages page', () => {
      cy.get('[data-testid="messages-page"]').should('be.visible');
    });

    it('should send message to teacher', () => {
      cy.get('[data-testid="new-message-btn"]').click();
      cy.get('[data-testid="message-form"]').should('be.visible');
      
      cy.get('[data-testid="select-teacher"]').click();
      cy.get('[data-value="teacher-1"]').click();
      
      cy.get('[data-testid="message-subject"]').type('Question about grades');
      cy.get('[data-testid="message-content"]').type('Can we discuss my child\'s recent test?');
      
      cy.get('[data-testid="send-message-btn"]').click();
      cy.get('[data-testid="success-message"]').should('be.visible');
    });

    it('should schedule parent-teacher conference', () => {
      cy.get('[data-testid="schedule-conference-btn"]').click();
      cy.get('[data-testid="conference-form"]').should('be.visible');
      
      cy.get('[data-testid="select-teacher"]').click();
      cy.get('[data-value="teacher-1"]').click();
      
      cy.get('[data-testid="conference-date"]').type('2024-02-01');
      cy.get('[data-testid="conference-time"]').type('14:00');
      cy.get('[data-testid="conference-type"]').click();
      cy.get('[data-value="virtual"]').click();
      
      cy.get('[data-testid="schedule-conference-confirm"]').click();
      cy.get('[data-testid="success-message"]').should('contain', 'Conference scheduled');
    });
  });
});
