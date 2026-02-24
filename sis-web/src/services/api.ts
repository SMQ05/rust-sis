import axios, { AxiosError } from 'axios';
import { useAuthStore } from '../stores/authStore';

// Extract tenant from subdomain (school1.localhost:5173 or school1.sis-platform.com)
const getTenantSubdomain = () => {
    const host = window.location.hostname;
    const parts = host.split('.');
    // Check if localhost or ip
    if (host.includes('localhost') || parts.length === 1) {
        if (parts.length > 1 && parts[0] !== 'localhost') return parts[0];
        return 'demo'; // Default for dev/demo if no subdomain
    }
    return parts.length > 2 ? parts[0] : 'demo';
};

export const apiClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1',
    timeout: 5000,
    headers: {
        'Content-Type': 'application/json',
    },
});

console.log("Axios API Client Initialized with Base URL:", apiClient.defaults.baseURL);

// Request interceptor: Inject JWT + Tenant context
apiClient.interceptors.request.use((config) => {
    const { token, user } = useAuthStore.getState();

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    // Critical: Send tenant context for backend routing
    config.headers['X-Tenant-Subdomain'] = getTenantSubdomain();

    if (user?.id) {
        config.headers['X-User-ID'] = user.id;
        config.headers['X-User-Role'] = user.role;
    }

    return config;
});

// Response interceptor: Handle 403 RBAC denials and 401 Unauthorized
apiClient.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
        if (error.response?.status === 401) {
            useAuthStore.getState().logout();
            window.location.href = '/login';
        }

        if (error.response?.status === 403) {
            const data = error.response.data as any;

            // Specific handling for academic data protection
            if (data?.error === 'academic_write_forbidden') {
                alert('Institute Owners cannot modify academic records. This action requires Teacher privileges.');
            } else if (data?.error === 'unauthorized') {
                // Optional: Redirect to unauthorized page or show toast
                console.error("Unauthorized access attempt");
            }
        }

        // Handle offline detection (future integration with SyncManager)
        if (!navigator.onLine) {
            console.warn("Offline detected. Request failed:", error.config?.url);
            // Future: queueOfflineRequest(error.config);
        }

        return Promise.reject(error);
    }
);
