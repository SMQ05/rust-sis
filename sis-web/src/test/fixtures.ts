// Test Fixtures for School Information System
// These fixtures provide consistent test data across all test files

import type { User } from '../stores/authStore';

// ==================== User Fixtures ====================

export const mockTeacherUser: User = {
  id: 'teacher-1',
  email: 'teacher@test.com',
  role: 'teacher',
  name: 'John Teacher',
  tenantId: 'school-1',
};

export const mockStudentUser: User = {
  id: 'student-1',
  email: 'student@test.com',
  role: 'student',
  name: 'Jane Student',
  tenantId: 'school-1',
};

export const mockParentUser: User = {
  id: 'parent-1',
  email: 'parent@test.com',
  role: 'parent',
  name: 'Bob Parent',
  tenantId: 'school-1',
};

export const mockAdminUser: User = {
  id: 'admin-1',
  email: 'admin@test.com',
  role: 'admin',
  name: 'Admin User',
  tenantId: 'school-1',
};

export const mockInstituteOwnerUser: User = {
  id: 'owner-1',
  email: 'owner@test.com',
  role: 'institute_owner',
  name: 'Institute Owner',
  tenantId: 'school-1',
};

export const mockCampusHeadUser: User = {
  id: 'campus-head-1',
  email: 'campus@test.com',
  role: 'campus_head',
  name: 'Campus Head',
  tenantId: 'school-1',
};

// ==================== Form Data Fixtures ====================

export const validLoginForm = {
  email: 'teacher@test.com',
  password: 'password123',
};

export const invalidLoginForm = {
  email: 'invalid-email',
  password: '123',
};

export const emptyLoginForm = {
  email: '',
  password: '',
};

export const validAssignmentForm = {
  title: 'Test Assignment',
  description: 'This is a test assignment',
  type: 'homework' as const,
  maxScore: 100,
  dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  status: 'draft' as const,
  standards: ['MA.10.1'],
  attachments: [],
};

export const invalidAssignmentForm = {
  title: '',
  description: '',
  type: 'homework' as const,
  maxScore: -10,
  dueDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
  status: 'draft' as const,
  standards: [],
  attachments: [],
};

export const validStudentForm = {
  firstName: 'Test',
  lastName: 'Student',
  email: 'test.student@school.com',
  rollNumber: '9999',
  dateOfBirth: '2008-01-01',
  gender: 'male' as const,
  parentName: 'Test Parent',
  parentEmail: 'parent@test.com',
  parentPhone: '+1-555-9999',
  emergencyContact: '+1-555-9998',
  hasIEP: false,
};

export const validClassForm = {
  name: 'Test Class',
  grade: '10',
  section: 'A',
  roomNumber: '999',
  capacity: 30,
};

export const validAnnouncementForm = {
  title: 'Test Announcement',
  content: 'This is a test announcement',
  category: 'general' as const,
  priority: 'normal' as const,
  targetAudience: ['all'] as const,
};

// ==================== API Response Fixtures ====================

export const successResponse = {
  success: true,
  message: 'Operation completed successfully',
};

export const errorResponse = {
  success: false,
  error: 'test_error',
  message: 'Something went wrong',
};

export const validationErrorResponse = {
  success: false,
  error: 'validation_error',
  message: 'Validation failed',
  errors: {
    email: ['Email is required'],
    password: ['Password must be at least 8 characters'],
  },
};

export const unauthorizedResponse = {
  success: false,
  error: 'unauthorized',
  message: 'You are not authorized to perform this action',
};

export const forbiddenResponse = {
  success: false,
  error: 'forbidden',
  message: 'You do not have permission to access this resource',
};

export const notFoundResponse = {
  success: false,
  error: 'not_found',
  message: 'The requested resource was not found',
};

// ==================== Date Fixtures ====================

export const today = new Date().toISOString().split('T')[0];
export const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
export const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
export const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
export const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

// ==================== RBAC Test Cases ====================

export const rbacTestCases = [
  {
    role: 'institute_owner' as const,
    canEditGrades: false,
    canViewAllUsers: true,
    canModifyFinance: true,
    canDeleteUsers: 'request_workflow',
  },
  {
    role: 'campus_head' as const,
    canEditGrades: false,
    canViewAllUsers: true,
    canModifyFinance: false,
    canDeleteUsers: 'request_workflow',
  },
  {
    role: 'teacher' as const,
    canEditGrades: true,
    canViewAllUsers: false,
    canModifyFinance: false,
    canDeleteUsers: false,
  },
  {
    role: 'admin' as const,
    canEditGrades: false,
    canViewAllUsers: true,
    canModifyFinance: true,
    canDeleteUsers: 'request_workflow',
  },
  {
    role: 'parent' as const,
    canEditGrades: false,
    canViewAllUsers: false,
    canModifyFinance: true, // Can make payments
    canDeleteUsers: false,
  },
  {
    role: 'student' as const,
    canEditGrades: false,
    canViewAllUsers: false,
    canModifyFinance: false,
    canDeleteUsers: false,
  },
];
