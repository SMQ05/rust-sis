import React from 'react';
import { useAuthStore } from '../../stores/authStore';
import {
    useDashboardKPI,
    usePendingApprovals,
    useFinancialSnapshotData,
} from '../../hooks/useDashboardData';
import {
    Users,
    GraduationCap,
    CheckCircle2,
    AlertTriangle,
    BrainCircuit,
    PieChart as PieChartIcon,
    CalendarDays,
    MoreVertical,
    Activity,
    CreditCard,
    UserPlus,
    Send,
    FileText,
    Calendar,
    Settings,
    CheckSquare,
    ShieldAlert
} from 'lucide-react';
import {
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';

export default function NewSchoolOverviewDashboard() {
    const { user } = useAuthStore();

    // Real data hooks fetching from backend
    const { data: kpiData } = useDashboardKPI();
    const { data: approvalsData } = usePendingApprovals();
    const { data: financialData } = useFinancialSnapshotData();

    const isDark = true; // Use global theme state later, fixed to dark for now per Notion-Dark requirement

    // --- Widget Constants & Colors ---
    const DONUT_COLORS = ['#3b82f6', '#1e293b']; // Paid vs Unpaid

    // Default fallbacks while loading
    const animatedTotalStats = kpiData?.totalStudents || 1248;
    const attendanceRate = kpiData?.todayAttendancePercent || 96.8;
    const feeTarget = 298000;
    const feeCollected = 245000;
    const feePercentage = Math.round((feeCollected / feeTarget) * 100);

    // Mock data for charts
    const financialDonutData = financialData?.donutData || [
        { name: 'Collected', value: feeCollected },
        { name: 'Outstanding', value: feeTarget - feeCollected },
    ];

    const academicData = [
        { subject: 'Math', score: 88, avg: 76 },
        { subject: 'Science', score: 92, avg: 81 },
        { subject: 'English', score: 85, avg: 79 },
        { subject: 'History', score: 89, avg: 82 },
    ];

    const themeClasses = {
        card: isDark ? 'bg-[#1a1f26] border border-gray-800' : 'bg-white border border-gray-200 shadow-sm',
        textPrimary: isDark ? 'text-gray-100' : 'text-gray-900',
        textSecondary: isDark ? 'text-gray-400' : 'text-gray-500',
        hoverBg: isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-50',
    };

    return (
        <div className={`p-6 max-w-[1600px] mx-auto space-y-6 ${isDark ? 'text-gray-100' : 'text-gray-900'}`}>

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-2">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight mb-1">
                        Good morning, {user?.name?.split(' ')[0] || 'Administrator'}
                    </h1>
                    <p className={`${themeClasses.textSecondary} text-sm flex items-center gap-2`}>
                        <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                        <span className="w-1 h-1 rounded-full bg-gray-500"></span>
                        <span>Spring 2026 Term – Day 47</span>
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium text-sm transition-colors shadow-sm shadow-blue-900/20">
                        <CalendarDays className="h-4 w-4" />
                        Manage Term
                    </button>
                </div>
            </div>

            {/* Row 1: KPI Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Students */}
                <div className={`rounded-xl p-5 ${themeClasses.card} flex flex-col justify-between group cursor-pointer transition-all hover:border-blue-500/50`}>
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <p className={`${themeClasses.textSecondary} text-xs font-medium uppercase tracking-wider mb-1`}>Total Students</p>
                            <h3 className="text-3xl font-bold">{animatedTotalStats.toLocaleString()}</h3>
                        </div>
                        <div className={`p-2 rounded-lg ${isDark ? 'bg-blue-950 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                            <Users className="h-5 w-5" />
                        </div>
                    </div>
                    <div className="flex items-center gap-2 mt-auto">
                        <span className="text-xs font-medium text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full">+12 this month</span>
                        <span className={`${themeClasses.textSecondary} text-xs`}>vs last month</span>
                    </div>
                </div>

                {/* Today's Attendance */}
                <div className={`rounded-xl p-5 ${themeClasses.card} flex flex-col justify-between group cursor-pointer transition-all hover:border-emerald-500/50`}>
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <p className={`${themeClasses.textSecondary} text-xs font-medium uppercase tracking-wider mb-1`}>Today's Attendance</p>
                            <h3 className="text-3xl font-bold">{attendanceRate.toFixed(1)}%</h3>
                        </div>
                        <div className={`p-2 rounded-lg ${isDark ? 'bg-emerald-950 text-emerald-400' : 'bg-emerald-50 text-emerald-600'}`}>
                            <CheckCircle2 className="h-5 w-5" />
                        </div>
                    </div>
                    <div className="mt-auto w-full bg-gray-800 rounded-full h-1.5 overflow-hidden">
                        <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${attendanceRate}%` }}></div>
                    </div>
                </div>

                {/* Fee Collection */}
                <div className={`rounded-xl p-5 ${themeClasses.card} flex flex-col justify-between group cursor-pointer transition-all hover:border-amber-500/50`}>
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <p className={`${themeClasses.textSecondary} text-xs font-medium uppercase tracking-wider mb-1`}>Fee Collection</p>
                            <h3 className="text-3xl font-bold">{feePercentage}%</h3>
                        </div>
                        <div className={`p-2 rounded-lg ${isDark ? 'bg-amber-950 text-amber-500' : 'bg-amber-50 text-amber-600'}`}>
                            <CreditCard className="h-5 w-5" />
                        </div>
                    </div>
                    <div className="flex items-center justify-between text-xs mt-auto">
                        <span className={themeClasses.textSecondary}>$245k collected</span>
                        <span className={themeClasses.textSecondary}>Target: $298k</span>
                    </div>
                </div>

                {/* At-Risk Students */}
                <div className={`rounded-xl p-5 ${themeClasses.card} flex flex-col justify-between group cursor-pointer transition-all hover:border-red-500/50`}>
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <p className={`${themeClasses.textSecondary} text-xs font-medium uppercase tracking-wider mb-1 flex items-center gap-1`}><BrainCircuit className="h-3 w-3 text-purple-400" /> At-Risk Students</p>
                            <h3 className="text-3xl font-bold text-red-500">18</h3>
                        </div>
                        <div className={`p-2 rounded-lg ${isDark ? 'bg-red-950 text-red-400' : 'bg-red-50 text-red-600'}`}>
                            <AlertTriangle className="h-5 w-5" />
                        </div>
                    </div>
                    <div className="flex items-center gap-2 mt-auto">
                        <span className="text-xs font-medium text-red-500 bg-red-500/10 px-2 py-0.5 rounded-full">Requires Action</span>
                        <span className={`${themeClasses.textSecondary} text-xs`}>AI Predicted</span>
                    </div>
                </div>
            </div>

            {/* Row 2: Core Overview Widgets */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Approvals (Spans 1 col) */}
                <div className={`rounded-xl flex flex-col ${themeClasses.card} col-span-1`}>
                    <div className="p-5 border-b border-gray-800 flex justify-between items-center">
                        <div className="flex items-center gap-2">
                            <ShieldAlert className="h-5 w-5 text-amber-500" />
                            <h3 className="font-semibold">Pending Approvals</h3>
                            <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">7</span>
                        </div>
                        <button className="text-blue-500 text-sm font-medium hover:text-blue-400 transition-colors">View All</button>
                    </div>
                    <div className="p-2 flex-1 overflow-y-auto max-h-[320px] custom-scrollbar">
                        {(approvalsData && approvalsData.length > 0) ? approvalsData.map((app) => (
                            <div key={app.id} className={`p-3 rounded-lg mb-1 transition-colors ${themeClasses.hoverBg}`}>
                                <div className="flex justify-between items-start mb-2">
                                    <span className={`text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded ${isDark ? 'bg-gray-800 text-gray-300' : 'bg-gray-100 text-gray-600'}`}>{app.type}</span>
                                    <span className={`text-xs ${themeClasses.textSecondary}`}>
                                        {new Date(app.requestedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </div>
                                <p className="text-sm font-medium leading-snug mb-3">{app.description}</p>
                                <div className="flex gap-2">
                                    <button className="flex-1 py-1.5 text-xs font-semibold bg-emerald-600/10 text-emerald-500 hover:bg-emerald-600/20 rounded-md transition-colors">Approve</button>
                                    <button className="flex-1 py-1.5 text-xs font-semibold bg-gray-800 text-gray-300 hover:bg-red-500/10 hover:text-red-400 rounded-md transition-colors">Deny</button>
                                </div>
                            </div>
                        )) : (
                            <div className="p-4 text-center text-gray-500 text-sm">No pending approvals.</div>
                        )}
                    </div>
                </div>

                {/* Financial & Academic Summary (Spans 2 cols) */}
                <div className="col-span-1 lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Financial Snapshot */}
                    <div className={`rounded-xl p-5 ${themeClasses.card} flex flex-col`}>
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="font-semibold flex items-center gap-2">
                                <PieChartIcon className="h-4 w-4 text-blue-500" /> Financial Snapshot
                            </h3>
                            <button className={`${themeClasses.textSecondary} hover:text-white`}><MoreVertical className="h-4 w-4" /></button>
                        </div>
                        <div className="flex-1 flex items-center justify-center relative min-h-[220px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={financialDonutData}
                                        innerRadius={65}
                                        outerRadius={90}
                                        paddingAngle={2}
                                        dataKey="value"
                                        stroke="none"
                                    >
                                        {financialDonutData.map((_, index) => (
                                            <Cell key={`cell-${index}`} fill={DONUT_COLORS[index % DONUT_COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        contentStyle={{ backgroundColor: '#141920', border: '1px solid #1f2937', borderRadius: '8px' }}
                                        itemStyle={{ color: '#fff' }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                <span className="text-2xl font-bold tracking-tight">82%</span>
                                <span className={`text-[10px] uppercase font-bold tracking-widest ${themeClasses.textSecondary}`}>Collected</span>
                            </div>
                        </div>
                        <div className="mt-4 flex justify-between items-center text-sm border-t border-gray-800 pt-4">
                            <div>
                                <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-500"></div> Paid</span>
                                <p className="font-bold ml-4 mt-1">${feeCollected.toLocaleString()}</p>
                            </div>
                            <div className="text-right">
                                <span className="flex items-center gap-2 justify-end text-gray-400">Out <div className="w-2 h-2 rounded-full bg-slate-800"></div></span>
                                <p className="font-bold mr-4 mt-1">${(feeTarget - feeCollected).toLocaleString()}</p>
                            </div>
                        </div>
                    </div>

                    {/* Academic Performance */}
                    <div className={`rounded-xl p-5 ${themeClasses.card} flex flex-col`}>
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-semibold flex items-center gap-2">
                                <Activity className="h-4 w-4 text-emerald-500" /> Academic Performance
                            </h3>
                            <span className="text-xs font-semibold bg-emerald-500/10 text-emerald-500 px-2 py-1 rounded-md">B+ Avg</span>
                        </div>
                        <p className={`text-xs ${themeClasses.textSecondary} mb-6`}>School-wide Mastery Score tracking by subject against historical averages.</p>
                        <div className="flex-1 w-full min-h-[200px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={academicData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                                    <XAxis dataKey="subject" stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
                                    <YAxis stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
                                    <Tooltip
                                        cursor={{ fill: '#1f2937' }}
                                        contentStyle={{ backgroundColor: '#141920', border: '1px solid #1f2937', borderRadius: '8px' }}
                                    />
                                    <Bar dataKey="score" fill="#10b981" radius={[4, 4, 0, 0]} barSize={32} name="Current Score" />
                                    <Bar dataKey="avg" fill="#374151" radius={[4, 4, 0, 0]} barSize={8} name="Historical Avg" />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            </div>

            {/* Row 3: Intelligence & Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* AI Insights */}
                <div className={`rounded-xl p-5 ${themeClasses.card} col-span-1`}>
                    <div className="flex items-center gap-2 mb-6">
                        <div className="p-1.5 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg">
                            <BrainCircuit className="h-4 w-4 text-white" />
                        </div>
                        <h3 className="font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400">
                            AI Insights
                        </h3>
                        <span className="ml-auto text-[10px] font-bold uppercase tracking-wider text-purple-400 border border-purple-500/30 bg-purple-500/10 px-1.5 py-0.5 rounded">Enterprise</span>
                    </div>

                    <div className="space-y-3">
                        <div className="p-3 bg-red-500/5 rounded-lg border border-red-500/10">
                            <p className="text-sm font-medium text-red-400 mb-1">Predicted Dropouts</p>
                            <p className="text-xs text-gray-300">4 students identified with high-risk attendance patterns and dropping academic scores. Recommend scheduling counselor meetings.</p>
                        </div>
                        <div className="p-3 bg-amber-500/5 rounded-lg border border-amber-500/10">
                            <p className="text-sm font-medium text-amber-400 mb-1">Class 7B Behavior Alert</p>
                            <p className="text-xs text-gray-300">Class 7B has experienced a 15% spike in behavior incidents this week. Recommend observation.</p>
                        </div>
                        <div className="p-3 bg-emerald-500/5 rounded-lg border border-emerald-500/10">
                            <p className="text-sm font-medium text-emerald-400 mb-1">Fee Collection On Track</p>
                            <p className="text-xs text-gray-300">Collection is 4% above last year's trend. Suggest running the automated "Thank You" campaign.</p>
                        </div>
                    </div>
                </div>

                {/* Quick Actions (3x3 Grid) */}
                <div className={`rounded-xl p-5 ${themeClasses.card} col-span-1 lg:col-span-2`}>
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="font-semibold flex items-center gap-2">
                            Quick Actions
                        </h3>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {[
                            { icon: UserPlus, label: 'Add Student', color: 'text-blue-400', bg: 'bg-blue-500/10' },
                            { icon: Send, label: 'Announcement', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
                            { icon: FileText, label: 'Custom Report', color: 'text-purple-400', bg: 'bg-purple-500/10' },
                            { icon: Calendar, label: 'Create Event', color: 'text-amber-400', bg: 'bg-amber-500/10' },
                            { icon: Users, label: 'Full Roster', color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
                            { icon: CheckSquare, label: 'Approve All', color: 'text-red-400', bg: 'bg-red-500/10' },
                            { icon: Settings, label: 'Notification Keys', color: 'text-gray-400', bg: 'bg-gray-500/10' },
                            { icon: GraduationCap, label: 'Registrar View', color: 'text-teal-400', bg: 'bg-teal-500/10' },
                        ].map((action, i) => {
                            const ActionIcon = action.icon;
                            return (
                                <button key={i} className={`p-4 rounded-xl border border-gray-800 ${themeClasses.hoverBg} transition-all flex flex-col items-center justify-center text-center gap-3 group`}>
                                    <div className={`p-3 rounded-full ${action.bg} ${action.color} group-hover:scale-110 transition-transform`}>
                                        <ActionIcon className="h-5 w-5" />
                                    </div>
                                    <span className="text-xs font-medium text-gray-300">{action.label}</span>
                                </button>
                            )
                        })}
                    </div>
                </div>

            </div>
        </div>
    );
}
