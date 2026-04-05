// API Client for SIS Backend
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
// SaaS routes are under /api/v1/saas/...
const API_BASE_URL_SAAS = process.env.NEXT_PUBLIC_SAAS_API_URL || "http://localhost:8080/api/v1";

interface ApiError {
  message: string;
  status: number;
}

/**
 * Internal helper to clear all auth cookies and localStorage tokens.
 * Defined early so the 401 interceptor in handleResponse() can use it
 * before the exported clearAllTokens() is defined.
 */
function clearAllTokensInternal() {
  if (typeof document === "undefined") return;
  const allCookies = [
    "sis-admin-token",
    "sis-institute-owner-token",
    "sis-multi-campus-head-token",
    "sis-super-admin-token",
    "sis-teacher-token",
    "sis-student-token",
    "sis-parent-token",
    "sis-bursar-token",
    "sis-nurse-token",
    "sis-registrar-token",
    "sis-counselor-token",
    "sis-transport-token",
    "sis-hr-token",
    "sis-attendance-clerk-token",
    "sis-cafeteria-token",
    "sis-librarian-token",
    "sis-tenant-admin-token",
    "token",
  ];
  for (const name of allCookies) {
    document.cookie = `${name}=; path=/; max-age=0`;
  }
  try {
    localStorage.removeItem("sis-token");
    localStorage.removeItem("token");
  } catch {}
}

/**
 * Flag to prevent multiple concurrent 401 redirects.
 * Once a 401 is detected, we clear tokens and redirect once.
 */
let isRedirectingToLogin = false;

/**
 * Detect which portal the user is currently on based on the URL pathname.
 * Returns the login URL for that portal (e.g. "/institute-owner/login").
 */
function detectLoginUrl(): string {
  if (typeof window === "undefined") return "/login";
  const path = window.location.pathname;
  const portalPrefixes = [
    "admin", "super-admin", "tenant-admin", "institute-owner",
    "multi-campus-head", "student", "parent", "teacher",
    "bursar", "nurse", "registrar", "counselor", "transport",
    "hr", "attendance-clerk", "cafeteria", "librarian",
  ];
  for (const prefix of portalPrefixes) {
    if (path.startsWith(`/${prefix}`)) {
      return `/${prefix}/login`;
    }
  }
  return "/login";
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    // Global 401 interceptor: clear stale tokens and redirect to login
    if (response.status === 401 && typeof window !== "undefined") {
      // Only redirect once even if multiple API calls fail simultaneously
      if (!isRedirectingToLogin) {
        isRedirectingToLogin = true;
        // Clear ALL auth cookies and localStorage
        clearAllTokensInternal();
        try { localStorage.removeItem("sis-user"); } catch {}
        // Redirect to the appropriate login page with session_expired flag
        const loginUrl = detectLoginUrl();
        const redirectUrl = `${loginUrl}?session_expired=1`;
        console.warn(`[API] 401 Unauthorized — session expired. Redirecting to ${redirectUrl}`);
        window.location.href = redirectUrl;
      }
      throw {
        message: "Session expired. Redirecting to login...",
        status: 401,
      } as ApiError;
    }

    const error = await response.json().catch(() => ({}));
    throw {
      message: error.message || error.error || `HTTP ${response.status}: ${response.statusText}`,
      status: response.status,
    } as ApiError;
  }
  // Handle 204 No Content
  if (response.status === 204) {
    return undefined as unknown as T;
  }
  return response.json();
}

/**
 * Get auth token from cookies or localStorage.
 * Checks all known token cookie names used across portals.
 */
