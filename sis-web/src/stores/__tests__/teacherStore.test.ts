import { describe, it, expect, beforeEach } from 'vitest';
import { useTeacherStore } from '../teacherStore';
import { mockTeacherClasses } from '../../mocks/data';

describe('Teacher Store', () => {
  beforeEach(() => {
    // Reset the store to initial state
    const store = useTeacherStore.getState();
    store.setSelectedClass(null);
    store.setActiveTab('dashboard');
    store.clearFilters();
    store.setAttendanceView('grid');
    store.setAttendanceDate(new Date().toISOString().split('T')[0]);
    store.setAssignmentModalOpen(false);
    store.setBehaviorModalOpen(false);
    store.setConferenceModalOpen(false);
    store.setAnnouncementModalOpen(false);
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useTeacherStore.getState();
      
      expect(state.selectedClassId).toBeNull();
      expect(state.selectedClass).toBeNull();
      expect(state.activeTab).toBe('dashboard');
      expect(state.attendanceView).toBe('grid');
      expect(state.gradebookFilter).toBe('all');
      expect(state.assignmentFilter).toBe('all');
      expect(state.showIEPOnly).toBe(false);
    });
  });

  describe('Class Selection', () => {
    it('should set selected class', () => {
      const store = useTeacherStore.getState();
      const testClass = mockTeacherClasses[0];
      
      store.setSelectedClass(testClass.id, testClass);
      
      const state = useTeacherStore.getState();
      expect(state.selectedClassId).toBe(testClass.id);
      expect(state.selectedClass).toEqual(testClass);
    });

    it('should clear selected class', () => {
      const store = useTeacherStore.getState();
      const testClass = mockTeacherClasses[0];
      
      store.setSelectedClass(testClass.id, testClass);
      expect(useTeacherStore.getState().selectedClassId).toBe(testClass.id);
      
      store.setSelectedClass(null);
      
      const state = useTeacherStore.getState();
      expect(state.selectedClassId).toBeNull();
      expect(state.selectedClass).toBeNull();
    });

    it('should handle class selection without class data', () => {
      const store = useTeacherStore.getState();
      
      store.setSelectedClass('class-1');
      
      const state = useTeacherStore.getState();
      expect(state.selectedClassId).toBe('class-1');
      expect(state.selectedClass).toBeNull();
    });
  });

  describe('Active Tab', () => {
    it('should set active tab', () => {
      const store = useTeacherStore.getState();
      const tabs = ['dashboard', 'attendance', 'gradebook', 'assignments', 'students', 'messages'] as const;
      
      tabs.forEach((tab) => {
        store.setActiveTab(tab);
        expect(useTeacherStore.getState().activeTab).toBe(tab);
      });
    });
  });

  describe('Attendance View', () => {
    it('should toggle between grid and list view', () => {
      const store = useTeacherStore.getState();
      
      expect(useTeacherStore.getState().attendanceView).toBe('grid');
      
      store.setAttendanceView('list');
      expect(useTeacherStore.getState().attendanceView).toBe('list');
      
      store.setAttendanceView('grid');
      expect(useTeacherStore.getState().attendanceView).toBe('grid');
    });
  });

  describe('Attendance Date', () => {
    it('should set attendance date', () => {
      const store = useTeacherStore.getState();
      const testDate = '2024-01-15';
      
      store.setAttendanceDate(testDate);
      
      expect(useTeacherStore.getState().attendanceDate).toBe(testDate);
    });

    it('should handle different date formats', () => {
      const store = useTeacherStore.getState();
      
      const dates = ['2024-01-15', '2024-12-31', '2023-06-01'];
      
      dates.forEach((date) => {
        store.setAttendanceDate(date);
        expect(useTeacherStore.getState().attendanceDate).toBe(date);
      });
    });
  });

  describe('Gradebook Filter', () => {
    it('should set gradebook filter', () => {
      const store = useTeacherStore.getState();
      const filters = ['all', 'homework', 'quiz', 'test', 'project', 'lab', 'participation'] as const;
      
      filters.forEach((filter) => {
        store.setGradebookFilter(filter);
        expect(useTeacherStore.getState().gradebookFilter).toBe(filter);
      });
    });

    it('should set gradebook search query', () => {
      const store = useTeacherStore.getState();
      
      store.setGradebookSearchQuery('test query');
      
      expect(useTeacherStore.getState().gradebookSearchQuery).toBe('test query');
    });

    it('should handle empty search query', () => {
      const store = useTeacherStore.getState();
      
      store.setGradebookSearchQuery('');
      
      expect(useTeacherStore.getState().gradebookSearchQuery).toBe('');
    });
  });

  describe('Assignment Filter', () => {
    it('should set assignment filter', () => {
      const store = useTeacherStore.getState();
      const filters = ['all', 'draft', 'published', 'closed'] as const;
      
      filters.forEach((filter) => {
        store.setAssignmentFilter(filter);
        expect(useTeacherStore.getState().assignmentFilter).toBe(filter);
      });
    });

    it('should set selected assignment', () => {
      const store = useTeacherStore.getState();
      const mockAssignment = {
        id: 'assignment-1',
        title: 'Test Assignment',
        description: 'Test Description',
        classId: 'class-1',
        dueDate: '2024-01-15',
        maxScore: 100,
        type: 'homework' as const,
        status: 'published' as const,
        attachments: [],
        standards: [],
        createdAt: '2024-01-01',
        submissionCount: 10,
        gradedCount: 5,
      };
      
      store.setSelectedAssignment(mockAssignment);
      
      expect(useTeacherStore.getState().selectedAssignment).toEqual(mockAssignment);
    });

    it('should clear selected assignment', () => {
      const store = useTeacherStore.getState();
      
      store.setSelectedAssignment(null);
      
      expect(useTeacherStore.getState().selectedAssignment).toBeNull();
    });
  });

  describe('Student Roster', () => {
    it('should set student search query', () => {
      const store = useTeacherStore.getState();
      
      store.setStudentSearchQuery('john');
      
      expect(useTeacherStore.getState().studentSearchQuery).toBe('john');
    });

    it('should toggle IEP filter', () => {
      const store = useTeacherStore.getState();
      
      expect(useTeacherStore.getState().showIEPOnly).toBe(false);
      
      store.setShowIEPOnly(true);
      expect(useTeacherStore.getState().showIEPOnly).toBe(true);
      
      store.setShowIEPOnly(false);
      expect(useTeacherStore.getState().showIEPOnly).toBe(false);
    });

    it('should set selected student', () => {
      const store = useTeacherStore.getState();
      const mockStudent = {
        id: 'student-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@school.com',
        rollNumber: '1001',
        dateOfBirth: '2008-01-01',
        gender: 'male' as const,
        parentName: 'Parent Doe',
        parentEmail: 'parent@email.com',
        parentPhone: '+1-555-0000',
        hasIEP: false,
        emergencyContact: '+1-555-0001',
      };
      
      store.setSelectedStudent(mockStudent);
      
      expect(useTeacherStore.getState().selectedStudent).toEqual(mockStudent);
    });
  });

  describe('Modal States', () => {
    it('should toggle assignment modal', () => {
      const store = useTeacherStore.getState();
      
      expect(useTeacherStore.getState().isAssignmentModalOpen).toBe(false);
      
      store.setAssignmentModalOpen(true);
      expect(useTeacherStore.getState().isAssignmentModalOpen).toBe(true);
      
      store.setAssignmentModalOpen(false);
      expect(useTeacherStore.getState().isAssignmentModalOpen).toBe(false);
    });

    it('should toggle behavior modal', () => {
      const store = useTeacherStore.getState();
      
      store.setBehaviorModalOpen(true);
      expect(useTeacherStore.getState().isBehaviorModalOpen).toBe(true);
      
      store.setBehaviorModalOpen(false);
      expect(useTeacherStore.getState().isBehaviorModalOpen).toBe(false);
    });

    it('should toggle conference modal', () => {
      const store = useTeacherStore.getState();
      
      store.setConferenceModalOpen(true);
      expect(useTeacherStore.getState().isConferenceModalOpen).toBe(true);
      
      store.setConferenceModalOpen(false);
      expect(useTeacherStore.getState().isConferenceModalOpen).toBe(false);
    });

    it('should toggle announcement modal', () => {
      const store = useTeacherStore.getState();
      
      store.setAnnouncementModalOpen(true);
      expect(useTeacherStore.getState().isAnnouncementModalOpen).toBe(true);
      
      store.setAnnouncementModalOpen(false);
      expect(useTeacherStore.getState().isAnnouncementModalOpen).toBe(false);
    });
  });

  describe('Clear Filters', () => {
    it('should clear all filters', () => {
      const store = useTeacherStore.getState();
      
      // Set various filters
      store.setGradebookFilter('quiz');
      store.setGradebookSearchQuery('test');
      store.setAssignmentFilter('published');
      store.setStudentSearchQuery('john');
      store.setShowIEPOnly(true);
      
      // Verify filters are set
      expect(useTeacherStore.getState().gradebookFilter).toBe('quiz');
      expect(useTeacherStore.getState().gradebookSearchQuery).toBe('test');
      
      // Clear filters
      store.clearFilters();
      
      // Verify filters are cleared
      const state = useTeacherStore.getState();
      expect(state.gradebookFilter).toBe('all');
      expect(state.gradebookSearchQuery).toBe('');
      expect(state.assignmentFilter).toBe('all');
      expect(state.studentSearchQuery).toBe('');
      expect(state.showIEPOnly).toBe(false);
    });

    it('should not affect non-filter state when clearing', () => {
      const store = useTeacherStore.getState();
      
      // Set state that should persist
      store.setActiveTab('attendance');
      store.setSelectedClass('class-1');
      
      // Clear filters
      store.clearFilters();
      
      // Verify non-filter state persists
      expect(useTeacherStore.getState().activeTab).toBe('attendance');
      expect(useTeacherStore.getState().selectedClassId).toBe('class-1');
    });
  });

  describe('Partial Persistence', () => {
    it('should persist only selected fields', () => {
      const store = useTeacherStore.getState();
      
      // Set values that should be persisted
      store.setSelectedClass('class-1');
      store.setAttendanceView('list');
      
      // The persist middleware should only persist selectedClassId and attendanceView
      const stored = localStorage.getItem('sis-teacher-storage');
      expect(stored).toBeTruthy();
      
      if (stored) {
        const parsed = JSON.parse(stored);
        expect(parsed.state.selectedClassId).toBe('class-1');
        expect(parsed.state.attendanceView).toBe('list');
        // These should not be persisted
        expect(parsed.state.activeTab).toBeUndefined();
        expect(parsed.state.gradebookFilter).toBeUndefined();
      }
    });
  });
});
