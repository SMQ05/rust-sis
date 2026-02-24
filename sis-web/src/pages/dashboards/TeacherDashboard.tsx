import { useTeacherDashboardOverview } from '../../hooks/useTeacherDashboard';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, Cell
} from 'recharts';
import {
    Users,
    CheckCircle,
    Clock,
    Video,
    ListTodo,
    TrendingUp,
    AlertTriangle,
    MessageSquare,
    FileText,
    Star,
    Activity,
    Award,
    Stethoscope,
    Target,
    BookOpen,
    ShieldCheck,
    PenTool
} from 'lucide-react';
import { clsx } from 'clsx';

export default function TeacherDashboard() {
    const { data: dashboard, isLoading } = useTeacherDashboardOverview();

    const cardClass = "bg-[#161b22] border border-gray-800 rounded-2xl p-6 shadow-sm";

    if (isLoading || !dashboard) {
        return (
            <div className="flex items-center justify-center h-full min-h-[500px]">
                <div className="w-8 h-8 rounded-full animate-spin border-y-2 border-indigo-500"></div>
            </div>
        );
    }

    const { hero, todaySchedule, gradingKanban, gradebookTrends, assignmentProgress, behaviorLogs, aiInsights, recentMessages, resourceAccess, allergyAlerts, libraryStatus, sbgTracker } = dashboard;

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">

            {/* Top Hero: Key Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={clsx(cardClass, "flex items-center gap-4 bg-gradient-to-br from-indigo-900/20 to-[#161b22]")}>
                    <div className="relative w-14 h-14 shrink-0">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <path className="text-gray-800" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                            <path className="text-indigo-500 box-shadow-glow" strokeDasharray={hero.todayAttendancePercent + ", 100"} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center flex-col">
                            <span className="text-xs font-bold text-gray-100">{hero.todayAttendancePercent}%</span>
                        </div>
                    </div>
                    <div>
                        <h4 className="font-bold text-gray-100 text-sm">Today's Attendance</h4>
                        <button className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors mt-0.5 font-medium">Take Roll Call</button>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Pending Grading</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.pendingSubmissions} <span className="text-sm font-medium text-gray-500">Items</span></h3>
                        </div>
                        <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500"><ListTodo size={24} /></div>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Upcoming Deadlines</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.upcomingDeadlines} <span className="text-sm font-medium text-gray-500">Days</span></h3>
                        </div>
                        <div className="p-3 bg-red-500/10 rounded-xl text-red-500"><AlertTriangle size={24} /></div>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Average Grade</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.classAverage}%</h3>
                        </div>
                        <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-500"><Award size={24} /></div>
                    </div>
                </div>
            </div>

            {/* Row 1: Today's Schedule + Kanban Grading */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* Today's Schedule */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <Clock size={20} className="text-indigo-400" /> Today's Schedule
                        </h3>
                        <button className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-md transition-colors">Edit Plan</button>
                    </div>
                    <div className="space-y-4">
                        {todaySchedule.map(cls => (
                            <div key={cls.id} className={clsx("p-4 rounded-xl border flex items-center justify-between transition-all", cls.isLive ? "bg-indigo-900/20 border-indigo-500/30" : "bg-[#0d1117] border-gray-800")}>
                                <div className="flex flex-col">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-xs font-bold text-gray-400">{cls.startTime} - {cls.endTime}</span>
                                        {cls.isLive && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500 text-white animate-pulse">LIVE NOW</span>}
                                    </div>
                                    <h4 className="font-bold text-gray-100">{cls.courseName} <span className="text-gray-500 font-normal">({cls.gradeSection})</span></h4>
                                    <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                                        <span className="flex items-center gap-1"><Users size={12} /> {cls.totalStudents} Enrolled</span>
                                        <span>Room: {cls.room}</span>
                                    </div>
                                </div>
                                <div className="flex flex-col gap-2">
                                    {cls.isLive ? (
                                        <button className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium px-4 py-2 rounded-lg shadow-lg shadow-indigo-900/20 transition-colors">
                                            <Video size={14} /> Launch Meeting
                                        </button>
                                    ) : (
                                        <button className="flex items-center justify-center gap-1.5 border border-gray-700 hover:bg-gray-800 text-gray-300 text-xs font-medium px-4 py-2 rounded-lg transition-colors">
                                            Prep Material
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Grading Kanban Overview */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <ListTodo size={20} className="text-emerald-400" /> Grading Inbox
                        </h3>
                        <button className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">View Gradebook</button>
                    </div>
                    <div className="space-y-3">
                        {gradingKanban.map(task => (
                            <div key={task.id} className="p-4 rounded-xl border border-gray-800 bg-[#0d1117] flex items-center gap-4">
                                <div className={clsx(
                                    "w-12 h-12 rounded-full flex items-center justify-center shrink-0 border-2",
                                    task.status === 'Done' ? "border-emerald-500/20 text-emerald-500 bg-emerald-500/10" :
                                        task.status === 'Grading' ? "border-amber-500/20 text-amber-500 bg-amber-500/10" :
                                            "border-indigo-500/20 text-indigo-400 bg-indigo-500/10"
                                )}>
                                    {task.status === 'Done' ? <CheckCircle size={20} /> : <FileText size={20} />}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-gray-200 truncate">{task.assignmentTitle}</h4>
                                    <p className="text-xs text-gray-400 mt-1">{task.className} • {task.submittedCount}/{task.totalCount} Submitted</p>
                                </div>
                                <div>
                                    <span className={clsx(
                                        "text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider",
                                        task.status === 'Done' ? "bg-emerald-500/10 text-emerald-400" :
                                            task.status === 'Grading' ? "bg-amber-500/10 text-amber-400" :
                                                "bg-indigo-500/10 text-indigo-400"
                                    )}>
                                        {task.status}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Row 2: Gradebook Trends + Progress + AI Insights */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Gradebook Trends AreaChart */}
                <div className={clsx(cardClass, "lg:col-span-2")}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <TrendingUp size={20} className="text-indigo-400" /> Score Trajectories
                    </h3>
                    <div className="h-[250px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={gradebookTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#374151" vertical={false} />
                                <XAxis dataKey="week" stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} domain={[60, 100]} />
                                <RechartsTooltip
                                    contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', borderRadius: '8px', color: '#f3f4f6' }}
                                    itemStyle={{ color: '#f3f4f6' }}
                                />
                                <Area type="monotone" name="Average %" dataKey="averageScore" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorScore)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Behavior & AI Insights */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">✨ Assistant</span>
                    </h3>
                    <div className="space-y-4">
                        {aiInsights.map((insight, idx) => (
                            <div key={idx} className="p-4 bg-gray-800/50 rounded-xl border border-gray-700/50 relative overflow-hidden">
                                <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-indigo-500 to-purple-500"></div>
                                <p className="text-sm text-gray-300 pl-2 leading-relaxed">{insight}</p>
                            </div>
                        ))}
                    </div>

                    <div className="mt-8">
                        <h4 className="text-sm font-semibold text-gray-400 mb-4 uppercase tracking-wider flex items-center gap-2"><Activity size={16} /> Recent Behavior</h4>
                        <div className="space-y-3">
                            {behaviorLogs.map(log => (
                                <div key={log.id} className="flex flex-col border-b border-gray-800 pb-3 last:border-0 last:pb-0">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-sm font-bold text-gray-200">{log.studentName}</span>
                                        <span className="text-[10px] text-gray-500">{log.time}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs">
                                        {log.type === 'Positive' ? <Star size={12} className="text-amber-400" /> : <AlertTriangle size={12} className="text-red-400" />}
                                        <span className={log.type === 'Positive' ? 'text-amber-400' : 'text-red-400'}>{log.behaviorCode}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Row 3: Assignment Progress + Comms + Resources */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Assignment Progress Bars */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <CheckCircle size={20} className="text-emerald-400" />
                        Active Assignments
                    </h3>
                    <div className="space-y-6">
                        {assignmentProgress.map(prog => (
                            <div key={prog.id}>
                                <div className="flex items-center justify-between mb-2 text-sm">
                                    <span className="font-bold text-gray-200 truncate pr-2">{prog.title}</span>
                                    <span className={clsx("font-medium shrink-0", prog.daysUntilDue <= 2 ? "text-amber-400" : "text-gray-400")}>{prog.daysUntilDue}d left</span>
                                </div>
                                <div className="w-full bg-gray-800 rounded-full h-2">
                                    <div className={clsx("h-2 rounded-full", prog.completionPercent > 80 ? 'bg-emerald-500' : prog.completionPercent > 50 ? 'bg-indigo-500' : 'bg-amber-500')} style={{ width: prog.completionPercent + "%" }}></div>
                                </div>
                                <div className="text-xs text-gray-500 mt-1">{prog.completionPercent}% submitted in {prog.className}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Resources & S3 */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <FileText size={20} className="text-purple-400" />
                        Quick Resources
                    </h3>
                    <div className="space-y-3">
                        {resourceAccess.map(res => (
                            <div key={res.id} className="p-3 bg-[#0d1117] border border-gray-800 rounded-lg flex items-center justify-between group hover:border-indigo-500/50 transition-colors cursor-pointer">
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-gray-200 truncate">{res.fileName}</p>
                                    <p className="text-[10px] text-gray-500 mt-1">{res.className}</p>
                                </div>
                                <div className="shrink-0 flex items-center gap-2">
                                    <span className="text-xs text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded">{res.views} views</span>
                                </div>
                            </div>
                        ))}
                        <button className="w-full mt-2 py-2 border border-dashed border-gray-700 hover:border-indigo-500 hover:text-indigo-400 text-gray-500 rounded-lg text-sm font-medium transition-colors">
                            + Upload to S3 Drive
                        </button>
                    </div>
                </div>

                {/* Messages */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <MessageSquare size={20} className="text-blue-400" /> Inbox
                        </h3>
                        <button className="text-xs text-indigo-400 hover:underline">View All</button>
                    </div>
                    <div className="space-y-4">
                        {recentMessages.map(msg => (
                            <div key={msg.id} className="flex gap-3">
                                <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center shrink-0 text-gray-400 text-xs font-bold">
                                    {msg.senderName.charAt(0)}
                                </div>
                                <div className="flex-1 min-w-0 border-b border-gray-800 pb-4">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-sm font-bold text-gray-200">{msg.senderName}</span>
                                        <span className="text-[10px] text-gray-500">{msg.time}</span>
                                    </div>
                                    <p className="text-xs text-gray-400 truncate">{msg.snippet}</p>
                                    <span className="inline-block mt-1 text-[9px] uppercase tracking-wider font-bold text-gray-500 border border-gray-700 px-1.5 py-0.5 rounded">{msg.role}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

            </div>

            {/* Row 4: Optionals & Deep Links */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Medical & Allergy Alerts */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Stethoscope size={20} className="text-red-400" /> Medical Alerts
                    </h3>
                    <div className="space-y-3">
                        {allergyAlerts.map(alert => (
                            <div key={alert.id} className="p-3 border-l-4 border-red-500 bg-red-500/10 rounded-r-lg flex items-center justify-between">
                                <div>
                                    <h4 className="font-bold text-gray-200 text-sm">{alert.studentName}</h4>
                                    <p className="text-xs text-red-400">Allergen: {alert.allergen}</p>
                                </div>
                                <div className="text-right">
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-500/20 text-red-400 uppercase tracking-wider">{alert.severity} Risk</span>
                                    <p className="text-[10px] text-gray-500 mt-1">{alert.className}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* SBG Mastery Tracker */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Target size={20} className="text-blue-400" /> Standards Mastery (SBG)
                    </h3>
                    <div className="space-y-5">
                        {sbgTracker.map(standard => (
                            <div key={standard.id}>
                                <div className="flex items-center justify-between mb-1 text-sm">
                                    <span className="font-bold text-gray-300 truncate pr-2 text-xs">{standard.standard}</span>
                                    <span className="text-emerald-400 font-bold text-xs">{standard.masteryPercent}%</span>
                                </div>
                                <div className="w-full bg-gray-800 rounded-full h-1.5">
                                    <div className={clsx("h-1.5 rounded-full", standard.masteryPercent > 80 ? 'bg-emerald-500' : standard.masteryPercent > 60 ? 'bg-blue-500' : 'bg-amber-500')} style={{ width: standard.masteryPercent + "%" }}></div>
                                </div>
                                <p className="text-[10px] text-gray-500 mt-1 text-right">{standard.assessedStudents} students assessed</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Library & Tool Deep Links */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <BookOpen size={20} className="text-purple-400" /> Library & Hardware
                    </h3>
                    <div className="flex items-center gap-4 p-4 border border-gray-800 rounded-xl bg-[#0d1117] mb-6">
                        <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400">
                            <BookOpen size={20} />
                        </div>
                        <div>
                            <h4 className="font-bold text-gray-100 text-sm">Classroom Collection</h4>
                            <p className="text-xs text-gray-400">{libraryStatus.itemsOut} items out, {libraryStatus.overdue} overdue</p>
                        </div>
                    </div>

                    <h4 className="text-xs font-semibold text-gray-400 mb-3 uppercase tracking-wider">Secure Operations</h4>
                    <div className="space-y-2">
                        <button className="w-full flex justify-start items-center text-left px-3 py-2.5 rounded-md bg-indigo-600/20 border border-indigo-500/50 hover:bg-indigo-600/30 text-indigo-300 transition-colors text-sm font-medium">
                            <PenTool size={16} className="mr-2 shrink-0 text-indigo-400" />
                            Launch Rubric Builder
                        </button>
                        <button className="w-full flex justify-start items-center text-left px-3 py-2.5 rounded-md border border-gray-700 hover:bg-gray-800 text-emerald-400 transition-colors text-sm font-medium">
                            <ShieldCheck size={16} className="mr-2 shrink-0 text-emerald-500" />
                            NFC Hardware Token Auth
                        </button>
                    </div>
                </div>

            </div>

        </div>
    );
}
