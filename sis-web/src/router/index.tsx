import React, { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, useParams } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { CircularProgress, Box } from '@mui/material';
import { useMyChildren } from '../hooks/useParentData';

// Layout
import DashboardLayout from '../components/layout/DashboardLayout';

// Login Page
import LoginPage from '../pages/LoginPage';

// Lazy Load Pages

// Dashboards
const TeacherDashboard = lazy(() => import('../pages/dashboards/TeacherDashboard'));
const ParentDashboard = lazy(() => import('../pages/dashboards/ParentDashboard'));
const StudentDashboard = lazy(() => import('../pages/dashboards/StudentDashboard'));
const AdmissionsDashboard = lazy(() => import('../pages/dashboards/AdmissionsDashboard'));
const SchoolOverviewDashboard = lazy(() => import('../pages/dashboards/NewSchoolOverviewDashboard'));
const RegistrarDashboard = lazy(() => import('../pages/dashboards/RegistrarDashboard'));
const BursarDashboard = lazy(() => import('../pages/dashboards/BursarDashboard'));
const ClinicDashboard = lazy(() => import('../pages/dashboards/ClinicDashboard'));
const CounselorDashboard = lazy(() => import('../pages/dashboards/CounselorDashboard'));
const TransportDashboard = lazy(() => import('../pages/dashboards/TransportDashboard'));
const AttendanceDashboard = lazy(() => import('../pages/dashboards/AttendanceDashboard'));
const HRDashboard = lazy(() => import('../pages/dashboards/HRDashboard'));
const LibrarianDashboard = lazy(() => import('../pages/dashboards/LibrarianDashboard'));

// School Overview Layout
const AdminDashboardLayout = lazy(() => import('../components/dashboard/NewAdminDashboardLayout'));
const StudentDashboardLayout = lazy(() => import('../components/dashboard/StudentDashboardLayout'));
const ParentDashboardLayout = lazy(() => import('../components/dashboard/ParentDashboardLayout'));
const TeacherDashboardLayout = lazy(() => import('../components/dashboard/TeacherDashboardLayout'));
const RegistrarDashboardLayout = lazy(() => import('../components/dashboard/RegistrarDashboardLayout'));
const BursarDashboardLayout = lazy(() => import('../components/dashboard/BursarDashboardLayout'));
const ClinicDashboardLayout = lazy(() => import('../components/dashboard/ClinicDashboardLayout'));
const CounselorDashboardLayout = lazy(() => import('../components/dashboard/CounselorDashboardLayout'));
const TransportDashboardLayout = lazy(() => import('../components/dashboard/TransportDashboardLayout'));
const AttendanceDashboardLayout = lazy(() => import('../components/dashboard/AttendanceDashboardLayout'));
const HRDashboardLayout = lazy(() => import('../components/dashboard/HRDashboardLayout'));
const LibrarianDashboardLayout = lazy(() => import('../components/dashboard/LibrarianDashboardLayout'));

// Institute Owner Components
const SchoolManagement = lazy(() => import('../components/institute/SchoolManagement'));
const UserDelegation = lazy(() => import('../components/institute/UserDelegation'));
const ApprovalQueue = lazy(() => import('../components/institute/ApprovalQueue'));
const SubscriptionManager = lazy(() => import('../components/institute/SubscriptionManager'));
const FeatureToggleManager = lazy(() => import('../components/institute/FeatureToggle'));
const AnalyticsOverview = lazy(() => import('../components/institute/AnalyticsOverview'));

// Admin Components
const UserManagement = lazy(() => import('../components/admin/UserManagement'));
const ClassManagement = lazy(() => import('../components/admin/ClassManagement'));
const ScheduleManagement = lazy(() => import('../components/admin/ScheduleManagement'));
const AnnouncementManager = lazy(() => import('../components/admin/AnnouncementManager'));
const ReportGenerator = lazy(() => import('../components/admin/ReportGenerator'));
const SettingsPanel = lazy(() => import('../components/admin/SettingsPanel'));
const AdminFinanceOverview = lazy(() => import('../components/admin/AdminFinanceOverview'));
const HealthWellness = lazy(() => import('../components/admin/HealthWellness'));

// Parent Dashboard Components
const ChildProgress = lazy(() => import('../components/parent/ChildProgress'));
const FeesSection = lazy(() => import('../components/parent/FeesSection'));
const AttendanceMonitor = lazy(() => import('../components/parent/AttendanceMonitor'));
const ParentCommunication = lazy(() => import('../components/parent/ParentCommunication'));
const BehaviorView = lazy(() => import('../components/parent/BehaviorView'));
const EnrollmentSection = lazy(() => import('../components/parent/EnrollmentSection'));

