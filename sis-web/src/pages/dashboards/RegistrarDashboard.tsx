import { useRegistrarDashboardOverview } from '../../hooks/useRegistrarDashboard';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
    Cell
} from 'recharts';
import {
    CalendarDays,
    AlertTriangle,
    GraduationCap,
    Clock,
    CheckCircle,
    UserPlus,
    FileSpreadsheet,
    Activity,
    Library,
    GitMerge
} from 'lucide-react';
import { clsx } from 'clsx';

export default function RegistrarDashboard() {
    const { data: dashboard, isLoading } = useRegistrarDashboardOverview();

    const cardClass = "bg-[#161b22] border border-gray-800 rounded-2xl p-6 shadow-sm";

    if (isLoading || !dashboard) {
        return (
            <div className="flex items-center justify-center h-full min-h-[500px]">
                <div className="w-8 h-8 rounded-full animate-spin border-y-2 border-indigo-500"></div>
            </div>
        );
    }

    const {
        hero, conflictWarnings, courseRequests, gradebookStatuses,
        graduationTracker, aiInsights, recentActivity, complianceStatus,
        waitlistCount, alignmentIssues
    } = dashboard;

    const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444'];

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">

            {/* Top Hero: Key Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={clsx(cardClass, "flex items-center gap-4 bg-gradient-to-br from-indigo-900/20 to-[#161b22]")}>
                    <div className="relative w-14 h-14 shrink-0">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <path className="text-gray-800" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                            <path className="text-indigo-500 box-shadow-glow" strokeDasharray={hero.termProgressPercent + ", 100"} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center flex-col">
                            <span className="text-xs font-bold text-gray-100">{hero.termProgressPercent}%</span>
                        </div>
                    </div>
                    <div>
                        <h4 className="font-bold text-gray-100 text-sm">Term Progress</h4>
                        <p className="text-xs text-indigo-400 mt-0.5 font-medium">Spring 2026</p>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Grad Readiness</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.graduationReadinessPercent}% <span className="text-sm font-medium text-gray-500">of seniors</span></h3>
                        </div>
                        <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-500"><GraduationCap size={24} /></div>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Sched Completion</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.scheduleCompletionPercent}% <span className="text-sm font-medium text-gray-500">Filled</span></h3>
                        </div>
                        <div className="p-3 bg-blue-500/10 rounded-xl text-blue-500"><CalendarDays size={24} /></div>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Pending Actions</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.pendingActions} <span className="text-sm font-medium text-gray-500">Queue</span></h3>
                        </div>
                        <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500"><Clock size={24} /></div>
                    </div>
                </div>
            </div>

            {/* Row 1: Master Schedule Builder & Course Requests Funnel */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Master Schedule Builder Stub */}
                <div className={clsx(cardClass, "lg:col-span-2")}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <CalendarDays size={20} className="text-indigo-400" /> Master Schedule Builder
                        </h3>
                        <button className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-md transition-colors shadow-lg shadow-indigo-900/20">Launch Board</button>
                    </div>
                    <div className="h-[250px] w-full bg-[#0d1117] border border-gray-800 rounded-xl border-dashed flex flex-col items-center justify-center p-6 text-center">
                        <CalendarDays size={48} className="text-gray-700 mb-4" />
                        <h4 className="text-gray-300 font-medium mb-2">Drag-and-Drop Scheduling Canvas</h4>
                        <p className="text-sm text-gray-500 max-w-sm">Use the interactive board to resolve conflicts, balance class sizes, and approve overrides dynamically.</p>
                    </div>
                </div>

                {/* Conflict Warnings Log & Course Requests */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <AlertTriangle size={20} className="text-amber-400" /> Conflict Warnings
                    </h3>
                    <div className="space-y-4 mb-8">
                        {conflictWarnings.map(warning => (
                            <div key={warning.id} className="p-3 rounded-xl border border-gray-800 bg-[#0d1117] flex flex-col gap-2 relative overflow-hidden group">
                                <div className={clsx(
                                    "absolute left-0 top-0 w-1 h-full",
                                    warning.severity === 'High' ? 'bg-red-500' : 'bg-amber-500'
                                )}></div>
                                <div className="flex justify-between items-start pl-2">
                                    <h4 className="font-bold text-gray-200 text-sm truncate">{warning.studentName}</h4>
                                    <span className="text-[10px] text-gray-500 shrink-0">{warning.time}</span>
                                </div>
                                <div className="flex items-center justify-between pl-2">
                                    <span className="text-xs text-gray-400">{warning.course}</span>
                                    <span className={clsx(
                                        "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                                        warning.severity === 'High' ? "bg-red-500/10 text-red-400" : "bg-amber-500/10 text-amber-400"
                                    )}>
                                        {warning.type}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>

                    <h4 className="text-xs font-semibold text-gray-400 mb-4 uppercase tracking-wider flex items-center gap-2"><UserPlus size={16} /> Course Requests</h4>
                    <div className="h-32">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={courseRequests} layout="vertical" margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#374151" />
                                <XAxis type="number" hide />
                                <YAxis dataKey="stage" type="category" width={80} stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                                <RechartsTooltip contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6' }} />
                                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={16}>
                                    {courseRequests.map((_, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Row 2: Gradebook Status + Graduation Tracker + Transcript Generator */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Gradebook Submission Status */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <FileSpreadsheet size={20} className="text-emerald-400" /> Gradebook Status
                    </h3>
                    <div className="space-y-3">
                        {gradebookStatuses.map(status => (
                            <div key={status.id} className="flex flex-col border-b border-gray-800 pb-3 last:border-0 last:pb-0">
                                <div className="flex items-center justify-between mb-1">
                                    <span className="text-sm font-bold text-gray-200">{status.teacherName}</span>
                                    <span className={clsx(
                                        "text-[10px] uppercase font-bold px-2 py-0.5 rounded-full tracking-wider",
                                        status.status === 'Submitted' ? 'bg-emerald-500/10 text-emerald-400' :
                                            status.status === 'In Progress' ? 'bg-indigo-500/10 text-indigo-400' :
                                                'bg-red-500/10 text-red-400'
                                    )}>{status.status}</span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-gray-500">
                                    <span>{status.course}</span>
                                    <span>{status.lastUpdated}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Graduation Tracker */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <GraduationCap size={20} className="text-purple-400" /> Grad Tracker
                    </h3>
                    <div className="space-y-4">
                        {graduationTracker.map(grad => (
                            <div key={grad.id} className="p-3 bg-[#0d1117] rounded-xl border border-gray-800">
                                <div className="flex justify-between items-center mb-1">
                                    <span className="font-bold text-sm text-gray-200">{grad.studentName}</span>
                                    <span className={clsx("text-xs font-bold", grad.status === 'At Risk' ? 'text-red-400' : 'text-emerald-400')}>{grad.status}</span>
                                </div>
                                <div className="text-xs text-gray-400 flex items-center gap-2">
                                    <span>Class of '{grad.cohortYear}</span>
                                    {grad.status === 'At Risk' && <span className="text-amber-400">• Missing: {grad.missingRequirement}</span>}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Transcript Generator */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <FileSpreadsheet size={20} className="text-blue-400" /> Batch Transcripts
                    </h3>
                    <div className="flex flex-col gap-3">
                        <button className="flex items-center justify-center gap-2 w-full bg-indigo-600/20 border border-indigo-500/50 hover:bg-indigo-600/30 text-indigo-300 font-medium py-3 rounded-lg transition-colors text-sm">
                            <FileSpreadsheet size={18} /> Generate Senior Transcripts
                        </button>
                        <button className="flex items-center justify-center gap-2 w-full border border-gray-700 hover:bg-gray-800 text-gray-300 font-medium py-3 rounded-lg transition-colors text-sm">
                            <Library size={18} /> Ed-Fi Compliant Export
                        </button>
                        <button className="flex items-center justify-center gap-2 w-full border border-gray-700 hover:bg-gray-800 text-gray-300 font-medium py-3 rounded-lg transition-colors text-sm">
                            <CheckCircle size={18} /> OneRoster Sync
                        </button>
                    </div>
                </div>
            </div>

            {/* Row 3: Insights + Recent Activity + Compliance */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* AI Academic Insights */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">✨ Assistant</span>
                    </h3>
                    <div className="space-y-4">
                        {aiInsights.map((insight, idx) => (
                            <div key={idx} className="p-4 bg-gray-800/50 rounded-xl border border-gray-700/50 relative overflow-hidden">
                                <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-blue-500 to-indigo-500"></div>
                                <p className="text-sm text-gray-300 pl-2 leading-relaxed">{insight}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Recent Activity Audit */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Activity size={20} className="text-gray-400" /> Audit Log
                    </h3>
                    <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-800 before:to-transparent">
                        {recentActivity.map((activity, idx) => (
                            <div key={activity.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                                <div className="flex items-center justify-center w-10 h-10 rounded-full border border-gray-800 bg-[#0d1117] group-[.is-active]:bg-indigo-900 text-indigo-500 group-[.is-active]:text-indigo-300 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 transition-colors">
                                    <Activity size={16} />
                                </div>
                                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-[#161b22] border border-gray-800 p-3 rounded-lg shadow-sm">
                                    <div className="flex items-center justify-between mb-1">
                                        <div className="font-bold text-gray-200 text-xs">{activity.action}</div>
                                        <time className="text-[10px] font-medium text-gray-500">{activity.time}</time>
                                    </div>
                                    <div className="text-xs text-gray-400">{activity.target} by {activity.user}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Optionals & Compliance */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <GitMerge size={20} className="text-indigo-400" /> Compliance & Setup
                    </h3>
                    <div className="space-y-3 mb-6">
                        {complianceStatus.map((comp) => (
                            <div key={comp.exportType} className="flex items-center justify-between p-3 bg-[#0d1117] border border-gray-800 rounded-lg">
                                <div>
                                    <p className="text-sm font-bold text-gray-200">{comp.exportType}</p>
                                    <p className="text-[10px] text-gray-500 mt-0.5">Last Run: {comp.lastRun}</p>
                                </div>
                                <CheckCircle size={18} className={comp.status === 'Success' ? 'text-emerald-500' : comp.status === 'Pending' ? 'text-amber-500' : 'text-red-500'} />
                            </div>
                        ))}
                    </div>

                    <h4 className="text-xs font-semibold text-gray-400 mb-3 uppercase tracking-wider">Planning Insights</h4>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 border border-gray-800 rounded-xl bg-[#0d1117] flex flex-col items-center justify-center text-center">
                            <span className="text-2xl font-black text-amber-500">{waitlistCount}</span>
                            <span className="text-[10px] text-gray-400 uppercase font-bold mt-1 tracking-wider">Waitlists</span>
                        </div>
                        <div className="p-3 border border-gray-800 rounded-xl bg-[#0d1117] flex flex-col items-center justify-center text-center">
                            <span className="text-2xl font-black text-red-400">{alignmentIssues}</span>
                            <span className="text-[10px] text-gray-400 uppercase font-bold mt-1 tracking-wider">Curriculum Gaps</span>
                        </div>
                    </div>
                </div>
            </div>

        </div>
    );
}
