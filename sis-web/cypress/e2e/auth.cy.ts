describe('Authentication Flow', () => {
  beforeEach(() => {
    cy.visit('/login');
  });

  describe('Login Page', () => {
    it('should display login form', () => {
      cy.get('[data-testid="email-input"]').should('be.visible');
      cy.get('[data-testid="password-input"]').should('be.visible');
      cy.get('[data-testid="login-button"]').should('be.visible');
    });

    it('should have proper accessibility attributes', () => {
      cy.checkA11y();
    });

    it('should validate required fields', () => {
      cy.get('[data-testid="login-button"]').click();
      cy.get('[data-testid="email-error"]').should('contain', 'Email is required');
      cy.get('[data-testid="password-error"]').should('contain', 'Password is required');
    });

    it('should validate email format', () => {
      cy.get('[data-testid="email-input"]').type('invalid-email');
      cy.get('[data-testid="password-input"]').type('password123');
      cy.get('[data-testid="login-button"]').click();
      cy.get('[data-testid="email-error"]').should('contain', 'Invalid email format');
    });

    it('should show error for invalid credentials', () => {
      cy.get('[data-testid="email-input"]').type('wrong@email.com');
      cy.get('[data-testid="password-input"]').type('wrongpassword');
      cy.get('[data-testid="login-button"]').click();
      cy.get('[data-testid="error-message"]').should('contain', 'Invalid email or password');
    });
  });

  describe('Successful Login', () => {
    it('should login as teacher and redirect to dashboard', () => {
      cy.loginAsTeacher();
      cy.url().should('include', '/teacher/dashboard');
      cy.get('[data-testid="dashboard-welcome"]').should('contain', 'Welcome back');
    });

    it('should login as student and redirect to dashboard', () => {
      cy.loginAsStudent();
      cy.url().should('include', '/student/dashboard');
      cy.get('[data-testid="student-dashboard"]').should('be.visible');
    });

    it('should login as parent and redirect to dashboard', () => {
      cy.loginAsParent();
      cy.url().should('include', '/parent/dashboard');
      cy.get('[data-testid="parent-dashboard"]').should('be.visible');
    });

    it('should login as admin and redirect to dashboard', () => {
      cy.loginAsAdmin();
      cy.url().should('include', '/admin/dashboard');
      cy.get('[data-testid="admin-dashboard"]').should('be.visible');
    });

    it('should persist login session', () => {
      cy.loginAsTeacher();
      cy.reload();
      cy.url().should('include', '/teacher/dashboard');
      cy.get('[data-testid="dashboard-welcome"]').should('exist');
    });
  });

  describe('Logout', () => {
    it('should logout successfully', () => {
      cy.loginAsTeacher();
      cy.logout();
      cy.url().should('include', '/login');
      cy.get('[data-testid="login-form"]').should('be.visible');
    });

    it('should clear session on logout', () => {
      cy.loginAsTeacher();
      cy.logout();
      cy.visit('/teacher/dashboard');
      cy.url().should('include', '/login');
    });
  });

  describe('Password Visibility', () => {
    it('should toggle password visibility', () => {
      cy.get('[data-testid="password-input"]').should('have.attr', 'type', 'password');
      cy.get('[data-testid="toggle-password-visibility"]').click();
      cy.get('[data-testid="password-input"]').should('have.attr', 'type', 'text');
    });
  });

  describe('Forgot Password', () => {
    it('should navigate to forgot password page', () => {
      cy.get('[data-testid="forgot-password-link"]').click();
      cy.url().should('include', '/forgot-password');
      cy.get('[data-testid="forgot-password-form"]').should('be.visible');
    });
  });

  describe('Remember Me', () => {
    it('should have remember me checkbox', () => {
      cy.get('[data-testid="remember-me-checkbox"]').should('exist');
    });
  });
});
