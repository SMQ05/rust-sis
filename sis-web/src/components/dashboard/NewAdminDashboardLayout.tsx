import React, { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useRBAC } from '../../hooks/useRBAC';
import {
    Menu,
    X,
    Search,
    Bell,
    Plus,
    ChevronDown,
    LayoutDashboard,
    Users,
    Briefcase,
    BookOpen,
    UserPlus,
    DollarSign,
    CalendarCheck,
    Activity,
    Bus,
    FileText,
    MessageSquare,
    CheckSquare,
    Settings,
    MoreHorizontal,
    LogOut,
    HelpCircle,
    Globe,
    Sun,
    Moon
} from 'lucide-react';

const SIDEBAR_ITEMS = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, route: '/school-overview' },
    { id: 'students', label: 'Students', icon: Users, route: '/school-overview/students' },
    { id: 'staff', label: 'Staff & Users', icon: Briefcase, route: '/school-overview/users' },
    { id: 'academics', label: 'Academics', icon: BookOpen, route: '/school-overview/classes' },
    { id: 'admissions', label: 'Admissions & Enrollment', icon: UserPlus, route: '/school-overview/admissions' },
    { id: 'finance', label: 'Finance Overview', icon: DollarSign, route: '/school-overview/fees' },
    { id: 'attendance', label: 'Attendance & Behavior', icon: CalendarCheck, route: '/school-overview/attendance' },
    { id: 'health', label: 'Health & Wellness', icon: Activity, route: '/school-overview/health' },
    { id: 'transport', label: 'Transport & Library', icon: Bus, route: '/school-overview/library' },
    { divider: true, id: 'd1' },
    { id: 'reports', label: 'Reports & Analytics', icon: FileText, route: '/school-overview/reports' },
    { id: 'communications', label: 'Communications', icon: MessageSquare, route: '/school-overview/announcements' },
    { id: 'approvals', label: 'Approvals & Workflows', icon: CheckSquare, route: '/school-overview/approvals', badge: 7, highlight: true },
    { divider: true, id: 'd2' },
    { id: 'settings', label: 'Settings & Config', icon: Settings, route: '/school-overview/settings' },
    { id: 'specialized', label: 'Specialized Dashboards', icon: MoreHorizontal, route: '/school-overview/specialized' },
];

