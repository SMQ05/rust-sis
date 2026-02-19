import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { TeacherClass, Student, Assignment } from '../hooks/useTeacherData';

interface TeacherState {
    // Selected Class
    selectedClassId: string | null;
    selectedClass: TeacherClass | null;
    setSelectedClass: (classId: string | null, classData?: TeacherClass) => void;

    // UI State
    activeTab: 'dashboard' | 'attendance' | 'gradebook' | 'assignments' | 'students' | 'messages';
    setActiveTab: (tab: TeacherState['activeTab']) => void;

    // Attendance State
    attendanceView: 'grid' | 'list';
    setAttendanceView: (view: 'grid' | 'list') => void;
    attendanceDate: string;
    setAttendanceDate: (date: string) => void;

    // Gradebook State
    gradebookFilter: 'all' | 'homework' | 'quiz' | 'test' | 'project' | 'lab' | 'participation';
    setGradebookFilter: (filter: TeacherState['gradebookFilter']) => void;
    gradebookSearchQuery: string;
    setGradebookSearchQuery: (query: string) => void;

    // Assignment State
    assignmentFilter: 'all' | 'draft' | 'published' | 'closed';
    setAssignmentFilter: (filter: TeacherState['assignmentFilter']) => void;
    selectedAssignment: Assignment | null;
    setSelectedAssignment: (assignment: Assignment | null) => void;

    // Student Roster State
    studentSearchQuery: string;
    setStudentSearchQuery: (query: string) => void;
    selectedStudent: Student | null;
    setSelectedStudent: (student: Student | null) => void;
    showIEPOnly: boolean;
    setShowIEPOnly: (show: boolean) => void;

    // Modal States
    isAssignmentModalOpen: boolean;
    setAssignmentModalOpen: (open: boolean) => void;
    isBehaviorModalOpen: boolean;
    setBehaviorModalOpen: (open: boolean) => void;
    isConferenceModalOpen: boolean;
    setConferenceModalOpen: (open: boolean) => void;
    isAnnouncementModalOpen: boolean;
    setAnnouncementModalOpen: (open: boolean) => void;

    // Clear all filters
    clearFilters: () => void;
}

const getTodayDate = () => new Date().toISOString().split('T')[0];

export const useTeacherStore = create<TeacherState>()(
    persist(
        (set) => ({
            // Selected Class
            selectedClassId: null,
            selectedClass: null,
            setSelectedClass: (classId, classData) => 
                set({ selectedClassId: classId, selectedClass: classData || null }),

            // UI State
            activeTab: 'dashboard',
            setActiveTab: (tab) => set({ activeTab: tab }),

            // Attendance State
            attendanceView: 'grid',
            setAttendanceView: (view) => set({ attendanceView: view }),
            attendanceDate: getTodayDate(),
            setAttendanceDate: (date) => set({ attendanceDate: date }),

            // Gradebook State
            gradebookFilter: 'all',
            setGradebookFilter: (filter) => set({ gradebookFilter: filter }),
            gradebookSearchQuery: '',
            setGradebookSearchQuery: (query) => set({ gradebookSearchQuery: query }),

            // Assignment State
            assignmentFilter: 'all',
            setAssignmentFilter: (filter) => set({ assignmentFilter: filter }),
            selectedAssignment: null,
            setSelectedAssignment: (assignment) => set({ selectedAssignment: assignment }),

            // Student Roster State
            studentSearchQuery: '',
            setStudentSearchQuery: (query) => set({ studentSearchQuery: query }),
            selectedStudent: null,
            setSelectedStudent: (student) => set({ selectedStudent: student }),
            showIEPOnly: false,
            setShowIEPOnly: (show) => set({ showIEPOnly: show }),

            // Modal States
            isAssignmentModalOpen: false,
            setAssignmentModalOpen: (open) => set({ isAssignmentModalOpen: open }),
            isBehaviorModalOpen: false,
            setBehaviorModalOpen: (open) => set({ isBehaviorModalOpen: open }),
            isConferenceModalOpen: false,
            setConferenceModalOpen: (open) => set({ isConferenceModalOpen: open }),
            isAnnouncementModalOpen: false,
            setAnnouncementModalOpen: (open) => set({ isAnnouncementModalOpen: open }),

            // Clear all filters
            clearFilters: () => set({
                gradebookFilter: 'all',
                gradebookSearchQuery: '',
                assignmentFilter: 'all',
                studentSearchQuery: '',
                showIEPOnly: false,
            }),
        }),
        {
            name: 'sis-teacher-storage',
            partialize: (state) => ({
                selectedClassId: state.selectedClassId,
                attendanceView: state.attendanceView,
            }),
        }
    )
);