// Student Dashboard Components
const AssignmentsSection = lazy(() => import('../components/student/AssignmentsSection'));
const GradesSection = lazy(() => import('../components/student/GradesSection'));
const ScheduleView = lazy(() => import('../components/student/ScheduleView'));
const AttendanceView = lazy(() => import('../components/student/AttendanceView'));
const ResourcesSection = lazy(() => import('../components/student/ResourcesSection'));
const StudentMessages = lazy(() => import('../components/student/StudentMessages'));

// Library Components
const CatalogSearch = lazy(() => import('../components/library/CatalogSearch'));
const BookDetails = lazy(() => import('../components/library/BookDetails'));
const MyLoans = lazy(() => import('../components/library/MyLoans'));

// Resource Booking Components
const ResourceCalendar = lazy(() => import('../components/resources/ResourceCalendar'));
const BookingForm = lazy(() => import('../components/resources/BookingForm'));
const MyBookings = lazy(() => import('../components/resources/MyBookings'));
const ResourceAdmin = lazy(() => import('../components/resources/ResourceAdmin'));

// Role Guard Component
const RoleGuard = ({ allowedRoles, children }: { allowedRoles: string[], children: React.ReactNode }) => {
    const { user, isAuthenticated } = useAuthStore();

    if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
    if (!allowedRoles.includes(user.role)) {
        return <Navigate to="/unauthorized" replace />;
    }

    return <>{children}</>;
};

const Loading = () => (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
    </Box>
);

// Layout Components
const InstituteLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    return (
        <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
            <Suspense fallback={<Loading />}>{children}</Suspense>
        </Box>
    );
};

const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    return (
        <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
            <Suspense fallback={<Loading />}>{children}</Suspense>
        </Box>
    );
};

const StudentLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    return (
        <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
            <Suspense fallback={<Loading />}>{children}</Suspense>
        </Box>
    );
};

// Wrapper components that handle data loading for child-specific routes
const ChildProgressWrapper: React.FC = () => {
    const { data: children, isLoading } = useMyChildren();
    const { child_id } = useParams<{ child_id: string }>();

    const [selectedChildId, setSelectedChildId] = React.useState(child_id || '');

    React.useEffect(() => {
        if (child_id) {
            setSelectedChildId(child_id);
        }
    }, [child_id]);

    if (isLoading) return <Loading />;
    if (!children || children.length === 0) return <div>No children found</div>;

    return (
        <ChildProgress
            children={children}
            selectedChildId={selectedChildId || children[0].id}
            onChildChange={setSelectedChildId}
        />
    );
};

const AttendanceMonitorWrapper: React.FC = () => {
    const { data: children, isLoading } = useMyChildren();
    const [selectedChildId, setSelectedChildId] = React.useState('');

    React.useEffect(() => {
        if (children && children.length > 0 && !selectedChildId) {
            setSelectedChildId(children[0].id);
        }
    }, [children, selectedChildId]);

    if (isLoading) return <Loading />;
    if (!children || children.length === 0) return <div>No children found</div>;

    return (
        <AttendanceMonitor
            children={children}
            selectedChildId={selectedChildId}
            onChildChange={setSelectedChildId}
        />
    );
};

const BehaviorViewWrapper: React.FC = () => {
    const { data: children, isLoading } = useMyChildren();
    const [selectedChildId, setSelectedChildId] = React.useState('');

    React.useEffect(() => {
        if (children && children.length > 0 && !selectedChildId) {
            setSelectedChildId(children[0].id);
        }
    }, [children, selectedChildId]);

    if (isLoading) return <Loading />;
    if (!children || children.length === 0) return <div>No children found</div>;

    return (
        <BehaviorView
            children={children}
            selectedChildId={selectedChildId}
            onChildChange={setSelectedChildId}
        />
    );
};

const ParentCommunicationWrapper: React.FC = () => {
    const { data: children, isLoading } = useMyChildren();

    if (isLoading) return <Loading />;
    if (!children || children.length === 0) return <div>No children found</div>;

    return (
        <ParentCommunication children={children} />
    );
};

const EnrollmentSectionWrapper: React.FC = () => {
    const { data: children, isLoading } = useMyChildren();

    if (isLoading) return <Loading />;
    if (!children || children.length === 0) return <div>No children found</div>;

    return (
        <EnrollmentSection children={children} />
    );
};

