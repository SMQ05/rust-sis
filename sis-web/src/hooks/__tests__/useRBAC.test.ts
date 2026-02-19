import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useRBAC } from '../useRBAC';
import { useAuthStore } from '../../stores/authStore';
import {
  mockTeacherUser,
  mockStudentUser,
  mockParentUser,
  mockAdminUser,
  mockInstituteOwnerUser,
  mockCampusHeadUser,
} from '../../test/fixtures';

// Wrapper to provide the hook with store context
const wrapper = ({ children }: { children: React.ReactNode }) => children;

describe('useRBAC Hook', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
  });

  describe('Permission Checking - can()', () => {
    it('should return false when user is not authenticated', () => {
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('academic', 'read')).toBe(false);
      expect(result.current.can('users', 'write')).toBe(false);
      expect(result.current.can('finance', 'read')).toBe(false);
    });

    it('should allow teacher to write academic data', () => {
      useAuthStore.getState().login('token', mockTeacherUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('academic', 'write')).toBe(true);
      expect(result.current.can('academic', 'read')).toBe(true);
    });

    it('should prevent institute owner from writing academic data', () => {
      useAuthStore.getState().login('token', mockInstituteOwnerUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('academic', 'write')).toBe(false);
      expect(result.current.can('academic', 'read')).toBe(true);
    });

    it('should prevent campus head from writing academic data', () => {
      useAuthStore.getState().login('token', mockCampusHeadUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('academic', 'write')).toBe(false);
      expect(result.current.can('academic', 'read')).toBe(true);
    });

    it('should prevent admin from writing academic data', () => {
      useAuthStore.getState().login('token', mockAdminUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('academic', 'write')).toBe(false);
      expect(result.current.can('academic', 'read')).toBe(true);
    });

    it('should allow student to read own academic data', () => {
      useAuthStore.getState().login('token', mockStudentUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('academic', 'read', { userId: 'student-1' })).toBe(true);
    });

    it('should prevent student from reading other academic data', () => {
      useAuthStore.getState().login('token', mockStudentUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('academic', 'read', { userId: 'other-student' })).toBe(false);
    });

    it('should allow parent to read children academic data', () => {
      useAuthStore.getState().login('token', mockParentUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('academic', 'read', { parentId: 'parent-1' })).toBe(true);
    });

    it('should prevent parent from reading other children data', () => {
      useAuthStore.getState().login('token', mockParentUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('academic', 'read', { parentId: 'other-parent' })).toBe(false);
    });

    it('should prevent student from accessing finance', () => {
      useAuthStore.getState().login('token', mockStudentUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('finance', 'read')).toBe(false);
      expect(result.current.can('finance', 'write')).toBe(false);
    });

    it('should allow parent to make payments', () => {
      useAuthStore.getState().login('token', mockParentUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('finance', 'read', { parentId: 'parent-1' })).toBe(true);
      expect(result.current.can('finance', 'write', { parentId: 'parent-1' })).toBe(true);
    });

    it('should prevent teacher from accessing finance', () => {
      useAuthStore.getState().login('token', mockTeacherUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('finance', 'read')).toBe(false);
    });

    it('should allow institute owner to access finance', () => {
      useAuthStore.getState().login('token', mockInstituteOwnerUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('finance', 'read')).toBe(true);
      expect(result.current.can('finance', 'write')).toBe(true);
    });

    it('should prevent campus head from writing finance', () => {
      useAuthStore.getState().login('token', mockCampusHeadUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('finance', 'read')).toBe(true);
      expect(result.current.can('finance', 'write')).toBe(false);
    });

    it('should return correct role', () => {
      useAuthStore.getState().login('token', mockTeacherUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.role).toBe('teacher');
    });

    it('should return undefined role when not authenticated', () => {
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.role).toBeUndefined();
    });
  });

  describe('isReadOnlyAcademic', () => {
    it('should return true for institute owner', () => {
      useAuthStore.getState().login('token', mockInstituteOwnerUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.isReadOnlyAcademic()).toBe(true);
    });

    it('should return true for campus head', () => {
      useAuthStore.getState().login('token', mockCampusHeadUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.isReadOnlyAcademic()).toBe(true);
    });

    it('should return false for teacher', () => {
      useAuthStore.getState().login('token', mockTeacherUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.isReadOnlyAcademic()).toBe(false);
    });

    it('should return false for admin', () => {
      useAuthStore.getState().login('token', mockAdminUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.isReadOnlyAcademic()).toBe(false);
    });

    it('should return false for student', () => {
      useAuthStore.getState().login('token', mockStudentUser);
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.isReadOnlyAcademic()).toBe(false);
    });

    it('should return false when not authenticated', () => {
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.isReadOnlyAcademic()).toBe(false);
    });
  });

  describe('Unknown Resources/Actions', () => {
    beforeEach(() => {
      useAuthStore.getState().login('token', mockTeacherUser);
    });

    it('should return false for unknown resource', () => {
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('unknown_resource', 'read')).toBe(false);
    });

    it('should return false for unknown action on known resource', () => {
      const { result } = renderHook(() => useRBAC(), { wrapper });
      
      expect(result.current.can('academic', 'unknown_action')).toBe(false);
    });
  });

  describe('All Roles Matrix', () => {
    const roles = [
      { user: mockInstituteOwnerUser, name: 'institute_owner' },
      { user: mockCampusHeadUser, name: 'campus_head' },
      { user: mockTeacherUser, name: 'teacher' },
      { user: mockAdminUser, name: 'admin' },
      { user: mockParentUser, name: 'parent' },
      { user: mockStudentUser, name: 'student' },
    ];

    roles.forEach(({ user, name }) => {
      it(`should handle ${name} role correctly`, () => {
        useAuthStore.getState().login('token', user);
        const { result } = renderHook(() => useRBAC(), { wrapper });
        
        // Basic sanity check - role should be set
        expect(result.current.role).toBe(name);
        
        // Should have some permissions defined
        const hasSomePermissions = 
          result.current.can('academic', 'read') ||
          result.current.can('users', 'read') ||
          result.current.can('finance', 'read') ||
          result.current.can('notifications', 'read');
        
        // All authenticated users should have at least read access to something
        expect(hasSomePermissions).toBe(true);
      });
    });
  });
});
