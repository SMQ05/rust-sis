describe('Accessibility Tests', () => {
  beforeEach(() => {
    cy.injectAxe();
  });

  describe('Login Page', () => {
    beforeEach(() => {
      cy.visit('/login');
    });

    it('should have no detectable accessibility violations', () => {
      cy.checkA11y();
    });

    it('should have proper form labels', () => {
      cy.get('input[type="email"]').should('have.attr', 'aria-label').or('have.attr', 'aria-labelledby');
      cy.get('input[type="password"]').should('have.attr', 'aria-label').or('have.attr', 'aria-labelledby');
    });

    it('should have focusable elements in logical order', () => {
      cy.get('input[type="email"]').focus();
      cy.tab();
      cy.focused().should('have.attr', 'type', 'password');
      cy.tab();
      cy.focused().should('contain', 'Login');
    });
  });

  describe('Teacher Dashboard', () => {
    beforeEach(() => {
      cy.loginAsTeacher();
      cy.visit('/teacher/dashboard');
      cy.waitForLoading();
    });

    it('should have no detectable accessibility violations', () => {
      cy.checkA11y();
    });

    it('should have proper heading hierarchy', () => {
      cy.get('h1').should('exist');
      cy.get('h2').should('exist');
    });

    it('should have accessible navigation', () => {
      cy.get('nav').should('have.attr', 'aria-label');
      cy.get('[role="navigation"]').should('exist');
    });

    it('should have proper ARIA labels on interactive elements', () => {
      cy.get('button').each(($btn) => {
        expect($btn).to.satisfy(($el) => {
          const hasAriaLabel = $el.attr('aria-label') !== undefined;
          const hasText = $el.text().trim() !== '';
          const hasAriaLabelledBy = $el.attr('aria-labelledby') !== undefined;
          return hasAriaLabel || hasText || hasAriaLabelledBy;
        });
      });
    });

    it('should have sufficient color contrast', () => {
      cy.checkA11y(null, {
        runOnly: {
          type: 'tag',
          values: ['wcag21aa'],
        },
        rules: {
          'color-contrast': { enabled: true },
        },
      });
    });
  });

  describe('Student Dashboard', () => {
    beforeEach(() => {
      cy.loginAsStudent();
      cy.visit('/student/dashboard');
      cy.waitForLoading();
    });

    it('should have no detectable accessibility violations', () => {
      cy.checkA11y();
    });

    it('should have accessible tables if present', () => {
      cy.get('table').each(($table) => {
        cy.wrap($table).should('have.attr', 'role', 'grid').or('have.class', 'MuiTable-root');
      });
    });

    it('should have proper alt text on images', () => {
      cy.get('img').each(($img) => {
        expect($img).to.satisfy(($el) => {
          const hasAlt = $el.attr('alt') !== undefined;
          const hasAriaLabel = $el.attr('aria-label') !== undefined;
          const isDecorative = $el.attr('role') === 'presentation';
          return hasAlt || hasAriaLabel || isDecorative;
        });
      });
    });
  });

  describe('Parent Dashboard', () => {
    beforeEach(() => {
      cy.loginAsParent();
      cy.visit('/parent/dashboard');
      cy.waitForLoading();
    });

    it('should have no detectable accessibility violations', () => {
      cy.checkA11y();
    });

    it('should have accessible cards and sections', () => {
      cy.get('[data-testid="child-card"]').each(($card) => {
        cy.wrap($card).should('have.attr', 'role', 'article').or('have.attr', 'tabindex');
      });
    });
  });

  describe('Admin Dashboard', () => {
    beforeEach(() => {
      cy.loginAsAdmin();
      cy.visit('/admin/dashboard');
      cy.waitForLoading();
    });

    it('should have no detectable accessibility violations', () => {
      cy.checkA11y();
    });

    it('should have accessible data visualizations', () => {
      cy.get('[role="img"]').each(($el) => {
        cy.wrap($el).should('have.attr', 'aria-label').or('have.attr', 'aria-labelledby');
      });
    });
  });

  describe('Forms', () => {
    it('should have accessible form inputs in assignment creation', () => {
      cy.loginAsTeacher();
      cy.visit('/teacher/assignments');
      cy.get('[data-testid="create-assignment-btn"]').click();
      
      cy.checkA11y('[data-testid="assignment-form"]');
      
      // Check for proper label associations
      cy.get('input, textarea, select').each(($input) => {
        const id = $input.attr('id');
        const ariaLabel = $input.attr('aria-label');
        const ariaLabelledBy = $input.attr('aria-labelledby');
        const hasLabel = id && Cypress.$(`label[for="${id}"]`).length > 0;
        
        expect(hasLabel || ariaLabel || ariaLabelledBy).to.be.true;
      });
    });

    it('should provide error messages in accessible format', () => {
      cy.loginAsTeacher();
      cy.visit('/teacher/assignments');
      cy.get('[data-testid="create-assignment-btn"]').click();
      
      // Submit empty form
      cy.get('[data-testid="save-assignment-btn"]').click();
      
      // Check for aria-invalid and error messages
      cy.get('[aria-invalid="true"]').should('exist');
      cy.get('[role="alert"]').should('exist');
    });
  });

  describe('Modal Dialogs', () => {
    it('should trap focus within modal', () => {
      cy.loginAsTeacher();
      cy.visit('/teacher/attendance');
      cy.get('[data-testid="view-history-btn"]').first().click();
      
      // Modal should be visible
      cy.get('[role="dialog"]').should('be.visible');
      
      // First focusable element should be focused
      cy.focused().should('exist');
      
      // Tab through modal
      cy.tab();
      cy.focused().should('exist');
      
      // Close modal
      cy.get('[data-testid="close-dialog-btn"]').click();
      cy.get('[role="dialog"]').should('not.exist');
    });

    it('should close modal with Escape key', () => {
      cy.loginAsTeacher();
      cy.visit('/teacher/attendance');
      cy.get('[data-testid="view-history-btn"]').first().click();
      
      cy.get('[role="dialog"]').should('be.visible');
      cy.get('body').type('{esc}');
      cy.get('[role="dialog"]').should('not.exist');
    });
  });

  describe('Keyboard Navigation', () => {
    beforeEach(() => {
      cy.loginAsTeacher();
      cy.visit('/teacher/dashboard');
    });

    it('should navigate through all interactive elements with keyboard', () => {
      // Tab through main navigation
      cy.get('body').tab();
      cy.focused().should('exist');
      
      // Continue tabbing through elements
      for (let i = 0; i < 10; i++) {
        cy.focused().tab();
      }
      
      // Should still have focused element
      cy.focused().should('exist');
    });

    it('should activate buttons with Enter key', () => {
      cy.get('[data-testid="quick-action-attendance"]').focus();
      cy.focused().type('{enter}');
      cy.url().should('include', '/teacher/attendance');
    });

    it('should support skip links if present', () => {
      cy.get('body').type('{tab}');
      cy.get('[data-testid="skip-link"]').should('be.visible');
    });
  });

  describe('Screen Reader Support', () => {
    beforeEach(() => {
      cy.loginAsTeacher();
      cy.visit('/teacher/dashboard');
    });

    it('should have proper landmark regions', () => {
      cy.get('header').should('exist');
      cy.get('main').should('exist');
      cy.get('nav').should('exist');
    });

    it('should have live regions for dynamic content', () => {
      // Check for aria-live regions
      cy.get('[aria-live]').should('exist');
    });

    it('should have proper status announcements', () => {
      cy.get('[role="status"]').should('exist');
      cy.get('[role="alert"]').should('exist');
    });

    it('should have descriptive link text', () => {
      cy.get('a').each(($link) => {
        const text = $link.text().trim();
        const ariaLabel = $link.attr('aria-label');
        expect(text.length > 0 || ariaLabel).to.be.true;
      });
    });
  });

  describe('Responsive Accessibility', () => {
    const viewports = [
      { width: 320, height: 568, name: 'Mobile' },
      { width: 768, height: 1024, name: 'Tablet' },
      { width: 1920, height: 1080, name: 'Desktop' },
    ];

    viewports.forEach((viewport) => {
      it(`should be accessible on ${viewport.name}`, () => {
        cy.viewport(viewport.width, viewport.height);
        cy.loginAsTeacher();
        cy.visit('/teacher/dashboard');
        cy.waitForLoading();
        
        cy.checkA11y();
      });
    });
  });

  describe('High Contrast Mode', () => {
    it('should support high contrast mode', () => {
      cy.visit('/login');
      
      // Simulate high contrast mode (this is browser-dependent)
      cy.document().then((doc) => {
        doc.documentElement.style.setProperty('forced-color-adjust', 'active');
      });
      
      cy.checkA11y();
    });
  });

  describe('Reduced Motion', () => {
    it('should respect reduced motion preferences', () => {
      cy.visit('/login');
      
      // Simulate reduced motion preference
      cy.document().then((doc) => {
        const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        // Note: This is a read-only property, we can only check if styles respect it
      });
      
      // Check for reduced motion support in CSS
      cy.get('body').should('have.css', 'animation-duration', '0s').or('not.have.class', 'animate');
    });
  });
});
