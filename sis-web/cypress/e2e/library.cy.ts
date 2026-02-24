/// <reference types="cypress" />

describe('Library Management', () => {
  describe('Catalog Search', () => {
    beforeEach(() => {
      cy.loginAsLibrarian();
    });

    it('should navigate to library catalog', () => {
      cy.visit('/library/catalog');
      cy.waitForLoading();
      
      // Verify catalog search page loads
      cy.contains('Search by title, author, ISBN, or subject').should('be.visible');
      cy.get('button').contains('Search').should('be.visible');
    });

    it('should search for library items', () => {
      cy.visit('/library/catalog');
      cy.waitForLoading();

      // Mock catalog search response
      cy.intercept('GET', '/api/v1/library/catalog*', {
        body: {
          items: [
            {
              id: '1',
              title: 'The Great Gatsby',
              authors: ['F. Scott Fitzgerald'],
              item_type: 'book',
              available_copies: 3,
              total_copies: 5,
              call_number: 'FIC FITZ',
            },
          ],
          total: 1,
          total_pages: 1,
        },
      }).as('catalogSearch');

      // Perform search
      cy.get('input[placeholder*="Search by title"]').type('Great Gatsby');
      cy.get('button').contains('Search').click();
      
      cy.wait('@catalogSearch');
      
      // Verify search results
      cy.contains('The Great Gatsby').should('be.visible');
      cy.contains('F. Scott Fitzgerald').should('be.visible');
      cy.contains('3 of 5 available').should('be.visible');
    });

    it('should filter by item type', () => {
      cy.visit('/library/catalog');
      cy.waitForLoading();

      cy.get('button[title="Filters"]').click();
      cy.contains('Item Type').should('be.visible');
      
      // Open type filter dropdown
      cy.contains('Item Type').parent().find('select, .MuiSelect-select').click();
      cy.contains('Books').click();
      
      // Verify filter is applied
      cy.contains('Books').should('be.visible');
    });

    it('should show empty state for no results', () => {
      cy.visit('/library/catalog');
      cy.waitForLoading();

      // Mock empty response
      cy.intercept('GET', '/api/v1/library/catalog*', {
        body: {
          items: [],
          total: 0,
          total_pages: 0,
        },
      }).as('emptySearch');

      cy.get('input[placeholder*="Search by title"]').type('xyznonexistent123');
      cy.get('button').contains('Search').click();
      
      cy.wait('@emptySearch');
      
      cy.contains('No items found').should('be.visible');
    });
  });

  describe('Librarian Dashboard', () => {
    beforeEach(() => {
      cy.loginAsLibrarian();
    });

    it('should access librarian dashboard', () => {
      cy.visit('/library/admin');
      cy.waitForLoading();

      // Verify dashboard elements
      cy.contains('Librarian Dashboard').should('be.visible');
      cy.contains('Check Out').should('be.visible');
      cy.contains('Check In').should('be.visible');
    });

    it('should display dashboard stats', () => {
      // Mock stats endpoints
      cy.intercept('GET', '/api/v1/library/catalog*', { body: { total: 150 } }).as('getItems');
      cy.intercept('GET', '/api/v1/library/circulation/loans*', { 
        body: [
          { id: 1, status: 'active', due_date: new Date(Date.now() + 86400000).toISOString() },
        ] 
      }).as('getLoans');
      cy.intercept('GET', '/api/v1/library/holds*', { body: [] }).as('getHolds');
      cy.intercept('GET', '/api/v1/library/patrons', { body: [] }).as('getPatrons');
      cy.intercept('GET', '/api/v1/library/fines*', { body: [] }).as('getFines');

      cy.visit('/library/admin');
      cy.waitForLoading();

      // Verify stat cards
      cy.contains('Total Items').should('be.visible');
      cy.contains('Checked Out').should('be.visible');
      cy.contains('Overdue').should('be.visible');
    });
  });

  describe('Checkout Flow', () => {
    beforeEach(() => {
      cy.loginAsLibrarian();
    });

    it('should open checkout dialog', () => {
      cy.visit('/library/admin');
      cy.waitForLoading();

      cy.contains('Check Out').click();
      
      // Verify dialog opens
      cy.contains('Check Out Item').should('be.visible');
      cy.contains('Item Barcode').should('be.visible');
      cy.contains('Patron ID').should('be.visible');
    });

    it('should perform checkout with valid barcode and patron', () => {
      // Mock the barcode lookup
      cy.intercept('GET', '/api/v1/library/catalog/barcode/BARCODE_123', {
        body: { id: 'copy-1', barcode: 'BARCODE_123', status: 'available' },
      }).as('getCopy');

      // Mock the checkout endpoint
      cy.intercept('POST', '/api/v1/library/circulation/checkout', {
        statusCode: 201,
        body: { 
          id: 'loan-1', 
          copy_id: 'copy-1', 
          patron_id: 'patron-1',
          status: 'active',
          due_date: new Date(Date.now() + 14 * 86400000).toISOString(),
        },
      }).as('checkout');

      cy.visit('/library/admin');
      cy.waitForLoading();

      cy.contains('Check Out').click();
      
      // Fill in checkout form
      cy.get('input[placeholder*="Scan or enter barcode"]').type('BARCODE_123');
      cy.get('input[placeholder*="Enter patron ID"]').type('patron-1');
      
      cy.get('button').contains('Check Out').click();
      
      cy.wait('@getCopy');
      cy.wait('@checkout');
      
      // Verify dialog closes (successful checkout)
      cy.contains('Check Out Item').should('not.exist');
    });

    it('should show error for unavailable item', () => {
      // Mock the barcode lookup with checked out status
      cy.intercept('GET', '/api/v1/library/catalog/barcode/BARCODE_456', {
        body: { id: 'copy-2', barcode: 'BARCODE_456', status: 'checked_out' },
      }).as('getCopyUnavailable');

      cy.visit('/library/admin');
      cy.waitForLoading();

      cy.contains('Check Out').click();
      
      cy.get('input[placeholder*="Scan or enter barcode"]').type('BARCODE_456');
      cy.get('input[placeholder*="Enter patron ID"]').type('patron-1');
      
      cy.get('button').contains('Check Out').click();
      
      // Should show error
      cy.contains('Checkout failed').should('be.visible');
    });
  });

  describe('Check-In Flow', () => {
    beforeEach(() => {
      cy.loginAsLibrarian();
    });

    it('should open checkin dialog', () => {
      cy.visit('/library/admin');
      cy.waitForLoading();

      cy.contains('Check In').click();
      
      // Verify dialog opens
      cy.contains('Check In Item').should('be.visible');
      cy.contains('Item Barcode').should('be.visible');
    });

    it('should perform checkin with valid barcode', () => {
      // Mock the barcode lookup
      cy.intercept('GET', '/api/v1/library/catalog/barcode/BARCODE_789', {
        body: { id: 'copy-3', barcode: 'BARCODE_789', status: 'checked_out' },
      }).as('getCopy');

      // Mock the checkin endpoint
      cy.intercept('POST', '/api/v1/library/circulation/checkin', {
        statusCode: 200,
        body: { message: 'Successfully returned item' },
      }).as('checkin');

      cy.visit('/library/admin');
      cy.waitForLoading();

      cy.contains('Check In').click();
      
      // Fill in checkin form
      cy.get('input[placeholder*="Scan or enter barcode"]').type('BARCODE_789');
      
      cy.get('button').contains('Check In').click();
      
      cy.wait('@getCopy');
      cy.wait('@checkin');
      
      // Verify dialog closes (successful checkin)
      cy.contains('Check In Item').should('not.exist');
    });

    it('should show error for item without active loan', () => {
      // Mock checkin failure - no active loan
      cy.intercept('GET', '/api/v1/library/catalog/barcode/BARCODE_999', {
        body: { id: 'copy-4', barcode: 'BARCODE_999', status: 'available' },
      }).as('getCopy');

      cy.visit('/library/admin');
      cy.waitForLoading();

      cy.contains('Check In').click();
      
      cy.get('input[placeholder*="Scan or enter barcode"]').type('BARCODE_999');
      
      cy.get('button').contains('Check In').click();
      
      // Should show error
      cy.contains('Checkin failed').should('be.visible');
    });
  });

  describe('Student/Teacher Access', () => {
    it('should allow students to view catalog', () => {
      cy.loginAsStudent();
      cy.visit('/library/catalog');
      cy.waitForLoading();
      
      cy.contains('Search by title, author, ISBN, or subject').should('be.visible');
    });

    it('should allow teachers to view catalog', () => {
      cy.loginAsTeacher();
      cy.visit('/library/catalog');
      cy.waitForLoading();
      
      cy.contains('Search by title, author, ISBN, or subject').should('be.visible');
    });

    it('should not allow students to access librarian dashboard', () => {
      cy.loginAsStudent();
      cy.visit('/library/admin');
      
      // Should be redirected or show unauthorized
      cy.url().should('not.include', '/library/admin');
    });
  });
});
