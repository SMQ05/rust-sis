import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import {
    Menu,
    X,
    Search,
    Bell,
    CreditCard,
    LogOut,
    Moon,
    Sun,
    Home,
    Users,
    TrendingUp,
    Calendar,
    MessageSquare,
    Activity,
    Settings,
    Globe
} from 'lucide-react';
import { clsx } from 'clsx';

const ParentDashboardLayout = () => {
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();

    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [isDarkMode, setIsDarkMode] = useState(true); // Default dark theme for 2026 aesthetics

    const toggleSidebar = () => setSidebarOpen(!sidebarOpen);
    const toggleTheme = () => setIsDarkMode(!isDarkMode);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const navigationLinks = [
        { name: 'Family Home', path: '/parent-hub', icon: Home },
        { name: 'My Children', path: '/parent-hub/children', icon: Users },
        { name: 'Academic Progress', path: '/parent-hub/progress', icon: TrendingUp },
        { name: 'Attendance & Health', path: '/parent-hub/health', icon: Activity },
        { name: 'Payments & Fees', path: '/parent-hub/payments', icon: CreditCard },
        { name: 'Calendar & Events', path: '/parent-hub/calendar', icon: Calendar },
        { name: 'Messages', path: '/parent-hub/messages', icon: MessageSquare },
        { name: 'Settings', path: '/parent-hub/settings', icon: Settings },
    ];

    return (
        <div className={clsx("min-h-screen flex flex-col font-sans transition-colors duration-300", isDarkMode ? "bg-[#0d1117] text-gray-100" : "bg-gray-50 text-gray-900")}>

            {/* Top Navbar */}
            <header className={clsx(
                "h-16 flex items-center justify-between px-4 lg:px-6 sticky top-0 z-40 border-b backdrop-blur-md",
                isDarkMode ? "bg-[#161b22]/90 border-gray-800" : "bg-white/90 border-gray-200"
            )}>
                <div className="flex items-center gap-4 border-r pr-4 border-gray-700">
                    <button onClick={toggleSidebar} className="p-2 hover:bg-gray-800 rounded-md transition-colors lg:hidden">
                        {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
                    </button>
                    <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/parent-hub')}>
                        <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold">
                            FH
                        </div>
                        <span className="font-bold text-lg hidden sm:block tracking-tight text-indigo-400">Family Hub</span>
                    </div>
                </div>

                <div className="flex-1 max-w-2xl px-4 lg:px-8 hidden md:block">
                    <div className="relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-400 transition-colors" size={18} />
                        <input
                            type="text"
                            placeholder="Find Aisha's math grade, or check payments..."
                            className={clsx(
                                "w-full pl-10 pr-4 py-2 rounded-full border focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all",
                                isDarkMode ? "bg-[#0d1117] border-gray-700 focus:border-indigo-500 text-gray-200" : "bg-gray-100 border-gray-300 focus:border-indigo-500 text-gray-900"
                            )}
                        />
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                            <kbd className="hidden lg:inline-flex items-center gap-1 px-1.5 font-mono text-[10px] font-medium text-gray-400 border border-gray-700 rounded bg-[#161b22]">⌘K</kbd>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3 lg:gap-5 pl-4 ml-auto">
                    {/* Quick Pay CTA */}
                    <button className="hidden sm:flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full px-4 py-1.5 text-sm shadow-lg shadow-emerald-900/20 transition-colors">
                        <CreditCard size={16} />
                        <span className="font-medium">Quick Pay</span>
                    </button>

                    <button className="relative p-2 hover:bg-gray-800 rounded-full transition-colors">
                        <Bell size={20} className={isDarkMode ? "text-gray-300" : "text-gray-600"} />
                        <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-[#161b22]"></span>
                    </button>

                    <button title="Language Switch" className="p-2 hover:bg-gray-800 rounded-full transition-colors hidden sm:block">
                        <Globe size={20} className={isDarkMode ? "text-gray-300" : "text-gray-600"} />
                    </button>

                    <button onClick={toggleTheme} className="p-2 hover:bg-gray-800 rounded-full transition-colors">
                        {isDarkMode ? <Sun size={20} className="text-gray-300" /> : <Moon size={20} className="text-gray-600" />}
                    </button>

                    <div className="h-8 w-px bg-gray-700 hidden lg:block mx-2"></div>

                    <div className="flex items-center gap-3">
                        <div className="text-right hidden lg:block">
                            <p className="text-sm font-medium leading-none">{user?.name || 'Parent'}</p>
                            <p className="text-xs text-gray-400 mt-1">Khan Family Sponsor</p>
                        </div>
                        <div className="h-9 w-9 rounded-full bg-indigo-900 text-indigo-200 border border-gray-700 flex items-center justify-center font-bold text-sm cursor-pointer hover:ring-2 hover:ring-indigo-500 transition-all">
                            {user?.name?.charAt(0) || 'P'}
                        </div>
                    </div>
                </div>
            </header>

            <div className="flex flex-1 overflow-hidden">
                {/* Left Sidebar */}
                <aside
                    className={clsx(
                        "fixed lg:static inset-y-0 left-0 z-30 w-[260px] transform transition-transform duration-300 ease-in-out border-r shrink-0 flex flex-col",
                        isDarkMode ? "bg-[#161b22] border-gray-800" : "bg-white border-gray-200",
                        sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0 lg:w-[80px]",
                        "lg:mt-0 mt-16"
                    )}
                >
                    <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1.5 custom-scrollbar">
                        {navigationLinks.map((link) => {
                            const Icon = link.icon;
                            const isActive = location.pathname === link.path;
                            return (
                                <button
                                    key={link.name}
                                    onClick={() => navigate(link.path)}
                                    title={!sidebarOpen ? link.name : undefined}
                                    className={clsx(
                                        "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group relative",
                                        isActive
                                            ? (isDarkMode ? "bg-indigo-500/10 text-indigo-400 font-medium" : "bg-indigo-50 text-indigo-600 font-medium")
                                            : (isDarkMode ? "text-gray-400 hover:bg-gray-800 hover:text-gray-200" : "text-gray-600 hover:bg-gray-100 font-medium")
                                    )}
                                >
                                    <Icon size={18} className={clsx("shrink-0", isActive && "text-indigo-500")} />
                                    <span className={clsx("truncate", !sidebarOpen && "lg:hidden")}>{link.name}</span>
                                    {isActive && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-indigo-500 rounded-r-full"></div>}
                                </button>
                            );
                        })}
                    </nav>

                    <div className="p-4 border-t border-gray-800">
                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                            <LogOut size={18} />
                            <span className={clsx("font-medium", !sidebarOpen && "lg:hidden")}>Log out</span>
                        </button>
                    </div>
                </aside>

                {/* Mobile Sidebar Overlay */}
                {sidebarOpen && (
                    <div
                        className="fixed inset-0 bg-black/50 z-20 lg:hidden backdrop-blur-sm"
                        onClick={() => setSidebarOpen(false)}
                    />
                )}

                {/* Main Content Area */}
                <main className={clsx(
                    "flex-1 overflow-y-auto w-full transition-all duration-300",
                    isDarkMode ? "bg-[#0d1117]" : "bg-gray-50"
                )}>
                    <div className="p-4 lg:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
};

export default ParentDashboardLayout;