export const router = createBrowserRouter([
    {
        path: '/',
        element: <DashboardLayout />,
        children: [
            {
                index: true,
                element: <Navigate to="/dashboard" replace />
            },
            {
                path: 'dashboard',
                element: (
                    <Suspense fallback={<Loading />}>
                        <RoleBasedHome />
                    </Suspense>
                )
            },
            // Institute Owner Routes
            {
                path: 'institute',
                element: (
                    <RoleGuard allowedRoles={['institute_owner', 'campus_head']}>
                        <InstituteLayout>
                            <Outlet />
                        </InstituteLayout>
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/school-overview" replace />,
                    },
                    {
                        path: 'schools',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <SchoolManagement />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'users',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <UserDelegation />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'approvals',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <ApprovalQueue />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'subscription',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <SubscriptionManager />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'features',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <FeatureToggleManager />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'analytics',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <AnalyticsOverview />
                            </Suspense>
                        ),
                    },
                ],
            },
            // Admin Routes
            {
                path: 'admin',
                element: (
                    <RoleGuard allowedRoles={['admin']}>
                        <AdminLayout>
                            <Outlet />
                        </AdminLayout>
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/school-overview" replace />,
                    },
                    {
                        path: 'users',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <UserManagement />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'classes',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <ClassManagement />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'schedule',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <ScheduleManagement />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'announcements',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <AnnouncementManager />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'reports',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <ReportGenerator />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'settings',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <SettingsPanel />
                            </Suspense>
                        ),
                    },
                ],
            },
            // Admissions Routes
            {
                path: 'admissions',
                element: (
                    <RoleGuard allowedRoles={['admin', 'institute_owner', 'registrar']}>
                        <Suspense fallback={<Loading />}>
                            <AdmissionsDashboard />
                        </Suspense>
                    </RoleGuard>
                ),
            },
            // Teacher specific routes
            {
                path: 'teacher-hub',
                element: (
                    <RoleGuard allowedRoles={['teacher']}>
                        <TeacherDashboardLayout />
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/teacher-hub/dashboard" replace />,
                    },
                    {
                        path: 'dashboard',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <TeacherDashboard />
                            </Suspense>
                        ),
                    },
                ],
            },
            // Registrar specific routes
            {
                path: 'registrar-hub',
                element: (
                    <RoleGuard allowedRoles={['registrar', 'admin', 'institute_owner']}>
                        <RegistrarDashboardLayout />
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/registrar-hub/dashboard" replace />,
                    },
                    {
                        path: 'dashboard',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <RegistrarDashboard />
                            </Suspense>
                        ),
                    },
                ],
            },
            // Bursar & Finance routes
            {
                path: 'finance-hub',
                element: (
                    <RoleGuard allowedRoles={['bursar', 'admin', 'institute_owner']}>
                        <BursarDashboardLayout />
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/finance-hub/dashboard" replace />,
                    },
                    {
                        path: 'dashboard',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <BursarDashboard />
                            </Suspense>
                        ),
                    },
                ],
            },
            // Clinic & Health Officer routes
            {
                path: 'clinic-hub',
                element: (
                    <RoleGuard allowedRoles={['clinic_officer', 'admin', 'institute_owner']}>
                        <ClinicDashboardLayout />
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/clinic-hub/dashboard" replace />,
                    },
                    {
                        path: 'dashboard',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <ClinicDashboard />
                            </Suspense>
                        ),
                    },
                ],
            },
            // Counselor & Special Ed Coordinator routes
            {
                path: 'counselor-hub',
                element: (
                    <RoleGuard allowedRoles={['counselor', 'special_ed_coordinator', 'admin', 'institute_owner']}>
                        <CounselorDashboardLayout />
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/counselor-hub/dashboard" replace />,
                    },
                    {
                        path: 'dashboard',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <CounselorDashboard />
                            </Suspense>
                        ),
                    },
                ],
            },
            // Transport & Fleet Manager routes
            {
                path: 'transport-hub',
                element: (
                    <RoleGuard allowedRoles={['transport_manager', 'admin', 'institute_owner']}>
                        <TransportDashboardLayout />
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/transport-hub/dashboard" replace />,
                    },
                    {
                        path: 'dashboard',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <TransportDashboard />
                            </Suspense>
                        ),
                    },
                ],
            },
            // HR & Staff Manager routes
            {
                path: 'hr-hub',
                element: (
                    <RoleGuard allowedRoles={['hr_manager', 'admin', 'institute_owner']}>
                        <HRDashboardLayout />
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/hr-hub/dashboard" replace />,
                    },
                    {
                        path: 'dashboard',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <HRDashboard />
                            </Suspense>
                        ),
                    },
                ],
            },
            // Attendance Clerk routes
            {
                path: 'attendance-hub',
                element: (
                    <RoleGuard allowedRoles={['attendance_clerk', 'admin', 'institute_owner']}>
                        <AttendanceDashboardLayout />
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/attendance-hub/dashboard" replace />,
                    },
                    {
                        path: 'dashboard',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <AttendanceDashboard />
                            </Suspense>
                        ),
                    },
                ],
            },
            // Librarian routes
            {
                path: 'library-hub',
                element: (
                    <RoleGuard allowedRoles={['librarian', 'admin', 'institute_owner']}>
                        <LibrarianDashboardLayout />
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/library-hub/dashboard" replace />,
                    },
                    {
                        path: 'dashboard',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <LibrarianDashboard />
                            </Suspense>
                        ),
                    },
                ],
            },
            // Student Dashboard Routes
            {
                path: 'student-hub',
                element: (
                    <RoleGuard allowedRoles={['student']}>
                        <StudentDashboardLayout />
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/student-hub/dashboard" replace />,
                    },
                    {
                        path: 'dashboard',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <StudentDashboard />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'assignments',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <AssignmentsSection />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'grades',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <GradesSection />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'schedule',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <ScheduleView />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'attendance',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <AttendanceView />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'resources',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <ResourcesSection />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'messages',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <StudentMessages />
                            </Suspense>
                        ),
                    },
                ],
            },
            // Parent Dashboard Routes
            {
                path: 'parent-hub',
                element: (
                    <RoleGuard allowedRoles={['parent']}>
                        <ParentDashboardLayout />
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/parent-hub/dashboard" replace />,
                    },
                    {
                        path: 'dashboard',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <ParentDashboard />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'children/:child_id/progress',
                        element: <ChildProgressWrapper />,
                    },
                    {
                        path: 'fees',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <FeesSection />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'attendance',
                        element: <AttendanceMonitorWrapper />,
                    },
                    {
                        path: 'behavior',
                        element: <BehaviorViewWrapper />,
                    },
                    {
                        path: 'messages',
                        element: <ParentCommunicationWrapper />,
                    },
                    {
                        path: 'conferences',
                        element: <ParentCommunicationWrapper />,
                    },
                    {
                        path: 'enrollment',
                        element: <EnrollmentSectionWrapper />,
                    },
                ],
            },
            // Library Routes
            {
                path: 'library',
                element: (
                    <RoleGuard allowedRoles={['student', 'teacher', 'parent', 'admin', 'institute_owner', 'librarian']}>
                        <StudentLayout>
                            <Outlet />
                        </StudentLayout>
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/library/catalog" replace />,
                    },
                    {
                        path: 'catalog',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <CatalogSearch />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'catalog/:id',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <BookDetails itemId={window.location.pathname.split('/').pop() || ''} />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'my-loans',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <MyLoans patronId="current" />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'admin',
                        element: (
                            <RoleGuard allowedRoles={['admin', 'institute_owner', 'librarian']}>
                                <Suspense fallback={<Loading />}>
                                    <LibrarianDashboard />
                                </Suspense>
                            </RoleGuard>
                        ),
                    },
                ],
            },
            // Resource Booking Routes
            {
                path: 'resources',
                element: (
                    <RoleGuard allowedRoles={['student', 'teacher', 'parent', 'admin', 'institute_owner']}>
                        <StudentLayout>
                            <Outlet />
                        </StudentLayout>
                    </RoleGuard>
                ),
                children: [
                    {
                        index: true,
                        element: <Navigate to="/resources/calendar" replace />,
                    },
                    {
                        path: 'calendar',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <ResourceCalendar />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'book',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <BookingForm />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'my-bookings',
                        element: (
                            <Suspense fallback={<Loading />}>
                                <MyBookings />
                            </Suspense>
                        ),
                    },
                    {
                        path: 'admin',
                        element: (
                            <RoleGuard allowedRoles={['admin', 'institute_owner']}>
                                <Suspense fallback={<Loading />}>
                                    <ResourceAdmin />
                                </Suspense>
                            </RoleGuard>
                        ),
                    },
                ],
            },
        ],
    },
    // Attendance Clerk routes
    {
        path: 'attendance-hub',
        element: (
            <RoleGuard allowedRoles={['attendance_officer', 'admin', 'institute_owner']}>
                <AttendanceDashboardLayout />
            </RoleGuard>
        ),
        children: [
            {
                index: true,
                element: <Navigate to="/attendance-hub/dashboard" replace />,
            },
            {
                path: 'dashboard',
                element: (
                    <Suspense fallback={<Loading />}>
                        <AttendanceDashboard />
                    </Suspense>
                ),
            },
        ],
    },
    {
        path: '/login',
        element: <LoginPage />
    },
    // School Overview Dashboard (Principal Command Center)
    {
        path: '/school-overview',
        element: (
            <RoleGuard allowedRoles={['institute_owner', 'admin', 'campus_head']}>
                <Suspense fallback={<Loading />}>
                    <AdminDashboardLayout />
                </Suspense>
            </RoleGuard>
        ),
        children: [
            {
                index: true,
                element: (
                    <Suspense fallback={<Loading />}>
                        <SchoolOverviewDashboard />
                    </Suspense>
                ),
            },
            // Student management (filtered to students)
            {
                path: 'students',
                element: <Suspense fallback={<Loading />}><UserManagement defaultRole="student" /></Suspense>,
            },
            {
                path: 'users',
                element: <Suspense fallback={<Loading />}><UserManagement /></Suspense>,
            },
            // Academics — Class management
            {
                path: 'classes',
                element: <Suspense fallback={<Loading />}><ClassManagement /></Suspense>,
            },
            // Admissions
            {
                path: 'admissions',
                element: <Suspense fallback={<Loading />}><AdmissionsDashboard /></Suspense>,
            },
            // Finance / Fees
            {
                path: 'fees',
                element: <Suspense fallback={<Loading />}><AdminFinanceOverview /></Suspense>,
            },
            // Attendance
            {
                path: 'attendance',
                element: <Suspense fallback={<Loading />}><ScheduleManagement /></Suspense>,
            },
            // Health & Wellness
            {
                path: 'health',
                element: <Suspense fallback={<Loading />}><HealthWellness /></Suspense>,
            },
            // Library
            {
                path: 'library',
                element: <Suspense fallback={<Loading />}><LibrarianDashboard /></Suspense>,
            },
            // Reports
            {
                path: 'reports',
                element: <Suspense fallback={<Loading />}><ReportGenerator /></Suspense>,
            },
            // Communications / Announcements
            {
                path: 'announcements',
                element: <Suspense fallback={<Loading />}><AnnouncementManager /></Suspense>,
            },
            // Approvals
            {
                path: 'approvals',
                element: <Suspense fallback={<Loading />}><ApprovalQueue /></Suspense>,
            },
            // Settings
            {
                path: 'settings',
                element: <Suspense fallback={<Loading />}><SettingsPanel /></Suspense>,
            },
            // Specialized dashboards (placeholder)
            {
                path: 'specialized',
                element: <Suspense fallback={<Loading />}><AnalyticsOverview /></Suspense>,
            },
            // Schedule
            {
                path: 'schedule',
                element: <Suspense fallback={<Loading />}><ScheduleManagement /></Suspense>,
            },
        ],
    },
    {
        path: '/unauthorized',
        element: <div>Unauthorized Access</div>
    }
]);

