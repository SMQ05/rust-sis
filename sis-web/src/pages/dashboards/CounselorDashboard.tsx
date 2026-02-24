import { useCounselorDashboardOverview } from '../../hooks/useCounselorDashboard';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
    PieChart, Pie, Cell, Funnel, FunnelChart, LabelList
} from 'recharts';
import {
    AlertCircle,
    Brain,
    Calendar,
    ClipboardList,
    FileText,
    GraduationCap,
    HeartHandshake,
    MessageSquare,
    Target,
    TrendingUp,
    Users,
    Video,
    AlertTriangle,
    CheckCircle2,
    Clock,
    Sparkles,
    Shield,
    Lock
} from 'lucide-react';
import { clsx } from 'clsx';

export default function CounselorDashboard() {
    const { data: dashboard, isLoading } = useCounselorDashboardOverview();

    const cardClass = "bg-[#161b22] border border-gray-800 rounded-2xl p-6 shadow-sm";

    if (isLoading || !dashboard) {
        return (
            <div className="flex items-center justify-center h-full min-h-[500px]">
                <div className="w-8 h-8 rounded-full animate-spin border-y-2 border-violet-500"></div>
            </div>
        );
    }

    const {
        hero, caseload, referrals, upcomingSessions,
        iepGoals, bipIncidents, pipeline, aiInsights,
        recentActivity, mentalHealthScreenings, parentCommunications
    } = dashboard;

    const COLORS = ['#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899'];
    const RISK_COLORS = {
        'Critical': '#ef4444',
        'High': '#f97316',
        'Medium': '#f59e0b',
        'Low': '#10b981'
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">

            {/* Top Hero: Counselor Pulse */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* Urgent Referrals */}
                <div className={clsx(cardClass, "border border-rose-900/50 bg-rose-950/10 relative overflow-hidden")}>
                    <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Urgent Referrals</p>
                            <h3 className="text-3xl font-black text-rose-500 mt-1 flex items-center gap-2">
                                {hero.urgentReferrals} <AlertCircle size={20} />
                            </h3>
                        </div>
                        <div className="p-3 bg-rose-500/10 rounded-xl text-rose-500"><AlertTriangle size={28} /></div>
                    </div>
                </div>

                {/* Active Caseload */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Active Caseload</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.activeCaseload}</h3>
                            <p className="text-xs text-violet-400 mt-1">{hero.spedCaseload} SpEd / 504</p>
                        </div>
                        <div className="p-3 bg-violet-500/10 rounded-xl text-violet-500"><Users size={24} /></div>
                    </div>
                </div>

                {/* Upcoming Sessions */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Today's Sessions</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.upcomingSessions}</h3>
                            <p className="text-xs text-blue-400 mt-1">Next at 10:00 AM</p>
                        </div>
                        <div className="p-3 bg-blue-500/10 rounded-xl text-blue-500"><Calendar size={24} /></div>
                    </div>
                </div>

                {/* At-Risk Flags */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">AI Risk Flags</p>
                            <h3 className="text-2xl font-black text-amber-500 mt-1">{hero.atRiskFlags}</h3>
                            <p className="text-xs text-gray-500 mt-1">Students flagged</p>
                        </div>
                        <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500"><Brain size={24} /></div>
                    </div>
                </div>

                {/* Compliance Score */}
                <div className={clsx(cardClass, "flex items-center gap-4 bg-gradient-to-br from-emerald-900/20 to-[#161b22]")}>
                    <div className="relative w-14 h-14 shrink-0">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <path className="text-gray-800" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                            <path className="text-emerald-500 box-shadow-glow" strokeDasharray="92, 100" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center flex-col">
                            <span className="text-xs font-bold text-gray-100">92%</span>
                        </div>
                    </div>
                    <div>
                        <h4 className="font-bold text-gray-100 text-sm">IEP Compliance</h4>
                        <p className="text-xs text-emerald-400 mt-0.5 font-medium">On schedule</p>
                    </div>
                </div>
            </div>

            {/* Row 1: Caseload + Referrals + Sessions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Caseload List */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <Users size={20} className="text-violet-400" /> My Caseload
                        </h3>
                        <button className="text-xs font-bold text-violet-400 hover:text-violet-300">View All</button>
                    </div>
                    <div className="space-y-3">
                        {caseload.map((student) => (
                            <div key={student.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl flex items-center justify-between group hover:border-gray-700 transition-colors">
                                <div className="flex items-center gap-3">
                                    <div className={clsx(
                                        "w-2 h-2 rounded-full",
                                        student.riskLevel === 'Critical' ? 'bg-rose-500 animate-pulse' :
                                            student.riskLevel === 'High' ? 'bg-orange-500' :
                                                student.riskLevel === 'Medium' ? 'bg-amber-500' : 'bg-emerald-500'
                                    )} />
                                    <div>
                                        <h4 className="font-bold text-white text-sm group-hover:text-violet-400 transition-colors">{student.name}</h4>
                                        <p className="text-xs text-gray-400">{student.grade} • Last contact: {student.lastContact}</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    {student.iepStatus === 'Active' && (
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-violet-500/10 text-violet-400">IEP</span>
                                    )}
                                    {student.iepStatus === 'Pending' && (
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/10 text-amber-400">504</span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Referral Inbox Kanban */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <ClipboardList size={20} className="text-rose-400" /> Referral Inbox
                        </h3>
                        <span className="text-xs text-gray-400">{referrals.filter(r => r.status === 'New').length} new</span>
                    </div>
                    <div className="space-y-3">
                        {referrals.map((referral) => (
                            <div key={referral.id} className={clsx(
                                "p-3 border rounded-xl flex flex-col gap-2",
                                referral.status === 'New' ? 'border-rose-500/30 bg-rose-950/10' : 'border-gray-800 bg-[#0d1117]'
                            )}>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h4 className="font-bold text-white text-sm">{referral.studentName}</h4>
                                        <p className="text-xs text-gray-400">{referral.grade} • {referral.referredBy}</p>
                                    </div>
                                    <span className={clsx(
                                        "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                                        referral.priority === 'Urgent' ? 'bg-rose-500/20 text-rose-400' :
                                            referral.priority === 'High' ? 'bg-orange-500/20 text-orange-400' :
                                                'bg-gray-700 text-gray-300'
                                    )}>
                                        {referral.priority}
                                    </span>
                                </div>
                                <p className="text-xs text-gray-300 line-clamp-2">{referral.reason}</p>
                                <div className="flex justify-between items-center pt-1">
                                    <span className="text-[10px] text-gray-500">{referral.dateSubmitted}</span>
                                    {referral.status === 'New' && (
                                        <button className="px-2 py-1 rounded bg-violet-500/20 text-violet-300 text-[10px] font-bold hover:bg-violet-500/30 transition-colors">
                                            Accept
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Upcoming Sessions */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <Calendar size={20} className="text-blue-400" /> Today's Schedule
                        </h3>
                        <button className="text-xs font-bold text-blue-400 hover:text-blue-300">+ New</button>
                    </div>
                    <div className="space-y-3">
                        {upcomingSessions.map((session) => (
                            <div key={session.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl group hover:border-gray-700 transition-colors">
                                <div className="flex justify-between items-start mb-2">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-mono font-bold text-violet-400">{session.time}</span>
                                        <span className={clsx(
                                            "px-1.5 py-0.5 rounded text-[10px] font-bold uppercase",
                                            session.type === 'IEP Meeting' ? 'bg-violet-500/20 text-violet-300' :
                                                session.type === 'Group' ? 'bg-emerald-500/20 text-emerald-300' :
                                                    'bg-blue-500/20 text-blue-300'
                                        )}>
                                            {session.type}
                                        </span>
                                    </div>
                                    {session.platform === 'Zoom' ? <Video size={14} className="text-blue-400" /> :
                                        session.platform === 'Teams' ? <MessageSquare size={14} className="text-purple-400" /> :
                                            <Users size={14} className="text-gray-400" />}
                                </div>
                                <h4 className="font-bold text-white text-sm">{session.studentName}</h4>
                                {session.notesPreview && (
                                    <p className="text-xs text-gray-500 mt-1 italic">{session.notesPreview}</p>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

            </div>

            {/* Row 2: IEP Goals + BIP Board + Pipeline */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* IEP/504 Progress Tracker */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <Target size={20} className="text-emerald-400" /> IEP Goal Progress
                        </h3>
                        <button className="text-xs font-bold text-emerald-400 hover:text-emerald-300">View All</button>
                    </div>
                    <div className="space-y-4">
                        {iepGoals.map((goal) => (
                            <div key={goal.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl">
                                <div className="flex justify-between items-start mb-2">
                                    <div>
                                        <h4 className="font-bold text-white text-sm">{goal.studentName}</h4>
                                        <p className="text-xs text-gray-400 line-clamp-1">{goal.goal}</p>
                                    </div>
                                    <span className={clsx(
                                        "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                                        goal.status === 'On Track' ? 'bg-emerald-500/20 text-emerald-400' :
                                            goal.status === 'At Risk' ? 'bg-amber-500/20 text-amber-400' :
                                                'bg-rose-500/20 text-rose-400'
                                    )}>
                                        {goal.status}
                                    </span>
                                </div>
                                <div className="mt-3">
                                    <div className="flex justify-between text-xs mb-1">
                                        <span className="text-gray-400">Progress</span>
                                        <span className="text-gray-200 font-bold">{goal.progress}%</span>
                                    </div>
                                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                                        <div
                                            className={clsx(
                                                "h-full rounded-full transition-all",
                                                goal.progress >= 80 ? 'bg-emerald-500' :
                                                    goal.progress >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                                            )}
                                            style={{ width: `${goal.progress}%` }}
                                        />
                                    </div>
                                    <p className="text-[10px] text-gray-500 mt-1">Due: {goal.dueDate}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* BIP Board */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <TrendingUp size={20} className="text-amber-400" /> BIP Incidents (30d)
                        </h3>
                    </div>
                    <div className="space-y-3">
                        {bipIncidents.map((incident) => (
                            <div key={incident.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h4 className="font-bold text-white text-sm">{incident.studentName}</h4>
                                        <p className="text-xs text-gray-400">{incident.behavior}</p>
                                    </div>
                                    <span className="text-xs font-mono text-amber-500 font-bold">{incident.frequency30Day}x</span>
                                </div>
                                <div className="flex flex-wrap gap-1 mt-2">
                                    {incident.interventions.map((intervention, idx) => (
                                        <span key={idx} className="px-2 py-0.5 rounded text-[10px] bg-gray-800 text-gray-300">
                                            {intervention}
                                        </span>
                                    ))}
                                </div>
                                <p className="text-[10px] text-gray-500 mt-2">{incident.date}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* College/Career Pipeline */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <GraduationCap size={20} className="text-indigo-400" /> College/Career Pipeline
                        </h3>
                    </div>
                    <div className="h-48 relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <FunnelChart>
                                <RechartsTooltip
                                    contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6' }}
                                />
                                <Funnel
                                    dataKey="count"
                                    data={pipeline}
                                    isAnimationActive
                                >
                                    <LabelList position="inside" fill="#fff" stroke="none" dataKey="stage" />
                                    {pipeline.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Funnel>
                            </FunnelChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-3 gap-2 mt-4">
                        {pipeline.slice(0, 3).map((stage, idx) => (
                            <div key={idx} className="text-center p-2 bg-gray-800/50 rounded-lg">
                                <p className="text-lg font-black" style={{ color: stage.color }}>{stage.count}</p>
                                <p className="text-[10px] text-gray-400">{stage.stage}</p>
                            </div>
                        ))}
                    </div>
                </div>

            </div>

            {/* Row 3: AI Insights + Activity + Optionals */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* AI Support Insights */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Sparkles size={20} className="text-violet-400" /> AI Support Insights
                    </h3>
                    <div className="space-y-4">
                        {aiInsights.map((insight, idx) => (
                            <div key={idx} className={clsx(
                                "p-4 rounded-xl border relative overflow-hidden",
                                insight.type === 'alert' ? 'bg-rose-950/20 border-rose-500/30' :
                                    insight.type === 'opportunity' ? 'bg-emerald-950/20 border-emerald-500/30' :
                                        'bg-blue-950/20 border-blue-500/30'
                            )}>
                                <div className={clsx(
                                    "absolute top-0 left-0 w-1 h-full",
                                    insight.type === 'alert' ? 'bg-rose-500' :
                                        insight.type === 'opportunity' ? 'bg-emerald-500' :
                                            'bg-blue-500'
                                )} />
                                <div className="flex items-start gap-2 pl-2">
                                    {insight.type === 'alert' && <AlertTriangle size={16} className="text-rose-400 shrink-0 mt-0.5" />}
                                    {insight.type === 'opportunity' && <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-0.5" />}
                                    {insight.type === 'trend' && <TrendingUp size={16} className="text-blue-400 shrink-0 mt-0.5" />}
                                    <p className="text-sm text-gray-300 leading-relaxed">{insight.message}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Confidential Activity Feed */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <Lock size={20} className="text-gray-400" /> Confidential Activity
                        </h3>
                        <Shield size={14} className="text-emerald-500" />
                    </div>
                    <div className="space-y-3">
                        {recentActivity.map((activity) => (
                            <div key={activity.id} className="flex items-start gap-3 p-3 border border-gray-800 bg-[#0d1117] rounded-xl">
                                <div className="w-8 h-8 rounded-full bg-violet-500/10 flex items-center justify-center shrink-0">
                                    <FileText size={14} className="text-violet-400" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm text-gray-200 font-medium">{activity.action}</p>
                                    <p className="text-xs text-gray-400">{activity.studentName}</p>
                                    <div className="flex items-center gap-2 mt-1">
                                        <Clock size={10} className="text-gray-500" />
                                        <span className="text-[10px] text-gray-500">{activity.timestamp}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Optionals Block */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <HeartHandshake size={20} className="text-pink-400" /> Wellness Metrics
                    </h3>

                    <div className="p-4 bg-gradient-to-br from-pink-900/30 to-rose-900/20 border border-pink-500/30 rounded-xl mb-4">
                        <div className="flex items-center gap-2 mb-3">
                            <Brain size={16} className="text-pink-400" />
                            <h4 className="font-bold text-sm text-pink-300">Mental Health Screenings</h4>
                        </div>
                        <div className="flex justify-between items-end">
                            <div>
                                <p className="text-3xl font-black text-white">{mentalHealthScreenings}</p>
                                <p className="text-[10px] text-pink-400 uppercase tracking-wider font-bold">Pending reviews</p>
                            </div>
                            <div className="text-right">
                                <button className="px-3 py-1.5 rounded bg-pink-500/10 text-pink-300 font-bold text-xs hover:bg-pink-500/20 transition-colors">Review</button>
                            </div>
                        </div>
                    </div>

                    <div className="p-4 bg-gradient-to-br from-blue-900/30 to-indigo-900/20 border border-blue-500/30 rounded-xl mb-4">
                        <div className="flex items-center gap-2 mb-3">
                            <MessageSquare size={16} className="text-blue-400" />
                            <h4 className="font-bold text-sm text-blue-300">Parent Communications</h4>
                        </div>
                        <div className="flex justify-between items-end">
                            <div>
                                <p className="text-3xl font-black text-white">{parentCommunications}</p>
                                <p className="text-[10px] text-blue-400 uppercase tracking-wider font-bold">Awaiting response</p>
                            </div>
                            <div className="text-right">
                                <button className="px-3 py-1.5 rounded bg-blue-500/10 text-blue-300 font-bold text-xs hover:bg-blue-500/20 transition-colors">Reply</button>
                            </div>
                        </div>
                    </div>

                    <div className="p-3 border border-gray-800 rounded-xl bg-[#0d1117]">
                        <h4 className="font-bold text-sm text-gray-200 mb-2">Caseload Analytics</h4>
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs">
                                <span className="text-gray-400">Avg. sessions/week</span>
                                <span className="text-gray-200 font-bold">12.5</span>
                            </div>
                            <div className="flex justify-between text-xs">
                                <span className="text-gray-400">Response time</span>
                                <span className="text-emerald-400 font-bold">&lt; 24 hrs</span>
                            </div>
                            <div className="flex justify-between text-xs">
                                <span className="text-gray-400">Satisfaction score</span>
                                <span className="text-emerald-400 font-bold">4.8/5</span>
                            </div>
                        </div>
                    </div>

                </div>

            </div>

        </div>
    );
}