export default function NewAdminDashboardLayout() {
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [isDark, setIsDark] = useState(true); // default dark as requested
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const isActive = (route: string) => {
        if (route === '/school-overview') return location.pathname === '/school-overview';
        return location.pathname.startsWith(route);
    };

    return (
        <div className={`flex h-screen w-full overflow-hidden ${isDark ? 'dark bg-[#0e1217] text-gray-100' : 'bg-gray-50 text-gray-900'} font-sans`}>
            {/* LEFT SIDEBAR - 280px */}
            <aside className={`transition-all duration-300 ease-in-out shrink-0 ${sidebarOpen ? 'w-[280px]' : 'w-0 sm:w-[72px]'} flex flex-col border-r ${isDark ? 'border-gray-800 bg-[#141920]' : 'border-gray-200 bg-white'}`}>
                {/* Branding Area */}
                <div className="h-16 flex items-center px-4 border-b border-transparent shrink-0 overflow-hidden relative">
                    <div className="flex items-center gap-3 min-w-max">
                        <div className={`h-8 w-8 rounded bg-blue-600 flex items-center justify-center text-white font-bold shrink-0`}>
                            SA
                        </div>
                        <div className={`flex flex-col transition-opacity duration-200 ${sidebarOpen ? 'opacity-100' : 'opacity-0'}`}>
                            <span className="text-sm font-semibold leading-tight">Springfield Academy</span>
                            <span className="text-xs text-gray-500 line-clamp-1">Main Campus</span>
                        </div>
                    </div>
                </div>

                {/* Nav Items */}
                <div className="flex-1 overflow-y-auto py-4 px-3 flex flex-col gap-1 custom-scrollbar">
                    {SIDEBAR_ITEMS.map((item) => {
                        if (item.divider) {
                            return <div key={item.id} className={`h-px my-2 ${isDark ? 'bg-gray-800' : 'bg-gray-200'}`} />;
                        }
                        const active = isActive(item.route || '');
                        const Icon = item.icon as any;
                        return (
                            <button
                                key={item.id}
                                onClick={() => item.route && navigate(item.route)}
                                className={`group flex items-center w-full rounded-md px-2 py-2 text-sm font-medium transition-colors ${active
                                        ? isDark ? 'bg-blue-600/10 text-blue-400' : 'bg-blue-50 text-blue-700'
                                        : isDark ? 'text-gray-400 hover:bg-gray-800 hover:text-gray-100' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                                    }`}
                                title={item.label}
                            >
                                <div className="shrink-0 flex items-center justify-center w-6">
                                    <Icon className={`h-4 w-4 ${item.highlight && !active ? 'text-blue-500' : ''}`} />
                                </div>
                                <div className={`ml-3 whitespace-nowrap overflow-hidden text-ellipsis flex-1 text-left transition-opacity duration-200 ${sidebarOpen ? 'opacity-100' : 'opacity-0'}`}>
                                    {item.label}
                                </div>
                                {item.badge && sidebarOpen && (
                                    <span className={`ml-auto shrink-0 inline-flex items-center justify-center px-2 py-0.5 text-xs font-semibold rounded-full ${isDark ? 'bg-blue-600 text-white' : 'bg-blue-600 text-white'}`}>
                                        {item.badge}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Bottom Profile/Settings */}
                <div className={`p-4 border-t ${isDark ? 'border-gray-800' : 'border-gray-200'} shrink-0`}>
                    <div className="flex items-center gap-3 overflow-hidden cursor-pointer" onClick={handleLogout}>
                        <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 shrink-0 flex items-center justify-center text-white text-xs font-medium">
                            {user?.name?.charAt(0) || 'A'}
                        </div>
                        <div className={`flex flex-col flex-1 overflow-hidden transition-opacity duration-200 ${sidebarOpen ? 'opacity-100' : 'opacity-0'}`}>
                            <span className="text-sm font-medium truncate">{user?.name || 'Administrator'}</span>
                            <span className="text-xs text-gray-500 truncate">{user?.role?.replace('_', ' ') || 'Institute Owner'}</span>
                        </div>
                        {sidebarOpen && <LogOut className="h-4 w-4 text-gray-500 hover:text-red-500 shrink-0" />}
                    </div>
                </div>
            </aside>

            {/* MAIN CONTENT AREA */}
            <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
                {/* TOP NAVBAR - 64px */}
                <header className={`h-16 shrink-0 flex items-center justify-between px-4 sm:px-6 lg:px-8 border-b ${isDark ? 'bg-[#141920]/80 border-gray-800 backdrop-blur-md' : 'bg-white/80 border-gray-200 backdrop-blur-md'} z-10`}>
                    <div className="flex items-center gap-4 flex-1">
                        <button
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            className={`p-2 rounded-md ${isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}
                        >
                            <Menu className="h-5 w-5" />
                        </button>

                        {/* AI Global Search */}
                        <div className="relative w-full max-w-md hidden sm:block">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Search className="h-4 w-4 text-gray-500" />
                            </div>
                            <input
                                type="text"
                                placeholder="Find student John, generate report..."
                                className={`w-full pl-10 pr-4 py-1.5 rounded-full text-sm outline-none transition-all ${isDark
                                        ? 'bg-gray-800/50 border border-gray-700 focus:border-blue-500 focus:bg-gray-800 text-white placeholder-gray-500'
                                        : 'bg-gray-100 border border-transparent focus:border-blue-500 focus:bg-white text-gray-900 placeholder-gray-500'
                                    }`}
                            />
                            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${isDark ? 'bg-gray-700 text-gray-400' : 'bg-gray-200 text-gray-500'}`}>⌘K</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-1 sm:gap-3 flex-1">
                        <button className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${isDark ? 'bg-blue-600/10 text-blue-400 hover:bg-blue-600/20' : 'bg-blue-50 text-blue-600 hover:bg-blue-100'}`}>
                            <Plus className="h-4 w-4" />
                            <span>Quick Action</span>
                        </button>

                        <button onClick={() => setIsDark(!isDark)} className={`p-2 rounded-full ${isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}>
                            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                        </button>

                        <button className={`p-2 rounded-full ${isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}>
                            <Globe className="h-4 w-4" />
                        </button>

                        <div className="relative">
                            <button className={`p-2 rounded-full ${isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}>
                                <Bell className="h-4 w-4" />
                                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 border-2 border-white dark:border-[#141920]"></span>
                            </button>
                        </div>

                        <button className={`p-2 rounded-full hidden sm:block ${isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}>
                            <HelpCircle className="h-4 w-4" />
                        </button>
                    </div>
                </header>

                {/* Scrollable Main Content */}
                <main className={`flex-1 overflow-auto custom-scrollbar relative ${isDark ? 'bg-[#0e1217]' : 'bg-gray-50'}`}>
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
