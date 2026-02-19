import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface User {
    id: string
    email: string
    first_name: string
    last_name: string
    role: string
    tenant_id: string
    school_id?: string
}

interface AuthState {
    user: User | null
    accessToken: string | null
    expiresAt: Date | null
    isAuthenticated: boolean

    login: (user: User, accessToken: string, expiresAt: Date) => void
    logout: () => void
    hasRole: (roles: string | string[]) => boolean
    canAccess: (resource: string, action: string) => boolean
}

// RBAC permission matrix (mirroring backend)
const permissionMatrix: Record<string, Record<string, string[]>> = {
    grades: {
        create: ['teacher'],
        read: ['business_owner', 'campus_head', 'institute_owner', 'admin', 'teacher', 'parent', 'student'],
        update: ['teacher'],
        delete: ['teacher'],
    },
    assignments: {
        create: ['teacher'],
        read: ['business_owner', 'campus_head', 'institute_owner', 'admin', 'teacher', 'parent', 'student'],
        update: ['teacher', 'student'], // student can update submissions
        delete: ['teacher'],
    },
    attendance: {
        create: ['teacher'],
        read: ['business_owner', 'campus_head', 'institute_owner', 'admin', 'teacher', 'parent', 'student'],
        update: ['teacher'],
        delete: [],
    },
    users: {
        create: ['business_owner', 'campus_head', 'institute_owner', 'admin'],
        read: ['business_owner', 'campus_head', 'institute_owner', 'admin', 'teacher', 'parent', 'student'],
        update: ['business_owner', 'campus_head', 'institute_owner', 'admin'],
        delete: ['business_owner', 'institute_owner'], // via approval
    },
    approvals: {
        read: ['business_owner', 'institute_owner'],
        update: ['institute_owner'],
    },
    schools: {
        create: ['business_owner', 'campus_head'],
        read: ['business_owner', 'campus_head', 'institute_owner', 'admin', 'teacher', 'parent', 'student'],
        update: ['business_owner', 'institute_owner'],
        delete: ['business_owner'],
    },
    notification_config: {
        create: ['business_owner', 'institute_owner'],
        read: ['business_owner', 'institute_owner', 'admin'],
        update: ['business_owner', 'institute_owner'],
        delete: ['business_owner', 'institute_owner'],
    },
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,
            accessToken: null,
            expiresAt: null,
            isAuthenticated: false,

            login: (user, accessToken, expiresAt) => {
                set({
                    user,
                    accessToken,
                    expiresAt,
                    isAuthenticated: true,
                })
            },

            logout: () => {
                set({
                    user: null,
                    accessToken: null,
                    expiresAt: null,
                    isAuthenticated: false,
                })
            },

            hasRole: (roles) => {
                const { user } = get()
                if (!user) return false

                const roleArray = Array.isArray(roles) ? roles : [roles]
                return roleArray.includes(user.role)
            },

            canAccess: (resource, action) => {
                const { user } = get()
                if (!user) return false

                const resourcePerms = permissionMatrix[resource]
                if (!resourcePerms) return false

                const allowedRoles = resourcePerms[action]
                if (!allowedRoles) return false

                return allowedRoles.includes(user.role)
            },
        }),
        {
            name: 'sis-auth',
            partialize: (state) => ({
                user: state.user,
                accessToken: state.accessToken,
                expiresAt: state.expiresAt,
                isAuthenticated: state.isAuthenticated,
            }),
        }
    )
)
