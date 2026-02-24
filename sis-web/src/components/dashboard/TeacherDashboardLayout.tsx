import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import {
    Menu,
    X,
    Search,
    Bell,
    LogOut,
    Moon,
    Sun,
    Home,
    BookOpen,
    CheckSquare,
    Calendar,
    MessageSquare,
    FileText,
    Settings,
    Plus
} from 'lucide-react';
import { clsx } from 'clsx';

export default function TeacherDashboardLayout() {
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();

    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [isDark, setIsDark] = useState(true);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const navItems = [
        { label: 'My Workspace', icon: Home, path: '/teacher-hub/dashboard' },
        { label: 'Classes & Roster', icon: BookOpen, path: '/teacher-hub/classes' },
        { label: 'Gradebook & Grading', icon: CheckSquare, path: '/teacher-hub/gradebook' },
        { label: 'Schedule & Meetings', icon: Calendar, path: '/teacher-hub/schedule' },
        { label: 'Communications', icon: MessageSquare, path: '/teacher-hub/messages' },
        { label: 'Resource Drive', icon: FileText, path: '/teacher-hub/resources' },
        { label: 'Settings', icon: Settings, path: '/teacher-hub/settings' },
    ];

    const currentPath = location.pathname;

    return (
        <div className={clsx(
            "flex h-screen w-full transition-colors duration-200 overflow-hidden font-sans",
            isDark ? "bg-[#0d1117] text-gray-100" : "bg-gray-50 text-gray-900"
        )}>
            {/* Left Sidebar */}
            <aside
                className={clsx(
                    "fixed inset-y-0 left-0 z-50 flex flex-col transition-all duration-300 ease-in-out border-r",
                    isDark ? "bg-[#161b22] border-gray-800" : "bg-white border-gray-200",
                    isSidebarOpen ? "w-[260px] translate-x-0" : "-translate-x-full lg:w-[260px] lg:translate-x-0 lg:hidden"
                )}
            >
                {/* Logo Area */}
                <div className="flex items-center h-16 px-4 border-b shrink-0" style={{ borderColor: isDark ? '#30363d' : '#e5e7eb' }}>
                    <div className="flex items-center justify-center w-8 h-8 mr-3 text-white bg-indigo-600 rounded-lg shrink-0 box-shadow-glow">
                        <span className="font-bold">ED</span>
                    </div>
                    <span className="text-sm font-bold tracking-wide">Educator Portal</span>
                    <button
                        onClick={() => setIsSidebarOpen(false)}
                        className="p-1 ml-auto text-gray-400 rounded-md lg:hidden hover:bg-gray-800 hover:text-white"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Nav Links */}
                <div className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentPath.includes(item.path);
                        return (
                            <button
                                key={item.label}
                                onClick={() => {
                                    navigate(item.path);
                                    if (window.innerWidth < 1024) setIsSidebarOpen(false);
                                }}
                                className={clsx(
                                    "flex items-center w-full px-3 py-2.5 text-sm font-medium transition-all rounded-lg",
                                    isActive
                                        ? (isDark ? "bg-indigo-500/10 text-indigo-400" : "bg-indigo-50 text-indigo-600")
                                        : (isDark ? "text-gray-400 hover:text-gray-100 hover:bg-[#21262d]" : "text-gray-600 hover:bg-gray-100")
                                )}
                            >
                                <Icon className={clsx("w-5 h-5 mr-3", isActive ? "text-indigo-500" : "text-gray-400")} />
                                {item.label}
                            </button>
                        );
                    })}
                </div>

                <div className="p-4 border-t" style={{ borderColor: isDark ? '#30363d' : '#e5e7eb' }}>
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 flex items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-white font-bold text-sm ring-2 ring-transparent group-hover:ring-indigo-500 transition-all cursor-pointer">
                            {user?.name?.charAt(0) || 'T'}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-gray-200 truncate">{user?.name || 'Mr. Anderson'}</p>
                            <p className="text-xs text-indigo-400 truncate">Senior Faculty</p>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Mobile Sidebar Overlay */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* Main Content Area */}
            <div className={clsx(
                "flex flex-col flex-1 min-w-0 transition-all duration-300",
                isSidebarOpen ? "lg:pl-[260px]" : "pl-0 lg:pl-0"
            )}>
                {/* Top Navbar */}
                <header className={clsx(
                    "flex items-center justify-between h-16 px-4 md:px-6 border-b shrink-0 sticky top-0 z-30 transition-colors backdrop-blur-md",
                    isDark ? "bg-[#161b22]/90 border-gray-800" : "bg-white/90 border-gray-200"
                )}>
                    <div className="flex items-center gap-4 flex-1">
                        <button
                            onClick={() => setIsSidebarOpen(true)}
                            className={clsx("p-1.5 rounded-md lg:hidden", isDark ? "text-gray-400 hover:bg-[#21262d]" : "text-gray-600 hover:bg-gray-100")}
                        >
                            <Menu className="w-6 h-6" />
                        </button>

                        {/* Global Search */}
                        <div className="relative hidden w-full max-w-md md:flex">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                            <input
                                type="text"
                                placeholder="Search students, assignments, or files [⌘K]"
                                className={clsx(
                                    "w-full h-9 pl-10 pr-4 text-sm rounded-full focus:outline-none focus:ring-1 focus:ring-indigo-500 border transition-colors",
                                    isDark ? "bg-[#0d1117] border-gray-700 text-gray-200 placeholder-gray-500 focus:bg-[#161b22]" : "bg-gray-100 border-gray-200 text-gray-900 placeholder-gray-400"
                                )}
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-2 md:gap-4 pl-4 ml-auto">
                        <button className="hidden sm:flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full px-4 py-1.5 text-sm shadow-lg shadow-indigo-900/20 transition-colors font-medium">
                            <Plus size={16} />
                            Quick Add
                        </button>

                        <button
                            onClick={() => setIsDark(!isDark)}
                            className={clsx("p-2 rounded-full transition-colors", isDark ? "text-gray-400 hover:bg-gray-800 hover:text-yellow-400" : "text-gray-500 hover:bg-gray-100 hover:text-indigo-600")}
                        >
                            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                        </button>

                        <button className={clsx("relative p-2 rounded-full transition-colors", isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100")}>
                            <Bell className="w-5 h-5" />
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-[currentColor]"></span>
                        </button>

                        <div className="w-px h-6 bg-gray-700 hidden md:block mx-1" style={{ backgroundColor: isDark ? '#30363d' : '#e5e7eb' }}></div>

                        <button onClick={handleLogout} className={clsx("p-2 rounded-full hidden md:block transition-colors", isDark ? "text-gray-400 hover:bg-gray-800 hover:text-red-400" : "text-gray-500 hover:bg-gray-100 hover:text-red-500")}>
                            <LogOut className="w-5 h-5" />
                        </button>
                    </div>
                </header>

                {/* Page Content */}
                <main className="flex-1 overflow-y-auto w-full">
                    <div className="p-4 md:p-6 lg:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
}