function RoleBasedHome() {
    const { user } = useAuthStore();
    if (!user) return <Navigate to="/login" />;

    switch (user.role as string) {
        case 'institute_owner': return <Navigate to="/school-overview" />;
        case 'admin': return <Navigate to="/school-overview" />;
        case 'teacher': return <Navigate to="/teacher" />;
        case 'student': return <Navigate to="/student/dashboard" />;
        case 'parent': return <Navigate to="/parent/dashboard" />;
        case 'registrar': return <Navigate to="/school-overview/admissions" />;
        case 'counselor': return <Navigate to="/counselor-hub/dashboard" />;
        case 'special_ed_coordinator': return <Navigate to="/counselor-hub/dashboard" />;
        case 'clinic_officer': return <Navigate to="/clinic-hub/dashboard" />;
        case 'bursar': return <Navigate to="/finance-hub/dashboard" />;
        case 'transport_manager': return <Navigate to="/transport-hub/dashboard" />;
        case 'attendance_officer': return <Navigate to="/attendance-hub/dashboard" />;
        case 'hr_manager': return <Navigate to="/hr-hub/dashboard" />;
        case 'attendance_clerk': return <Navigate to="/attendance-hub/dashboard" />;
        case 'librarian': return <Navigate to="/library-hub/dashboard" />;
        default: return <div>Welcome {user.name}</div>;
    }
}
