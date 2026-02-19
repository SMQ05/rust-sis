import { Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore } from './store/auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Schools from './pages/Schools'
import Users from './pages/Users'
import Approvals from './pages/Approvals'
import Settings from './pages/Settings'
import Leads from './pages/Leads'
import EnrollmentWizard from './pages/EnrollmentWizard'
import IntegrationsSettings from './pages/IntegrationsSettings'
import AdmissionsDashboard from './pages/AdmissionsDashboard'
import ApplicantPortal from './pages/ApplicantPortal'
import AgentPortal from './pages/AgentPortal'
import Forms from './pages/Forms'
import FormBuilder from './pages/FormBuilder'

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
            retry: 1,
        },
    },
})

function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: string[] }) {
    const { isAuthenticated, user } = useAuthStore()

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />
    }

    if (allowedRoles && user && !allowedRoles.includes(user.role)) {
        return <Navigate to="/dashboard" replace />
    }

    return <>{children}</>
}

// Applicant Portal - No auth required, uses magic link
function ApplicantPortalWrapper() {
    return <ApplicantPortal />
}

// Agent Portal - Has its own auth system
function AgentPortalWrapper() {
    return <AgentPortal />
}

export default function App() {
    const { isAuthenticated } = useAuthStore()

    return (
        <QueryClientProvider client={queryClient}>
            <Routes>
                <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" /> : <Login />} />

                {/* Public Applicant Portal Routes */}
                <Route path="/applicant" element={<Navigate to="/applicant/login" replace />} />
                <Route path="/applicant/login" element={<ApplicantPortalWrapper />} />
                <Route path="/applicant/verify/:token" element={<ApplicantPortalWrapper />} />
                <Route path="/applicant/portal" element={<ApplicantPortalWrapper />} />

                {/* Public Agent Portal Routes */}
                <Route path="/agent" element={<Navigate to="/agent/login" replace />} />
                <Route path="/agent/login" element={<AgentPortalWrapper />} />
                <Route path="/agent/register" element={<AgentPortalWrapper />} />
                <Route path="/agent/verify/:token" element={<AgentPortalWrapper />} />
                <Route path="/agent/portal" element={<AgentPortalWrapper />} />

                {/* Legacy route - redirect to new structure */}
                <Route path="/applicant/*" element={<ApplicantPortalWrapper />} />

                <Route path="/" element={
                    <ProtectedRoute>
                        <Layout />
                    </ProtectedRoute>
                }>
                    <Route index element={<Navigate to="/dashboard" replace />} />
                    <Route path="dashboard" element={<Dashboard />} />
                    <Route path="schools" element={<Schools />} />
                    <Route path="users" element={<Users />} />
                    <Route path="leads" element={
                        <ProtectedRoute allowedRoles={['business_owner', 'institute_owner', 'admin']}>
                            <Leads />
                        </ProtectedRoute>
                    } />
                    <Route path="enrollment" element={
                        <ProtectedRoute allowedRoles={['business_owner', 'institute_owner', 'admin']}>
                            <EnrollmentWizard />
                        </ProtectedRoute>
                    } />
                    <Route path="admissions-analytics" element={
                        <ProtectedRoute allowedRoles={['business_owner', 'institute_owner', 'admin']}>
                            <AdmissionsDashboard />
                        </ProtectedRoute>
                    } />
                    <Route path="approvals" element={
                        <ProtectedRoute allowedRoles={['business_owner', 'institute_owner']}>
                            <Approvals />
                        </ProtectedRoute>
                    } />
                    <Route path="integrations" element={
                        <ProtectedRoute allowedRoles={['business_owner', 'institute_owner']}>
                            <IntegrationsSettings />
                        </ProtectedRoute>
                    } />
                    <Route path="forms" element={
                        <ProtectedRoute allowedRoles={['business_owner', 'institute_owner', 'admin']}>
                            <Forms />
                        </ProtectedRoute>
                    } />
                    <Route path="forms/builder" element={
                        <ProtectedRoute allowedRoles={['business_owner', 'institute_owner', 'admin']}>
                            <FormBuilder />
                        </ProtectedRoute>
                    } />
                    <Route path="forms/builder/:id" element={
                        <ProtectedRoute allowedRoles={['business_owner', 'institute_owner', 'admin']}>
                            <FormBuilder />
                        </ProtectedRoute>
                    } />
                    <Route path="settings" element={<Settings />} />
                </Route>
            </Routes>
        </QueryClientProvider>
    )
}
