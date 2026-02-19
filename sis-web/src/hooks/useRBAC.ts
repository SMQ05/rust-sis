import { useAuthStore } from '../stores/authStore';

// Permission matrix mapping (frontend mirror of backend)
// This should be kept in sync with Casbin policies
const PERMISSION_MATRIX: Record<string, any> = {
    institute_owner: {
        academic: { read: true, write: false, delete: false },
        attendance: { read: true, write: false },
        users: { read: true, write: true, delete: 'request_workflow' }, // Soft delete workflow
        finance: { read: true, write: true },
        notifications: { read: true, write: true },
        approvals: { read: true, write: true },
    },
    campus_head: {
        academic: { read: true, write: false, delete: false },
        attendance: { read: true, write: false },
        users: { read: true, write: true, delete: 'request_workflow' },
        finance: { read: true, write: false },
        notifications: { read: true, write: true },
    },
    teacher: {
        academic: { read: true, write: true, delete: 'own_only' },
        attendance: { read: true, write: 'hardware_or_manual' },
        users: { read: 'enrolled_only', write: false },
        finance: { read: false },
        approvals: { read: false, write: false },
    },
    admin: { // Super Admin / System Admin
        academic: { read: true, write: false }, // Delegate to teachers logic usually
        users: { read: true, write: true, delete: 'request_workflow' },
        finance: { read: true, write: true },
        approvals: { read: true, write: true },
    },
    parent: {
        academic: { read: 'children_only', write: false },
        finance: { read: true, write: true }, // Parents can always access finance (make payments)
        attendance: { read: 'children_only', write: false },
    },
    student: {
        academic: { read: 'own_only', write: false },
        finance: { read: 'own_only', write: 'own_only' },
        attendance: { read: 'own_only', write: false },
        notifications: { read: true, write: false }, // Students can view notifications
    },
};

export const useRBAC = () => {
    const { user } = useAuthStore();

    const can = (resource: string, action: string, context?: any) => {
        if (!user) return false;

        const permissions = PERMISSION_MATRIX[user.role];
        if (!permissions) return false;

        const resourcePerms = permissions[resource];
        if (!resourcePerms) return false;

        const allowed = resourcePerms[action];

        // Boolean permissions
        if (typeof allowed === 'boolean') return allowed;

        // String-based contextual permissions
        switch (allowed) {
            case 'own_only':
                return context?.userId === user.id; // context must have userId
            case 'children_only':
                return context?.parentId === user.id; // context must have parentId
            case 'enrolled_only':
                return context?.teacherId === user.id; // context must have teacherId
            case 'request_only':
            case 'request_workflow':
                return true; // UI should show "Request Delete" instead of "Delete"
            case 'hardware_or_manual':
                return true; // UI allows both, backend validates hardware
            default:
                return false;
        }
    };

    const isReadOnlyAcademic = () => {
        return user?.role === 'institute_owner' || user?.role === 'campus_head';
    };

    return { can, isReadOnlyAcademic, role: user?.role };
};
