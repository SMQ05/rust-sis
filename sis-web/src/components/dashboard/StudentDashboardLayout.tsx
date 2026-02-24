import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import {
    Menu,
    X,
    Search,
    Bell,
    Send,
    LogOut,
    HelpCircle,
    Sun,
    Moon,
    Home,
    BookOpen,
    TrendingUp,
    CalendarCheck,
    FileQuestion,
    Library,
    CalendarDays,
    MessageSquare,
    Settings
} from 'lucide-react';
import clsx from 'clsx';

export default function StudentDashboardLayout() {
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();

    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [isDark, setIsDark] = useState(true); // Default to dark mode for evening study as spec'd

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const navItems = [
        { label: 'Home', icon: Home, path: '/student-hub' },
        { label: 'My Classes & Assignments', icon: BookOpen, path: '/student-hub/classes' },
        { label: 'Progress & Grades', icon: TrendingUp, path: '/student-hub/progress' },
        { label: 'Attendance & Calendar', icon: CalendarCheck, path: '/student-hub/attendance' },
        { label: 'MCQs & Exams', icon: FileQuestion, path: '/student-hub/exams' },
        { label: 'Resources & Library', icon: Library, path: '/student-hub/resources' },
        { label: 'Events & Trips', icon: CalendarDays, path: '/student-hub/events' },
        { label: 'Messages', icon: MessageSquare, path: '/student-hub/messages' },
        { label: 'Settings', icon: Settings, path: '/student-hub/settings' },
    ];

    const currentPath = location.pathname;

    return (
        <div className={clsx(
            "flex h-screen w-full transition-colors duration-200",
            isDark ? "bg-[#0e1217] text-gray-100" : "bg-gray-50 text-gray-900"
        )}>
            {/* Sidebar (260px) */}
            <aside
                className={clsx(
                    "fixed inset-y-0 left-0 z-50 flex flex-col transition-all duration-300 ease-in-out border-r",
                    isDark ? "bg-[#161b22] border-gray-800" : "bg-white border-gray-200",
                    isSidebarOpen ? "w-[260px] translate-x-0" : "-translate-x-full lg:w-[260px] lg:translate-x-0 lg:hidden"
                )}
            >
                {/* Logo Area */}
                <div className="flex items-center h-16 px-4 border-b shrink-0" style={{ borderColor: isDark ? '#30363d' : '#e5e7eb' }}>
                    <div className="flex items-center justify-center w-8 h-8 mr-3 text-white bg-indigo-600 rounded-lg shrink-0">
                        <span className="font-bold">LH</span>
                    </div>
                    <span className="text-sm font-semibold tracking-wide">My Learning Hub</span>
                    <button
                        onClick={() => setIsSidebarOpen(false)}
                        className="p-1 ml-auto text-gray-400 rounded-md lg:hidden hover:bg-gray-800 hover:text-white"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Nav Links */}
                <div className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentPath === item.path;
                        return (
                            <button
                                key={item.label}
                                onClick={() => {
                                    navigate(item.path);
                                    if (window.innerWidth < 1024) setIsSidebarOpen(false);
                                }}
                                className={clsx(
                                    "flex items-center w-full px-3 py-2 text-sm font-medium transition-colors rounded-lg",
                                    isActive
                                        ? (isDark ? "bg-indigo-600/10 text-indigo-400" : "bg-indigo-50 text-indigo-600")
                                        : (isDark ? "text-gray-400 hover:text-gray-100 hover:bg-[#21262d]" : "text-gray-600 hover:bg-gray-100")
                                )}
                            >
                                <Icon className={clsx("w-5 h-5 mr-3", isActive ? "text-indigo-500" : "text-gray-400")} />
                                {item.label}
                            </button>
                        );
                    })}
                </div>

                {/* Help */}
                <div className="p-4 border-t" style={{ borderColor: isDark ? '#30363d' : '#e5e7eb' }}>
                    <button className={clsx(
                        "flex items-center w-full px-3 py-2 text-sm font-medium transition-colors rounded-lg",
                        isDark ? "text-gray-400 hover:text-gray-100 hover:bg-[#21262d]" : "text-gray-600 hover:bg-gray-100"
                    )}>
                        <HelpCircle className="w-5 h-5 mr-3" />
                        Help & Support
                    </button>
                </div>
            </aside>

            {/* Main Content Area */}
            <div className={clsx(
                "flex flex-col flex-1 min-w-0 transition-all duration-300",
                isSidebarOpen ? "lg:pl-[260px]" : "pl-0 lg:pl-0"
            )}>
                {/* Top Navbar (64px) */}
                <header className={clsx(
                    "flex items-center justify-between h-16 px-4 md:px-6 border-b shrink-0 sticky top-0 z-40 transition-colors",
                    isDark ? "bg-[#0e1217]/80 backdrop-blur border-gray-800" : "bg-white/80 backdrop-blur border-gray-200"
                )}>
                    <div className="flex items-center flex-1 space-x-4">
                        <button
                            onClick={() => setIsSidebarOpen(true)}
                            className={clsx("p-1.5 rounded-md lg:hidden", isDark ? "text-gray-400 hover:bg-[#21262d]" : "text-gray-600 hover:bg-gray-100")}
                        >
                            <Menu className="w-6 h-6" />
                        </button>

                        {/* Global Search - Spotlight Style */}
                        <div className="relative hidden w-full max-w-md md:flex">
                            <Search className="absolute left-2.5 top-2 h-4 w-4 text-gray-500" />
                            <input
                                type="text"
                                placeholder="Find my Math assignment due this week..."
                                className={clsx(
                                    "w-full h-8 pl-9 pr-4 text-sm rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 border transition-colors",
                                    isDark ? "bg-[#161b22] border-gray-700 text-gray-200 placeholder-gray-500" : "bg-gray-100 border-gray-200 text-gray-900 placeholder-gray-400"
                                )}
                            />
                            <div className="absolute right-2 top-2 flex items-center space-x-1">
                                <span className={clsx("text-[10px] px-1.5 py-0.5 rounded border", isDark ? "border-gray-700 text-gray-500" : "border-gray-300 text-gray-400")}>⌘K</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center space-x-2 md:space-x-4">
                        {/* Theme Toggle */}
                        <button
                            onClick={() => setIsDark(!isDark)}
                            className={clsx("p-2 rounded-full transition-colors", isDark ? "text-gray-400 hover:bg-gray-800 hover:text-yellow-400" : "text-gray-500 hover:bg-gray-100 hover:text-indigo-600")}
                        >
                            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                        </button>

                        {/* Quick Submit */}
                        <button className="hidden md:flex items-center px-3 py-1.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-500/20">
                            <Send className="w-4 h-4 mr-2" />
                            Quick Submit
                        </button>

                        {/* Notifications */}
                        <button className={clsx("relative p-2 rounded-full transition-colors", isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100")}>
                            <Bell className="w-5 h-5" />
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-[currentColor]"></span>
                        </button>

                        <div className="w-px h-6 bg-gray-700 mx-2 hidden md:block" style={{ backgroundColor: isDark ? '#30363d' : '#e5e7eb' }}></div>

                        {/* Avatar / Profile */}
                        <div className="flex items-center space-x-3">
                            <div className="hidden text-right md:block">
                                <p className="text-sm font-medium leading-none">{user ? (user as any).firstName || user.name || 'Aisha' : 'Aisha'} K.</p>
                                <p className={clsx("text-xs mt-1", isDark ? "text-gray-500" : "text-gray-500")}>Grade 10</p>
                            </div>
                            <button className="flex justify-center items-center w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 text-white font-semibold text-sm ring-2 ring-offset-2 ring-transparent hover:ring-indigo-500 transition-all">
                                {user ? ((user as any).firstName?.charAt(0) || user.name?.charAt(0) || 'A') : 'A'}
                            </button>
                            <button onClick={handleLogout} className={clsx("p-2 rounded-full hidden md:block transition-colors", isDark ? "text-gray-400 hover:bg-gray-800 hover:text-red-400" : "text-gray-500 hover:bg-gray-100 hover:text-red-500")}>
                                <LogOut className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </header>

                {/* Page Content */}
                <main className="flex-1 overflow-y-auto">
                    <div className="p-4 md:p-6 lg:p-8">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
}