function getToken(): string | null {
  if (typeof window === "undefined") return null;

  // Check all portal-specific cookies
  const cookieNames = [
    "sis-admin-token",
    "sis-institute-owner-token",
    "sis-multi-campus-head-token",
    "sis-super-admin-token",
    "sis-teacher-token",
    "sis-student-token",
    "sis-parent-token",
    "sis-bursar-token",
    "sis-nurse-token",
    "sis-registrar-token",
    "sis-counselor-token",
    "sis-transport-token",
    "sis-hr-token",
    "sis-attendance-clerk-token",
    "sis-cafeteria-token",
    "sis-librarian-token",
    "sis-tenant-admin-token",
    "token",
  ];

  const cookieStr = document.cookie;
  for (const name of cookieNames) {
    const match = cookieStr.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
    if (match) return decodeURIComponent(match[1]);
  }

  // Fallback: localStorage
  return (
    localStorage.getItem("sis-token") ||
    localStorage.getItem("token") ||
    null
  );
}

function getAuthHeaders(): HeadersInit {
  const token = getToken();
  return {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
  };
}

// SaaS API client (for super-admin endpoints that don't use /api/v1 prefix)
export const saasApi = {
  get: async <T>(endpoint: string, params?: Record<string, string | number | boolean | undefined>): Promise<T> => {
    let url = `${API_BASE_URL_SAAS}${endpoint}`;
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          searchParams.append(key, String(value));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        url += `?${queryString}`;
      }
    }
    const response = await fetch(url, {
      method: "GET",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return handleResponse<T>(response);
  },

  post: async <T>(endpoint: string, data?: unknown): Promise<T> => {
    const response = await fetch(`${API_BASE_URL_SAAS}${endpoint}`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
    return handleResponse<T>(response);
  },

  put: async <T>(endpoint: string, data?: unknown): Promise<T> => {
    const response = await fetch(`${API_BASE_URL_SAAS}${endpoint}`, {
      method: "PUT",
      headers: getAuthHeaders(),
      credentials: "include",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
    return handleResponse<T>(response);
  },

  patch: async <T>(endpoint: string, data?: unknown): Promise<T> => {
    const response = await fetch(`${API_BASE_URL_SAAS}${endpoint}`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
    return handleResponse<T>(response);
  },

  delete: async <T>(endpoint: string): Promise<T> => {
    const response = await fetch(`${API_BASE_URL_SAAS}${endpoint}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return handleResponse<T>(response);
  },
};

export const api = {
  get: async <T>(endpoint: string, params?: Record<string, string | number | boolean | undefined>): Promise<T> => {
    let url = `${API_BASE_URL}${endpoint}`;
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          searchParams.append(key, String(value));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        url += `?${queryString}`;
      }
    }
    const response = await fetch(url, {
      method: "GET",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return handleResponse<T>(response);
  },

  post: async <T>(endpoint: string, data?: unknown): Promise<T> => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
    return handleResponse<T>(response);
  },

  put: async <T>(endpoint: string, data?: unknown): Promise<T> => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "PUT",
      headers: getAuthHeaders(),
      credentials: "include",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
    return handleResponse<T>(response);
  },

  patch: async <T>(endpoint: string, data?: unknown): Promise<T> => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
    return handleResponse<T>(response);
  },

  delete: async <T>(endpoint: string): Promise<T> => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return handleResponse<T>(response);
  },
};

// ============================================================
// Cookie helpers for portal-specific auth
// ============================================================

export function setPortalToken(role: string, token: string) {
  const cookieMap: Record<string, string> = {
    admin: "sis-admin-token",
    sub_admin: "sis-admin-token",
    institute_owner: "sis-institute-owner-token",
    multi_campus_head: "sis-multi-campus-head-token",
    super_admin: "sis-super-admin-token",
    teacher: "sis-teacher-token",
    student: "sis-student-token",
    parent: "sis-parent-token",
    bursar: "sis-bursar-token",
    nurse: "sis-nurse-token",
    registrar: "sis-registrar-token",
    counselor: "sis-counselor-token",
    transport_manager: "sis-transport-token",
    hr_manager: "sis-hr-token",
    attendance_clerk: "sis-attendance-clerk-token",
    cafeteria_manager: "sis-cafeteria-token",
    librarian: "sis-librarian-token",
    tenant_admin: "sis-tenant-admin-token",
  };
  const cookieName = cookieMap[role] || "sis-token";
  document.cookie = `${cookieName}=${token}; path=/; max-age=86400; samesite=strict`;
}

export function clearPortalToken(role: string) {
  const cookieMap: Record<string, string> = {
    admin: "sis-admin-token",
    sub_admin: "sis-admin-token",
    institute_owner: "sis-institute-owner-token",
    multi_campus_head: "sis-multi-campus-head-token",
    super_admin: "sis-super-admin-token",
    teacher: "sis-teacher-token",
    student: "sis-student-token",
    parent: "sis-parent-token",
    bursar: "sis-bursar-token",
    nurse: "sis-nurse-token",
    registrar: "sis-registrar-token",
    counselor: "sis-counselor-token",
    transport_manager: "sis-transport-token",
    hr_manager: "sis-hr-token",
    attendance_clerk: "sis-attendance-clerk-token",
    cafeteria_manager: "sis-cafeteria-token",
    librarian: "sis-librarian-token",
    tenant_admin: "sis-tenant-admin-token",
  };
  const cookieName = cookieMap[role] || "sis-token";
  document.cookie = `${cookieName}=; path=/; max-age=0`;
}

export function clearAllTokens() {
  clearAllTokensInternal();
}

// ============================================================
// API endpoints
// ============================================================
export const endpoints = {
  // Auth
  auth: {
    me: "/auth/me",
    login: "/auth/login",
    logout: "/auth/logout",
  },

  // Feature Flags Runtime Check (for any authenticated user)
  featureFlagsRuntime: {
    check: "/feature-flags/check",
    status: "/feature-flags/status",
  },

  // SaaS Owner (Super Admin)
  saas: {
    auditLogs: "/saas/audit-logs",
    auditLogDetail: (id: string) => `/saas/audit-logs/${id}`,
    auditSummary: "/saas/audit-logs/summary",
    systemHealth: "/saas/system-health",
    systemMetrics: "/saas/system-health/metrics",
    systemServices: "/saas/system-health/services",
    systemIncidents: "/saas/system-health/incidents",
    dashboardStats: "/saas/dashboard/stats",
    revenueChart: "/saas/dashboard/revenue-chart",
    recentSchools: "/saas/dashboard/recent-schools",
    growthChart: "/saas/dashboard/growth-chart",
    churnMetrics: "/saas/dashboard/churn-metrics",
    tenants: "/saas/schools",
    tenantDetail: (id: string) => `/saas/schools/${id}`,
    tenantSuspend: (id: string) => `/saas/schools/${id}/suspend`,
    tenantActivate: (id: string) => `/saas/schools/${id}/activate`,
    tenantResetPassword: (id: string) => `/saas/schools/${id}/reset-password`,
    tenantSubscription: (id: string) => `/saas/schools/${id}/subscription`,
    plans: "/saas/plans",
    planDetail: (id: string) => `/saas/plans/${id}`,
    users: "/saas/users",
    impersonationLog: "/saas/impersonation-log",
    impersonate: "/saas/schools",
    systemEvents: "/saas/audit-logs",
    settings: "/saas/settings",
    settingsList: "/saas/settings/list",
    settingsBulkUpdate: "/saas/settings/bulk-update",
    settingsByCategory: (category: string) => `/saas/settings/${category}`,
    settingDetail: (category: string, key: string) => `/saas/settings/${category}/${key}`,
    featureFlags: "/saas/feature-flags",
    featureFlagDetail: (id: string) => `/saas/feature-flags/${id}`,
    featureFlagToggle: (id: string) => `/saas/feature-flags/${id}/toggle`,
    schoolFeatureFlags: (schoolId: string) => `/saas/feature-flags/school/${schoolId}`,
    schoolFeatureFlagDetail: (schoolId: string, flagId: string) => `/saas/feature-flags/school/${schoolId}/${flagId}`,
    syncSubscriptionFlags: "/saas/feature-flags/sync-subscription",
    planFeatureFlags: (planId: string) => `/saas/plans/${planId}/feature-flags`,
    planFeatureFlagDetail: (planId: string, flagId: string) => `/saas/plans/${planId}/feature-flags/${flagId}`,
    planToggleFeatured: (planId: string) => `/saas/plans/${planId}/toggle-featured`,
    planModules: (planId: string) => `/saas/plans/${planId}/modules`,
    planModuleDetail: (planId: string, moduleId: string) => `/saas/plans/${planId}/modules/${moduleId}`,

    // Modules (global)
    modules: "/saas/modules",
    moduleDetail: (id: string) => `/saas/modules/${id}`,
    schoolModules: (schoolId: string) => `/saas/schools/${schoolId}/modules`,
    schoolModuleDetail: (schoolId: string, moduleId: string) => `/saas/schools/${schoolId}/modules/${moduleId}`,
    schoolAvailableModules: (schoolId: string) => `/saas/schools/${schoolId}/available-modules`,

    // Billing & Invoicing
    billingInvoices: "/saas/billing/invoices",
    billingInvoiceGenerate: "/saas/billing/invoices/generate",
    billingInvoiceDetail: (invoiceId: string) => `/saas/billing/invoices/${invoiceId}`,
    billingInvoicePayment: (invoiceId: string) => `/saas/billing/invoices/${invoiceId}/payments`,
    billingSummary: "/saas/billing/summary",
    invoiceCreate: "/saas/invoices",
    invoiceUpdate: (id: string) => `/saas/invoices/${id}`,
    invoicePdf: (id: string) => `/saas/invoices/${id}/pdf`,
    invoiceSendEmail: (id: string) => `/saas/invoices/${id}/send-email`,
    taxSettings: "/saas/tax-settings",

    // Payment Transactions
    transactions: "/saas/transactions",
    transactionStats: "/saas/transactions/stats",
    transactionDetail: (id: string) => `/saas/transactions/${id}`,

    // Payment Gateways
    paymentGateways: "/saas/payment-gateways",
    paymentGatewayDetail: (id: string) => `/saas/payment-gateways/${id}`,
    paymentGatewayTest: (id: string) => `/saas/payment-gateways/${id}/test`,
    schoolPaymentGateway: (gatewayId: string, schoolId: string) => `/saas/payment-gateways/${gatewayId}/schools/${schoolId}`,
    schoolGateways: (schoolId: string) => `/saas/schools/${schoolId}/payment-gateways`,

    // Support Tickets
    tickets: "/saas/tickets",
    ticketDetail: (id: string) => `/saas/tickets/${id}`,
    ticketReply: (id: string) => `/saas/tickets/${id}/reply`,
    ticketAssign: (id: string) => `/saas/tickets/${id}/assign`,
    ticketClose: (id: string) => `/saas/tickets/${id}/close`,

    // Email Templates
    emailTemplates: "/saas/email-templates",
    emailTemplateDetail: (id: string) => `/saas/email-templates/${id}`,
    emailTemplatePreview: (id: string) => `/saas/email-templates/${id}/preview`,

    // SMS Templates & Providers
    smsTemplates: "/saas/sms-templates",
    smsTemplateDetail: (id: string) => `/saas/sms-templates/${id}`,
    smsProviders: "/saas/sms-providers",
    smsProviderDetail: (id: string) => `/saas/sms-providers/${id}`,

    // Dashboard (additional)
    recentTickets: "/saas/dashboard/recent-tickets",

    // System
    systemUpdates: "/saas/system/updates",
    systemVersionHistory: "/saas/system/version-history",

    // Communication Integrations
    integrations: "/saas/integrations",
    integrationDetail: (id: string) => `/saas/integrations/${id}`,
    integrationSchools: "/saas/integrations/schools",
    schoolWhatsApp: (schoolId: string) => `/saas/schools/${schoolId}/whatsapp`,
    schoolSms: (schoolId: string) => `/saas/schools/${schoolId}/sms`,
    schoolAi: (schoolId: string) => `/saas/schools/${schoolId}/ai`,
    analytics: {
      enrollment: "/saas/analytics/enrollment",
      attendance: "/saas/analytics/attendance",
      assignments: "/saas/analytics/assignments",
      academic: "/saas/analytics/academic",
    },
  },

  // Parent Portal
  parent: {
    dashboard: "/parent/dashboard",
    profile: "/parent/profile",
    children: "/parent/children",
    attendance: (childId: string) => `/parent/children/${childId}/attendance`,
    grades: (childId: string) => `/parent/children/${childId}/results`,
    childFees: (childId: string) => `/parent/children/${childId}/fees`,
    teachers: (childId: string) => `/parent/teachers`,
    assignments: "/parent/assignments",
    assignmentStats: "/parent/assignments/stats",
    childAssignments: (id: string) => `/parent/children/${id}/assignments`,
    documents: "/parent/documents",
    childDocuments: (id: string) => `/parent/children/${id}/documents`,
    documentTypes: (id: string) => `/parent/children/${id}/documents/types`,
    documentDetail: (id: string) => `/parent/documents/${id}`,
    documentDownload: (id: string) => `/parent/documents/${id}/download`,
    leaveRequests: "/parent/leave-requests",
    leaveRequestDetail: (id: string) => `/parent/leave-requests/${id}`,
    leaveTypes: "/parent/leave-types",
    fees: {
      overview: "/parent/fees",
      history: "/parent/fees/history",
      receipt: (id: string) => `/parent/fees/receipts/${id}`,
      childFees: (id: string) => `/parent/children/${id}/fees`,
      childFeeStats: (id: string) => `/parent/children/${id}/fees/stats`,
    },
    announcements: "/parent/announcements",
    announcementDetail: (id: string) => `/parent/announcements/${id}`,
    markAnnouncementRead: (id: string) => `/parent/announcements/${id}/read`,
    unreadCount: "/parent/announcements/unread-count",
    categories: "/parent/announcements/categories",
    behavior: {
      reports: (id: string) => `/parent/children/${id}/behavior`,
      rewards: (id: string) => `/parent/children/${id}/behavior/rewards`,
      summary: (id: string) => `/parent/children/${id}/behavior/summary`,
      categories: "/parent/behavior/categories",
    },
    messages: {
      teachers: "/parent/teachers",
      threads: "/parent/messages",
      thread: (id: string) => `/parent/messages/${id}`,
      reply: (id: string) => `/parent/messages/${id}/reply`,
      unreadCount: "/parent/messages/unread-count",
    },
    childSyllabus: (id: string) => `/parent/children/${id}/syllabus`,
  },

  // Teacher Portal
  teacher: {
    dashboard: "/teacher/dashboard",
    classes: "/teacher/classes",
    students: (classId: string) => `/teacher/classes/${classId}/students`,
    classStudents: (classId: string) => `/teacher/classes/${classId}/students`,
    classGradebook: (classId: string) => `/teacher/classes/${classId}/gradebook`,
    classGrades: (classId: string) => `/teacher/classes/${classId}/grades`,
    attendance: "/teacher/attendance",
    grades: "/teacher/grades",
    homework: "/teacher/homework",
    schedule: "/teacher/schedule",
  },

  // Student Portal
  student: {
    dashboard: "/student/dashboard",
    profile: "/student/profile",
    digitalId: "/student/digital-id",
    attendance: "/student/attendance",
    attendanceCalendar: "/student/attendance/calendar",
    grades: "/student/grades",
    schedule: "/student/schedule",
    routine: "/student/routine",
    assignments: "/student/assignments",
    fees: "/student/fees",
    payments: "/student/fees/payments",
    exams: {
      schedule: "/student/exams/schedule",
      results: "/student/exams/results",
    },
    leaves: {
      list: "/student/leaves",
      types: "/student/leaves/types",
      detail: (id: string) => `/student/leaves/${id}`,
    },
    documents: "/student/documents",
    notifications: "/student/notifications",
    markNotificationRead: (id: string) => `/student/notifications/${id}/read`,
    reportCard: (examId: string) => `/student/report-card/${examId}/download`,
    syllabus: {
      progress: "/student/syllabus/progress",
    },
    performanceInsights: "/student/performance-insights",
    learningMaterials: "/student/learning-materials",
    learningMaterialDownload: (id: string) => `/student/learning-materials/${id}/download`,
    aiExplainTopic: "/ai/student/explain-topic",
  },

  // Admin Portal
  admin: {
    dashboard: "/admin/dashboard",
    analytics: {
      dashboard: "/admin/analytics/dashboard",
      staffActivity: "/admin/analytics/staff-activity",
      syllabus: "/admin/analytics/syllabus",
      aiUsage: "/admin/analytics/ai-usage",
    },
    students: {
      attendance: "/admin/students/attendance",
      assignments: "/admin/students/assignments",
      syllabusProgress: "/admin/students/syllabus-progress",
      leaveRequests: "/admin/students/leave-requests",
    },
    staff: {
      list: "/admin/staff",
      detail: (id: string) => `/admin/staff/${id}`,
      status: (id: string) => `/admin/staff/${id}/status`,
      timeline: (id: string) => `/admin/staff/${id}/timeline`,
      requestTermination: (id: string) => `/admin/staff/${id}/request-termination`,
      bulkImport: "/admin/staff/bulk-import",
      validateImport: "/admin/staff/bulk-import/validate",
      bulkSuspend: "/admin/staff/bulk-suspend",
    },
    roles: {
      list: "/admin/roles",
      assign: "/admin/roles/assign",
      revoke: "/admin/roles/revoke",
      custom: "/admin/roles/custom",
      requestAssignment: "/admin/roles/request-assignment",
      pendingRequests: "/admin/roles/pending-requests",
      bulkAssign: "/admin/roles/bulk-assign",
    },
    subAdmins: {
      list: "/admin/sub-admins",
      disable: (id: string) => `/admin/sub-admins/${id}/disable`,
    },
    departments: {
      list: "/admin/departments",
      detail: (id: string) => `/admin/departments/${id}`,
    },
    approvals: {
      list: "/admin/approvals",
      submit: "/admin/approvals",
      cancel: (id: string) => `/admin/approvals/${id}`,
    },
    invitations: {
      list: "/admin/invitations",
      create: "/admin/invitations",
      cancel: (id: string) => `/admin/invitations/${id}`,
    },
    notifications: {
      send: "/admin/notifications/send",
      bulkSend: "/admin/notifications/bulk-send",
      preview: "/admin/notifications/preview",
    },
    rateLimits: "/admin/rate-limits",
    reports: {
      staff: "/admin/reports/staff",
      export: "/admin/reports/export",
    },
  },

  // Institute Owner
  instituteOwner: {
    dashboard: "/institute-owner/dashboard",
    approvals: "/institute-owner/approvals",
    approvalDetail: (id: string) => `/institute-owner/approvals/${id}`,
    approveRequest: (id: string) => `/institute-owner/approvals/${id}/approve`,
    rejectRequest: (id: string) => `/institute-owner/approvals/${id}/reject`,
    approvalHistory: "/institute-owner/approvals/history",
    analytics: {
      financial: "/institute-owner/analytics/financial",
      academic: "/institute-owner/analytics/academic",
      staff: "/institute-owner/analytics/staff",
      students: "/institute-owner/analytics/students",
    },
    emergency: {
      status: "/institute-owner/emergency/status",
      freezeFinancial: "/institute-owner/emergency/freeze-financial",
      unfreezeFinancial: "/institute-owner/emergency/unfreeze-financial",
      disableRoleChanges: "/institute-owner/emergency/disable-role-changes",
      enableRoleChanges: "/institute-owner/emergency/enable-role-changes",
      lockExamModifications: "/institute-owner/emergency/lock-exam-modifications",
      unlockExamModifications: "/institute-owner/emergency/unlock-exam-modifications",
      disableNotifications: "/institute-owner/emergency/disable-notifications",
      enableNotifications: "/institute-owner/emergency/enable-notifications",
    },
    policies: "/institute-owner/policies",
    policyDetail: (id: string) => `/institute-owner/policies/${id}`,
    exports: {
      formats: "/institute-owner/exports/formats",
      students: "/institute-owner/exports/students",
      financial: "/institute-owner/exports/financial",
      exams: "/institute-owner/exports/exams",
      staff: "/institute-owner/exports/staff",
      audit: "/institute-owner/exports/audit",
    },
    staff: {
      list: "/admin/staff",
      detail: (id: string) => `/admin/staff/${id}`,
      delete: (id: string) => `/institute-owner/staff/${id}`,
      reinstate: (id: string) => `/institute-owner/staff/${id}/reinstate`,
      override: (id: string) => `/institute-owner/staff/${id}/override`,
    },
    students: {
      list: "/students",
      status: (id: string) => `/institute-owner/students/${id}/status`,
      reinstate: (id: string) => `/institute-owner/students/${id}/reinstate`,
      overrideDisciplinary: (id: string) => `/institute-owner/students/${id}/override-disciplinary`,
    },
    finance: {
      dashboard: "/finance/dashboard",
      categories: "/finance/fee-categories",
      structures: "/finance/fee-structures",
      studentFees: "/finance/student-fees",
      payments: "/finance/payments",
      refunds: "/finance/refunds",
      expenses: "/finance/expenses",
      budgets: "/finance/budgets",
      reports: "/finance/reports",
      approveRefund: (id: string) => `/institute-owner/finance/refunds/${id}/approve`,
      approveDisbursement: "/institute-owner/finance/disbursements",
      approveFeeStructure: "/institute-owner/finance/fee-structure-changes",
      approveScholarship: "/institute-owner/finance/scholarships",
    },
    exams: {
      dashboard: "/exams/dashboard",
      list: "/exams",
      approveStructure: (id: string) => `/institute-owner/exams/${id}/approve-structure`,
      resolveGradeDispute: (id: string) => `/institute-owner/exams/grade-disputes/${id}/resolve`,
      approveCurriculum: "/institute-owner/exams/curriculum-changes",
      approveSchedule: (id: string) => `/institute-owner/exams/${id}/approve-schedule`,
    },
    roles: {
      list: "/admin/roles",
      createCustom: "/admin/roles/custom",
      overrideAssignment: "/institute-owner/roles/override-assignment",
      suspend: "/institute-owner/roles/suspend",
      authorityLevel: (id: string) => `/institute-owner/roles/${id}/authority-level`,
    },
    audit: {
      logs: "/institute-owner/audit/logs",
      export: "/institute-owner/audit/export",
    },
    notifications: {
      broadcast: "/institute-owner/notifications/broadcast",
    },
    departments: {
      list: "/admin/departments",
      detail: (id: string) => `/admin/departments/${id}`,
      merge: "/institute-owner/departments/merge",
      head: (id: string) => `/institute-owner/departments/${id}/head`,
    },
  },

  // Multi-Campus Head
  multiCampus: {
    dashboard: "/multi-campus/dashboard",
    campuses: "/multi-campus/campuses",
    campusDetail: (id: string) => `/multi-campus/campuses/${id}`,
    campusOwners: (id: string) => `/multi-campus/campuses/${id}/owners`,
    assignOwner: (id: string) => `/multi-campus/campuses/${id}/owners`,
    replaceOwner: (id: string, userId: string) => `/multi-campus/campuses/${id}/owners/${userId}`,
    suspendOwner: (id: string, userId: string) => `/multi-campus/campuses/${id}/owners/${userId}/suspend`,
    analytics: {
      performance: "/multi-campus/analytics/performance",
      financial: "/multi-campus/analytics/financial",
    },
    staffOverview: "/multi-campus/staff",
    studentInsights: "/multi-campus/students",
    auditLogs: "/multi-campus/audit-logs",
    notifications: "/multi-campus/notifications",
    policies: "/multi-campus/policies",
    policyDetail: (id: string) => `/multi-campus/policies/${id}`,
    emergencyAlert: "/multi-campus/emergency/alert",
    emergency: {
      alert: "/multi-campus/emergency/alert",
      freezeFinancial: "/multi-campus/emergency/freeze-financial",
      suspendLeadership: "/multi-campus/emergency/suspend-leadership",
      disableRoleChanges: "/multi-campus/emergency/disable-role-changes",
    },
    settings: "/multi-campus/settings",
    transfers: "/multi-campus/transfers",
    admins: "/multi-campus/admins",
  },

  // Finance/Bursar
  finance: {
    dashboard: "/finance/dashboard",
    payments: "/finance/payments",
    studentFees: "/finance/student-fees",
    categories: "/finance/fee-categories",
    expenses: "/finance/expenses",
    budgets: "/finance/budgets",
    reports: "/finance/reports",
    refunds: "/finance/refunds",
  },

  // Teacher/Syllabus
  syllabus: {
    mySyllabus: "/teacher/syllabus",
    classProgress: (id: string) => `/teacher/syllabus/classes/${id}/progress`,
    updateTopicProgress: (id: string) => `/teacher/syllabus/topics/${id}/progress`,
    teachingLogs: "/teacher/teaching-logs",
    teachingLogDetail: (id: string) => `/teacher/teaching-logs/${id}`,
    weeklyReport: "/teacher/teaching-logs/weekly-report",
  },

  // Syllabus Admin
  syllabusAdmin: {
    years: "/admin/syllabus/years",
    yearDetail: (id: string) => `/admin/syllabus/years/${id}`,
    yearComplete: (id: string) => `/admin/syllabus/years/${id}/complete`,
    grades: {
      list: (yearId: string) => `/admin/syllabus/years/${yearId}/grades`,
      create: "/admin/syllabus/grades",
      detail: (id: string) => `/admin/syllabus/grades/${id}`,
    },
    subjects: {
      list: (gradeId: string) => `/admin/syllabus/grades/${gradeId}/subjects`,
      create: "/admin/syllabus/subjects",
      detail: (id: string) => `/admin/syllabus/subjects/${id}`,
      teachers: (id: string) => `/admin/syllabus/subjects/${id}/teachers`,
      assignTeacher: "/admin/syllabus/subjects/assign-teacher",
      removeTeacher: (id: string, teacherId: string) => `/admin/syllabus/subjects/${id}/teachers/${teacherId}`,
    },
    chapters: {
      list: (subjectId: string) => `/admin/syllabus/subjects/${subjectId}/chapters`,
      create: "/admin/syllabus/chapters",
      detail: (id: string) => `/admin/syllabus/chapters/${id}`,
    },
    topics: {
      list: (chapterId: string) => `/admin/syllabus/chapters/${chapterId}/topics`,
      create: "/admin/syllabus/topics",
      detail: (id: string) => `/admin/syllabus/topics/${id}`,
      reorder: "/admin/syllabus/topics/reorder",
    },
    monitoring: {
      overview: "/admin/syllabus/monitoring/overview",
      classes: "/admin/syllabus/monitoring/classes",
      classDetail: (id: string) => `/admin/syllabus/monitoring/classes/${id}`,
      teachers: "/admin/syllabus/monitoring/teachers",
    },
    delays: "/admin/syllabus/delays",
    reports: {
      weekly: "/admin/syllabus/reports/weekly",
      sendWeekly: "/admin/syllabus/reports/weekly/send",
    },
    examAlignment: (examId: string) => `/admin/syllabus/exam-alignment/${examId}`,
  },

  // Tenant Features (for MCH, IO, Admin portals — any tenant-scoped user)
  tenant: {
    features: "/tenant/features",
    checkFeatures: "/tenant/features/check",
  },

  // Billing (MCH + IO portals)
  billing: {
    overview: "/billing/overview",
    myInvoices: "/billing/my-invoices",
  },
};
