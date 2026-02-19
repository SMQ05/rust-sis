import { http, HttpResponse } from 'msw';
import {
  mockTeacherClasses,
  mockStudents,
  mockAssignments,
  mockGradebookData,
  mockAttendanceSession,
  mockBehaviorIncidents,
  mockSubmissions,
  mockDashboardStats,
  mockMessages,
  mockConferences,
  mockStudentAssignments,
  mockStudentGrades,
  mockStudentSchedule,
  mockStudentAttendance,
  mockParentChildren,
  mockChildProgress,
  mockInvoices,
  mockPayments,
  mockAdminUsers,
  mockAdminClasses,
  mockDailyStats,
  mockAnnouncements,
} from './data';

const API_URL = 'http://localhost:8080/api/v1';

export const handlers = [
  // ==================== Auth ====================
  http.post(`${API_URL}/auth/login`, async ({ request }) => {
    const body = await request.json() as { email: string; password: string };
    
    if (body.email === 'teacher@test.com' && body.password === 'password') {
      return HttpResponse.json({
        token: 'mock-teacher-token',
        user: {
          id: 'teacher-1',
          email: 'teacher@test.com',
          role: 'teacher',
          name: 'John Teacher',
          tenantId: 'school-1',
        },
      });
    }
    
    if (body.email === 'student@test.com' && body.password === 'password') {
      return HttpResponse.json({
        token: 'mock-student-token',
        user: {
          id: 'student-1',
          email: 'student@test.com',
          role: 'student',
          name: 'Jane Student',
          tenantId: 'school-1',
        },
      });
    }
    
    if (body.email === 'parent@test.com' && body.password === 'password') {
      return HttpResponse.json({
        token: 'mock-parent-token',
        user: {
          id: 'parent-1',
          email: 'parent@test.com',
          role: 'parent',
          name: 'Bob Parent',
          tenantId: 'school-1',
        },
      });
    }
    
    if (body.email === 'admin@test.com' && body.password === 'password') {
      return HttpResponse.json({
        token: 'mock-admin-token',
        user: {
          id: 'admin-1',
          email: 'admin@test.com',
          role: 'admin',
          name: 'Admin User',
          tenantId: 'school-1',
        },
      });
    }
    
    if (body.email === 'owner@test.com' && body.password === 'password') {
      return HttpResponse.json({
        token: 'mock-owner-token',
        user: {
          id: 'owner-1',
          email: 'owner@test.com',
          role: 'institute_owner',
          name: 'Institute Owner',
          tenantId: 'school-1',
        },
      });
    }
    
    return HttpResponse.json(
      { error: 'invalid_credentials', message: 'Invalid email or password' },
      { status: 401 }
    );
  }),

  http.post(`${API_URL}/auth/logout`, () => {
    return HttpResponse.json({ success: true });
  }),

  http.get(`${API_URL}/auth/me`, ({ request }) => {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader) {
      return HttpResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    return HttpResponse.json({
      id: 'teacher-1',
      email: 'teacher@test.com',
      role: 'teacher',
      name: 'John Teacher',
      tenantId: 'school-1',
    });
  }),

  // ==================== Teacher Routes ====================
  http.get(`${API_URL}/teacher/classes`, () => {
    return HttpResponse.json(mockTeacherClasses);
  }),

  http.get(`${API_URL}/teacher/classes/:classId/students`, ({ params }) => {
    return HttpResponse.json(mockStudents);
  }),

  http.get(`${API_URL}/teacher/classes/:classId/assignments`, () => {
    return HttpResponse.json(mockAssignments);
  }),

  http.get(`${API_URL}/teacher/classes/:classId/gradebook`, () => {
    return HttpResponse.json(mockGradebookData);
  }),

  http.get(`${API_URL}/teacher/classes/:classId/attendance`, ({ request }) => {
    const url = new URL(request.url);
    const date = url.searchParams.get('date');
    return HttpResponse.json({
      ...mockAttendanceSession,
      date: date || mockAttendanceSession.date,
    });
  }),

  http.post(`${API_URL}/teacher/classes/:classId/attendance`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      ...mockAttendanceSession,
      records: body.records,
    });
  }),

  http.get(`${API_URL}/teacher/behavior-incidents`, () => {
    return HttpResponse.json(mockBehaviorIncidents);
  }),

  http.get(`${API_URL}/teacher/submissions`, () => {
    return HttpResponse.json(mockSubmissions);
  }),

  http.get(`${API_URL}/teacher/dashboard-stats`, () => {
    return HttpResponse.json(mockDashboardStats);
  }),

  http.get(`${API_URL}/teacher/messages`, () => {
    return HttpResponse.json(mockMessages);
  }),

  http.get(`${API_URL}/teacher/conferences`, () => {
    return HttpResponse.json(mockConferences);
  }),

  http.post(`${API_URL}/teacher/assignments`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      id: 'new-assignment-id',
      ...body,
      createdAt: new Date().toISOString(),
    });
  }),

  http.patch(`${API_URL}/teacher/assignments/:id`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ ...mockAssignments[0], ...body });
  }),

  http.delete(`${API_URL}/teacher/assignments/:id`, () => {
    return HttpResponse.json({ success: true });
  }),

  http.patch(`${API_URL}/teacher/classes/:classId/grades`, async () => {
    return HttpResponse.json({ success: true });
  }),

  http.post(`${API_URL}/teacher/behavior-incidents`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      id: 'new-incident-id',
      ...body,
      date: new Date().toISOString(),
    });
  }),

  http.patch(`${API_URL}/teacher/submissions/:id/grade`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      ...mockSubmissions[0],
      score: body.score,
      feedback: body.feedback,
      status: 'graded',
    });
  }),

  // ==================== Student Routes ====================
  http.get(`${API_URL}/student/assignments`, () => {
    return HttpResponse.json(mockStudentAssignments);
  }),

  http.get(`${API_URL}/student/grades`, () => {
    return HttpResponse.json(mockStudentGrades);
  }),

  http.get(`${API_URL}/student/schedule`, () => {
    return HttpResponse.json(mockStudentSchedule);
  }),

  http.get(`${API_URL}/student/attendance`, () => {
    return HttpResponse.json(mockStudentAttendance);
  }),

  http.get(`${API_URL}/student/attendance/stats`, () => {
    return HttpResponse.json({
      presentCount: 85,
      absentCount: 5,
      lateCount: 3,
      excusedCount: 2,
      totalDays: 95,
      presentPercentage: 89.5,
    });
  }),

  http.get(`${API_URL}/student/submissions`, () => {
    return HttpResponse.json([]);
  }),

  http.get(`${API_URL}/student/progress`, () => {
    return HttpResponse.json({
      currentGPA: 3.7,
      maxGPA: 4.0,
      totalCredits: 120,
      completedCredits: 85,
      semesterProgress: 75,
      subjectGrades: mockStudentGrades,
      overallTrend: 'up',
      lastUpdated: new Date().toISOString(),
    });
  }),

  http.get(`${API_URL}/student/announcements`, () => {
    return HttpResponse.json(mockAnnouncements);
  }),

  http.post(`${API_URL}/student/submissions`, async () => {
    return HttpResponse.json({
      id: 'new-submission-id',
      status: 'submitted',
      submittedAt: new Date().toISOString(),
    });
  }),

  // ==================== Parent Routes ====================
  http.get(`${API_URL}/parent/children`, () => {
    return HttpResponse.json(mockParentChildren);
  }),

  http.get(`${API_URL}/parent/children/:childId/progress`, () => {
    return HttpResponse.json(mockChildProgress);
  }),

  http.get(`${API_URL}/parent/children/:childId/grades`, () => {
    return HttpResponse.json([
      {
        id: 'grade-1',
        subject: 'Mathematics',
        assessmentName: 'Midterm Exam',
        score: 85,
        maxScore: 100,
        percentage: 85,
        grade: 'B',
        date: '2024-01-15',
        teacherName: 'Mr. Smith',
      },
    ]);
  }),

  http.get(`${API_URL}/parent/children/:childId/attendance`, () => {
    return HttpResponse.json(mockStudentAttendance);
  }),

  http.get(`${API_URL}/parent/ledger`, () => {
    return HttpResponse.json({
      totalOutstanding: 2500,
      totalPaidThisYear: 15000,
      walletBalance: 500,
      paymentPlanActive: false,
    });
  }),

  http.get(`${API_URL}/parent/invoices`, () => {
    return HttpResponse.json(mockInvoices);
  }),

  http.get(`${API_URL}/parent/invoices/:id`, () => {
    return HttpResponse.json(mockInvoices[0]);
  }),

  http.get(`${API_URL}/parent/payment-methods`, () => {
    return HttpResponse.json([
      {
        id: 'pm-1',
        type: 'card',
        name: 'Visa ending in 4242',
        last4: '4242',
        isDefault: true,
      },
    ]);
  }),

  http.get(`${API_URL}/parent/payments`, () => {
    return HttpResponse.json(mockPayments);
  }),

  http.post(`${API_URL}/parent/payments`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      id: 'new-payment-id',
      ...body,
      date: new Date().toISOString(),
      status: 'completed',
      receiptNumber: 'RCP-001',
    });
  }),

  http.post(`${API_URL}/parent/children/:childId/attendance/excuse`, async () => {
    return HttpResponse.json({ success: true });
  }),

  // ==================== Admin Routes ====================
  http.get(`${API_URL}/admin/users`, () => {
    return HttpResponse.json(mockAdminUsers);
  }),

  http.post(`${API_URL}/admin/users`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      id: 'new-user-id',
      ...body,
      createdAt: new Date().toISOString(),
      status: 'active',
    });
  }),

  http.patch(`${API_URL}/admin/users/:id`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ ...mockAdminUsers[0], ...body });
  }),

  http.delete(`${API_URL}/admin/users/:id`, () => {
    return HttpResponse.json({ success: true });
  }),

  http.get(`${API_URL}/admin/classes`, () => {
    return HttpResponse.json(mockAdminClasses);
  }),

  http.post(`${API_URL}/admin/classes`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      id: 'new-class-id',
      ...body,
      enrolledStudents: 0,
      academicYear: '2024-2025',
    });
  }),

  http.get(`${API_URL}/admin/operations/daily-stats`, () => {
    return HttpResponse.json(mockDailyStats);
  }),

  http.get(`${API_URL}/admin/attendance/summary`, () => {
    return HttpResponse.json({
      present: 450,
      absent: 25,
      late: 15,
      excused: 10,
      total: 500,
      byClass: [
        { classId: 'class-1', className: 'Grade 10-A', rate: 95 },
        { classId: 'class-2', className: 'Grade 10-B', rate: 92 },
      ],
    });
  }),

  http.get(`${API_URL}/admin/fees/pending`, () => {
    return HttpResponse.json(mockInvoices.filter(i => i.status !== 'paid'));
  }),

  http.get(`${API_URL}/admin/fees/overdue`, () => {
    return HttpResponse.json(mockInvoices.filter(i => i.status === 'overdue'));
  }),

  http.get(`${API_URL}/admin/announcements`, () => {
    return HttpResponse.json(mockAnnouncements);
  }),

  http.post(`${API_URL}/admin/announcements`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      id: 'new-announcement-id',
      ...body,
      publishedAt: new Date().toISOString(),
      publishedBy: 'admin-1',
      readCount: 0,
    });
  }),

  http.get(`${API_URL}/admin/settings`, () => {
    return HttpResponse.json({
      schoolId: 'school-1',
      schoolName: 'Test School',
      academicYear: '2024-2025',
      startDate: '2024-08-01',
      endDate: '2025-06-30',
      gradingSystem: 'percentage',
      attendanceThreshold: 75,
      lateThresholdMinutes: 15,
      workingDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      periodsPerDay: 8,
      periodDuration: 45,
      breakDuration: 15,
      timezone: 'America/New_York',
      currency: 'USD',
      contactEmail: 'admin@testschool.com',
      contactPhone: '+1-555-123-4567',
    });
  }),

  http.patch(`${API_URL}/admin/settings`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ ...body });
  }),

  // RBAC Test - Forbidden endpoints
  http.post(`${API_URL}/teacher/grades`, ({ request }) => {
    const role = request.headers.get('X-User-Role');
    if (role === 'institute_owner') {
      return HttpResponse.json(
        { error: 'academic_write_forbidden', message: 'Institute Owners cannot modify academic records' },
        { status: 403 }
      );
    }
    return HttpResponse.json({ success: true });
  }),
];
