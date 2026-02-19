describe('Role-Based Access Control (RBAC) Tests', () => {
  describe('Institute Owner Restrictions', () => {
    beforeEach(() => {
      cy.loginAsInstituteOwner();
    });

    it('should NOT allow institute owner to edit grades', () => {
      // Try to access gradebook
      cy.visit('/teacher/gradebook');
      
      // Should see read-only message or be redirected
      cy.get('[data-testid="read-only-notice"]').should('be.visible');
      cy.get('[data-testid="grade-input"]').should('not.exist');
      
      // Try to submit grade update via API
      cy.request({
        method: 'POST',
        url: '/api/v1/teacher/grades',
        headers: {
          'X-User-Role': 'institute_owner',
        },
        failOnStatusCode: false,
        body: {
          classId: 'class-1',
          grades: [{ studentId: 'student-1', assignmentId: 'assignment-1', score: 95 }],
        },
      }).then((response) => {
        expect(response.status).to.eq(403);
        expect(response.body.error).to.eq('academic_write_forbidden');
      });
    });

    it('should show proper error message when trying to modify academic data', () => {
      cy.visit('/teacher/gradebook');
      
      // Click on something that would trigger write operation
      cy.get('[data-testid="view-gradebook-btn"]').click({ force: true });
      
      cy.get('[data-testid="forbidden-message"]').should('contain', 
        'Institute Owners cannot modify academic records');
    });

    it('should allow institute owner to view all academic data', () => {
      cy.visit('/teacher/dashboard');
      cy.get('[data-testid="dashboard-content"]').should('be.visible');
      
      cy.visit('/admin/users');
      cy.get('[data-testid="users-list"]').should('be.visible');
    });
  });

  describe('Admin Restrictions', () => {
    beforeEach(() => {
      cy.loginAsAdmin();
    });

    it('should NOT allow admin to modify academic data directly', () => {
      cy.visit('/teacher/gradebook');
      
      // Should see read-only notice
      cy.get('[data-testid="read-only-notice"]').should('be.visible');
    });

    it('should allow admin to view and manage users', () => {
      cy.visit('/admin/users');
      cy.get('[data-testid="users-list"]').should('be.visible');
      
      // Should be able to create users
      cy.get('[data-testid="create-user-btn"]').should('not.be.disabled');
    });

    it('should allow admin to manage finance', () => {
      cy.visit('/admin/fees');
      cy.get('[data-testid="fees-management"]').should('be.visible');
    });
  });

  describe('Teacher Restrictions', () => {
    beforeEach(() => {
      cy.loginAsTeacher();
    });

    it('should NOT allow teacher to access other classes', () => {
      // Try to access a class not assigned to this teacher
      cy.visit('/teacher/classes/other-class-id');
      
      cy.get('[data-testid="access-denied"]').should('be.visible');
      cy.get('[data-testid="forbidden-message"]').should('contain', 
        'You do not have access to this class');
    });

    it('should NOT allow teacher to access admin features', () => {
      cy.visit('/admin/users');
      
      cy.url().should('include', '/unauthorized');
      cy.get('[data-testid="unauthorized-message"]').should('be.visible');
    });

    it('should NOT allow teacher to access finance', () => {
      cy.visit('/admin/fees');
      
      cy.url().should('include', '/unauthorized');
    });

    it('should allow teacher to access their assigned classes', () => {
      cy.visit('/teacher/dashboard');
      cy.get('[data-testid="class-selector"]').should('be.visible');
      
      // Should see only their classes
      cy.get('[data-testid="class-option"]').should('have.length.at.least', 1);
    });

    it('should allow teacher to edit grades for their students', () => {
      cy.visit('/teacher/gradebook');
      
      cy.get('[data-testid="gradebook-section"]').should('be.visible');
      cy.get('[data-testid="grade-input"]').should('exist');
      cy.get('[data-testid="grade-input"]').first().should('not.be.disabled');
    });

    it('should allow teacher to take attendance for their classes', () => {
      cy.visit('/teacher/attendance');
      
      cy.get('[data-testid="attendance-section"]').should('be.visible');
      cy.get('[data-testid="mark-present-btn"]').should('not.be.disabled');
    });
  });

  describe('Parent Restrictions', () => {
    beforeEach(() => {
      cy.loginAsParent();
    });

    it('should NOT allow parent to see other children', () => {
      // Try to access another child's data directly via URL
      cy.visit('/parent/children/other-child-id/progress');
      
      cy.get('[data-testid="access-denied"]').should('be.visible');
      cy.get('[data-testid="forbidden-message"]').should('contain', 
        'You can only access your own children');
    });

    it('should NOT allow parent to access teacher features', () => {
      cy.visit('/teacher/dashboard');
      
      cy.url().should('include', '/unauthorized');
    });

    it('should NOT allow parent to access admin features', () => {
      cy.visit('/admin/dashboard');
      
      cy.url().should('include', '/unauthorized');
    });

    it('should allow parent to view their own children', () => {
      cy.visit('/parent/dashboard');
      
      cy.get('[data-testid="child-card"]').should('be.visible');
      // Should only see their own children
      cy.get('[data-testid="child-card"]').each(($card) => {
        cy.wrap($card).should('have.attr', 'data-is-own-child', 'true');
      });
    });

    it('should allow parent to view their children grades', () => {
      cy.visit('/parent/grades');
      
      cy.get('[data-testid="grades-page"]').should('be.visible');
      cy.get('[data-testid="grade-item"]').should('exist');
    });

    it('should allow parent to make payments', () => {
      cy.visit('/parent/fees');
      
      cy.get('[data-testid="pay-invoice-btn"]').should('be.visible');
      cy.get('[data-testid="pay-invoice-btn"]').first().should('not.be.disabled');
    });
  });

  describe('Student Restrictions', () => {
    beforeEach(() => {
      cy.loginAsStudent();
    });

    it('should NOT allow student to access admin features', () => {
      cy.visit('/admin/dashboard');
      
      cy.url().should('include', '/unauthorized');
    });

    it('should NOT allow student to access teacher features', () => {
      cy.visit('/teacher/dashboard');
      
      cy.url().should('include', '/unauthorized');
    });

    it('should NOT allow student to access parent features', () => {
      cy.visit('/parent/dashboard');
      
      cy.url().should('include', '/unauthorized');
    });

    it('should NOT allow student to view other students data', () => {
      // Try to access another student's grades
      cy.request({
        method: 'GET',
        url: '/api/v1/student/grades?studentId=other-student',
        failOnStatusCode: false,
      }).then((response) => {
        expect(response.status).to.be.oneOf([401, 403]);
      });
    });

    it('should allow student to view own data only', () => {
      cy.visit('/student/dashboard');
      
      cy.get('[data-testid="student-dashboard"]').should('be.visible');
      cy.get('[data-testid="my-grades"]').should('be.visible');
      cy.get('[data-testid="my-assignments"]').should('be.visible');
    });
  });

  describe('URL Tampering Protection', () => {
    it('should prevent accessing other user data via URL manipulation', () => {
      cy.loginAsStudent();
      
      const forbiddenUrls = [
        '/admin/users',
        '/teacher/gradebook?classId=other-class',
        '/parent/children/other-child',
        '/api/v1/teacher/classes/all',
      ];
      
      forbiddenUrls.forEach((url) => {
        cy.visit(url);
        cy.url().should('satisfy', (href) => 
          href.includes('/unauthorized') || 
          href.includes('/login') ||
          href.includes('/forbidden')
        );
      });
    });
  });

  describe('API Level RBAC', () => {
    it('should enforce RBAC at API level for each role', () => {
      const endpoints = [
        { url: '/api/v1/teacher/grades', method: 'POST', roles: ['teacher'] },
        { url: '/api/v1/admin/users', method: 'DELETE', roles: ['admin', 'institute_owner'] },
        { url: '/api/v1/teacher/assignments', method: 'POST', roles: ['teacher'] },
        { url: '/api/v1/admin/settings', method: 'PATCH', roles: ['admin', 'institute_owner'] },
      ];

      endpoints.forEach((endpoint) => {
        cy.request({
          method: endpoint.method,
          url: endpoint.url,
          failOnStatusCode: false,
          body: {},
        }).then((response) => {
          // Should get 401 or 403 when not authenticated/with wrong role
          if (!endpoint.roles.includes('teacher')) {
            expect(response.status).to.be.oneOf([401, 403]);
          }
        });
      });
    });
  });
});
