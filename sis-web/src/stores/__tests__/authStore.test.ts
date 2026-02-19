import { describe, it, expect, beforeEach } from 'vitest';
import { useAuthStore } from '../authStore';
import { mockTeacherUser, mockStudentUser, mockParentUser, mockAdminUser } from '../../test/fixtures';

describe('Auth Store', () => {
  beforeEach(() => {
    // Reset the store to initial state before each test
    const store = useAuthStore.getState();
    store.logout();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useAuthStore.getState();
      
      expect(state.token).toBeNull();
      expect(state.user).toBeNull();
      expect(state.isAuthenticated).toBe(false);
    });
  });

  describe('Login', () => {
    it('should set token and user on login', () => {
      const store = useAuthStore.getState();
      
      store.login('mock-token', mockTeacherUser);
      
      const newState = useAuthStore.getState();
      expect(newState.token).toBe('mock-token');
      expect(newState.user).toEqual(mockTeacherUser);
      expect(newState.isAuthenticated).toBe(true);
    });

    it('should handle different user roles', () => {
      const store = useAuthStore.getState();
      
      // Test student login
      store.login('student-token', mockStudentUser);
      expect(useAuthStore.getState().user?.role).toBe('student');
      
      store.logout();
      
      // Test parent login
      store.login('parent-token', mockParentUser);
      expect(useAuthStore.getState().user?.role).toBe('parent');
      
      store.logout();
      
      // Test admin login
      store.login('admin-token', mockAdminUser);
      expect(useAuthStore.getState().user?.role).toBe('admin');
    });
  });

  describe('Logout', () => {
    it('should clear token and user on logout', () => {
      const store = useAuthStore.getState();
      
      // First login
      store.login('mock-token', mockTeacherUser);
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
      
      // Then logout
      store.logout();
      
      const newState = useAuthStore.getState();
      expect(newState.token).toBeNull();
      expect(newState.user).toBeNull();
      expect(newState.isAuthenticated).toBe(false);
    });
  });

  describe('Update Profile', () => {
    it('should update user profile', () => {
      const store = useAuthStore.getState();
      
      store.login('mock-token', mockTeacherUser);
      
      store.updateProfile({ name: 'Updated Name' });
      
      const newState = useAuthStore.getState();
      expect(newState.user?.name).toBe('Updated Name');
      expect(newState.user?.email).toBe(mockTeacherUser.email); // Should preserve other fields
    });

    it('should handle multiple profile updates', () => {
      const store = useAuthStore.getState();
      
      store.login('mock-token', mockTeacherUser);
      
      store.updateProfile({ name: 'First Update' });
      expect(useAuthStore.getState().user?.name).toBe('First Update');
      
      store.updateProfile({ name: 'Second Update' });
      expect(useAuthStore.getState().user?.name).toBe('Second Update');
    });

    it('should not throw when updating profile without user', () => {
      const store = useAuthStore.getState();
      
      // Ensure user is null
      store.logout();
      
      // Should not throw
      expect(() => {
        store.updateProfile({ name: 'Test' });
      }).not.toThrow();
      
      expect(useAuthStore.getState().user).toBeNull();
    });
  });

  describe('Token Management', () => {
    it('should handle JWT token format', () => {
      const store = useAuthStore.getState();
      const jwtToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U';
      
      store.login(jwtToken, mockTeacherUser);
      
      expect(useAuthStore.getState().token).toBe(jwtToken);
    });

    it('should handle empty token', () => {
      const store = useAuthStore.getState();
      
      store.login('', mockTeacherUser);
      
      expect(useAuthStore.getState().token).toBe('');
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
    });
  });

  describe('User Roles', () => {
    it('should support all defined roles', () => {
      const roles = ['institute_owner', 'teacher', 'student', 'parent', 'admin', 'campus_head'];
      const store = useAuthStore.getState();
      
      roles.forEach((role) => {
        store.login('token', { ...mockTeacherUser, role: role as any });
        expect(useAuthStore.getState().user?.role).toBe(role);
        store.logout();
      });
    });
  });

  describe('Persistence', () => {
    it('should persist state to localStorage', () => {
      const store = useAuthStore.getState();
      store.login('persist-token', mockTeacherUser);
      
      // The persist middleware should have saved to localStorage
      const stored = localStorage.getItem('sis-auth-storage');
      expect(stored).toBeTruthy();
      
      if (stored) {
        const parsed = JSON.parse(stored);
        expect(parsed.state.token).toBe('persist-token');
        expect(parsed.state.user).toEqual(mockTeacherUser);
      }
    });
  });
});
