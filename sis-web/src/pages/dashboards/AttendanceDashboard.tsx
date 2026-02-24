import { useAttendanceDashboardOverview } from '../../hooks/useAttendanceDashboard';
import {
    PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer
} from 'recharts';
import {
    AlertTriangle,
    CalendarCheck,
    CheckCircle,
    Clock,
    FileImage,
    ShieldAlert,
    TrendingDown,
    TrendingUp,
    Users
} from 'lucide-react';
import { clsx } from 'clsx';

export default function AttendanceDashboard() {
    const { data: dashboard, isLoading } = useAttendanceDashboardOverview();

    const cardClass = "bg-[#161b22] border border-gray-800 rounded-2xl p-6 shadow-sm";

    if (isLoading || !dashboard) {
        return (
            <div className="flex items-center justify-center h-full min-h-[500px]">
                <div className="w-8 h-8 rounded-full animate-spin border-y-2 border-indigo-500"></div>
            </div>
        );
    }

    const {
        hero, roster, discrepancies, lateEarly, excuses,
        absenceCodes, chronicAbsentees, aiInsights,
        perfectAttendanceCount
    } = dashboard;

    const COLORS = ['#6366f1', '#a855f7', '#ec4899', '#f43f5e', '#f59e0b'];

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">

            {/* Top Hero: Attendance Pulse */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Daily Attendance</p>
                            <h3 className="text-3xl font-black text-white mt-1">{hero.schoolWidePercent}%</h3>
                        </div>
                        <div className="p-3 bg-indigo-500/10 rounded-xl text-indigo-500"><CalendarCheck size={28} /></div>
                    </div>
                </div>

                <div className={clsx(cardClass, hero.pendingDiscrepancies > 10 ? "border-rose-900/50 bg-rose-950/10" : "")}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Pending Exceptions</p>
                            <h3 className={clsx("text-2xl font-black mt-1 flex items-center gap-2", hero.pendingDiscrepancies > 10 ? "text-rose-500" : "text-white")}>
                                {hero.pendingDiscrepancies} {hero.pendingDiscrepancies > 10 && <AlertTriangle size={20} />}
                            </h3>
                        </div>
                        <div className={clsx("p-3 rounded-xl", hero.pendingDiscrepancies > 10 ? "bg-rose-500/20 text-rose-500" : "bg-amber-500/10 text-amber-500")}><ShieldAlert size={24} /></div>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Tardies / Lates</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.lateArrivals}</h3>
                        </div>
                        <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500"><Clock size={24} /></div>
                    </div>
                </div>

                <div className={clsx(cardClass, "flex items-center gap-4 bg-gradient-to-br from-emerald-900/20 to-[#161b22]")}>
                    <div className="p-3 bg-emerald-500/20 rounded-xl text-emerald-400 box-shadow-glow"><CheckCircle size={32} /></div>
                    <div>
                        <h4 className="font-bold text-gray-100 text-sm">Perfect Streak</h4>
                        <p className="text-xl font-black text-emerald-400 mt-0.5">{perfectAttendanceCount} <span className="text-xs font-medium text-emerald-500/70">students</span></p>
                    </div>
                </div>
            </div>

            {/* Row 1: Discrepancy Map + Roster Preview + Call Queue */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Exception/Discrepancy Queue */}
                <div className={clsx(cardClass, "lg:col-span-2")}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <AlertTriangle size={20} className="text-rose-400" /> Resolution Queue
                        </h3>
                        <div className="flex gap-2">
                            <button className="px-3 py-1 text-xs font-bold rounded-full bg-rose-500/20 text-rose-400">High Prio</button>
                            <button className="px-3 py-1 text-xs font-bold rounded-full bg-gray-800 text-gray-400 hover:text-white">All</button>
                        </div>
                    </div>

                    <div className="space-y-3">
                        {discrepancies.map(disc => (
                            <div key={disc.id} className="p-4 border border-gray-800 bg-[#0d1117] rounded-xl flex items-center justify-between relative overflow-hidden group hover:border-gray-700 transition-colors">
                                <div className={clsx(
                                    "absolute left-0 top-0 w-1 h-full",
                                    disc.priority === 'High' ? "bg-rose-500" : "bg-amber-500"
                                )} />

                                <div className="pl-3">
                                    <h4 className="font-bold text-white text-md flex items-center gap-2">
                                        {disc.studentName} <span className="text-xs text-gray-500 font-mono">Period {disc.period}</span>
                                    </h4>
                                    <p className="text-sm text-gray-400 mt-1">{disc.conflict}</p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="text-xs text-gray-500 font-mono hidden md:block">{disc.timeDetected}</span>
                                    <button className="px-4 py-2 rounded-lg text-sm font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors shadow-sm">
                                        Resolve
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Late/Early Log */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Clock size={20} className="text-amber-400" /> Front Desk Log
                    </h3>
                    <div className="space-y-4">
                        {lateEarly.map(log => (
                            <div key={log.id} className="flex gap-3 items-start relative pb-4 border-l-2 border-gray-800 ml-2 pl-4 last:border-l-0 last:pb-0">
                                <div className={clsx(
                                    "absolute -left-[9px] top-0 w-4 h-4 rounded-full border-4 border-[#161b22]",
                                    log.type === 'Late Arrival' ? "bg-amber-500" : "bg-blue-500"
                                )} />
                                <div className="pt-0.5">
                                    <div className="flex items-center gap-2">
                                        <h4 className="font-bold text-gray-200 text-sm">{log.studentName}</h4>
                                        <span className="text-xs text-gray-500 font-mono">{log.time}</span>
                                    </div>
                                    <p className={clsx("text-xs font-bold mt-1", log.type === 'Late Arrival' ? "text-amber-400" : "text-blue-400")}>
                                        {log.type}
                                    </p>
                                    <p className="text-sm text-gray-400 mt-1 italic">"{log.reason}"</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

            </div>

            {/* Row 2: Absence Analysis + Roster Snapshot + Inbox */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Chronic Absentee Tracker */}
                <div className={clsx(cardClass, "lg:col-span-1")}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <TrendingDown size={20} className="text-rose-400" /> Chronic Watchlist
                    </h3>
                    <div className="space-y-3">
                        {chronicAbsentees.map(student => (
                            <div key={student.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl flex items-center justify-between">
                                <div>
                                    <h4 className="font-bold text-white text-sm">{student.studentName}</h4>
                                    <span className="text-[10px] text-gray-500 uppercase tracking-wider">Grade {student.grade}</span>
                                </div>
                                <div className="text-right">
                                    <p className="text-lg font-black text-rose-500">{student.absencesYTD} <span className="text-xs text-gray-500 font-medium">days</span></p>
                                    <p className={clsx(
                                        "text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 justify-end",
                                        student.trend === 'Improving' ? "text-emerald-500" : student.trend === 'Worsening' ? "text-rose-500" : "text-gray-400"
                                    )}>
                                        {student.trend === 'Improving' ? <TrendingUp size={10} /> : student.trend === 'Worsening' ? <TrendingDown size={10} /> : null}
                                        {student.trend}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Code Breakdown Chart */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <PieChart width={20} height={20} className="text-purple-400" /> Absence Coding
                    </h3>
                    <div className="h-48 relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={absenceCodes}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={45}
                                    outerRadius={75}
                                    paddingAngle={3}
                                    dataKey="count"
                                    stroke="none"
                                >
                                    {absenceCodes.map((_, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <RechartsTooltip
                                    contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6' }}
                                    formatter={(value: any) => [value, 'Students']}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-3 mt-4">
                        {absenceCodes.slice(0, 4).map((item, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                                <span className="text-[10px] text-gray-300 font-bold truncate tracking-wider">{item.code}</span>
                                <span className="text-xs text-gray-500 ml-auto font-mono">{item.count}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Pending Excuse Inbox */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <FileImage size={20} className="text-blue-400" /> Parent Notes Inbox
                    </h3>
                    <div className="space-y-3">
                        {excuses.map(excuse => (
                            <div key={excuse.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl group hover:border-gray-700 transition-colors cursor-pointer">
                                <div className="flex justify-between items-start mb-1">
                                    <h4 className="font-bold text-white text-sm group-hover:text-blue-400 transition-colors">{excuse.studentName}</h4>
                                    <span className="text-xs text-gray-500">{excuse.submittedAt}</span>
                                </div>
                                <div className="flex justify-between items-center mt-2">
                                    <span className="text-xs text-gray-400">Absence: {excuse.dateOfAbsence}</span>
                                    <span className="px-2 py-0.5 rounded text-[10px] bg-blue-500/10 text-blue-400 font-bold uppercase tracking-wider border border-blue-500/20">
                                        {excuse.type}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

            </div>

            {/* Row 3: Insights + Missing Roll + Optionals */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Assistant Insights */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">✨ AI Attendance Watch</span>
                    </h3>
                    <div className="space-y-4">
                        {aiInsights.map((insight, idx) => (
                            <div key={idx} className="p-4 bg-gray-800/50 rounded-xl border border-gray-700/50 relative overflow-hidden">
                                <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-indigo-500 to-purple-500"></div>
                                <p className="text-sm text-gray-300 pl-2 leading-relaxed">{insight}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Daily Roster Quick Look (Missing/Pending markers) */}
                <div className={clsx(cardClass, "md:col-span-2")}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <Users size={20} className="text-gray-400" /> Unconciled Roster Markers
                        </h3>
                        <button className="text-xs font-bold text-indigo-400 hover:text-indigo-300">Open Full Grid</button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm whitespace-nowrap">
                            <thead className="text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-800/50 rounded-lg">
                                <tr>
                                    <th className="px-4 py-3 rounded-l-lg">Student</th>
                                    <th className="px-4 py-3">Teacher Mark</th>
                                    <th className="px-4 py-3">Clerk Override</th>
                                    <th className="px-4 py-3 rounded-r-lg text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-800 text-gray-300">
                                {roster.filter(r => r.status !== 'Verified').map((r) => (
                                    <tr key={r.id} className="hover:bg-[#21262d] transition-colors">
                                        <td className="px-4 py-3 font-bold text-white">{r.studentName}</td>
                                        <td className="px-4 py-3">
                                            <span className={clsx("font-bold text-lg", r.teacherMark === 'A' ? "text-rose-500" : r.teacherMark === 'P' ? "text-emerald-500" : "text-gray-500")}>
                                                {r.teacherMark || '-'}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={clsx("font-bold text-lg", r.clerkMark ? "text-indigo-400" : "text-gray-500")}>
                                                {r.clerkMark || '-'}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <button className="text-xs font-bold px-3 py-1.5 bg-gray-800 hover:bg-gray-700 rounded-md text-white transition-colors">
                                                Update
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {roster.filter(r => r.status !== 'Verified').length === 0 && (
                                    <tr>
                                        <td colSpan={4} className="text-center py-6 text-gray-500 text-sm">All roster entries verified.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

            </div>

        </div>
    );
}
