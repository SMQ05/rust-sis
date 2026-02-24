import { useClinicDashboardOverview } from '../../hooks/useClinicDashboard';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
    PieChart, Pie, Cell, ScatterChart, Scatter, ZAxis
} from 'recharts';
import {
    Activity,
    AlertTriangle,
    CheckCircle,
    Clock,
    FileText,
    HeartPulse,
    MapPin,
    Pill,
    ShieldAlert,
    ShieldCheck,
    Stethoscope,
    Thermometer,
    Zap
} from 'lucide-react';
import { clsx } from 'clsx';

export default function ClinicDashboard() {
    const { data: dashboard, isLoading } = useClinicDashboardOverview();

    const cardClass = "bg-[#161b22] border border-gray-800 rounded-2xl p-6 shadow-sm";

    if (isLoading || !dashboard) {
        return (
            <div className="flex items-center justify-center h-full min-h-[500px]">
                <div className="w-8 h-8 rounded-full animate-spin border-y-2 border-rose-500"></div>
            </div>
        );
    }

    const {
        hero, urgentAlerts, dailyLog, medications,
        incidents, immunizations, chronicConditions, inventory,
        aiInsights, mentalHealthReferrals, activeOutbreaks
    } = dashboard;

    const COLORS = ['#f43f5e', '#ec4899', '#d946ef', '#a855f7', '#8b5cf6', '#6366f1'];

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">

            {/* Top Hero: Clinic Pulse */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={clsx(cardClass, "border border-rose-900/50 bg-rose-950/10 relative overflow-hidden")}>
                    <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Urgent Alerts</p>
                            <h3 className="text-3xl font-black text-rose-500 mt-1 flex items-center gap-2">
                                {hero.urgentAlerts} <Zap size={20} />
                            </h3>
                        </div>
                        <div className="p-3 bg-rose-500/10 rounded-xl text-rose-500"><ShieldAlert size={28} /></div>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Clinic Visits Today</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.clinicVisitsToday}</h3>
                        </div>
                        <div className="p-3 bg-blue-500/10 rounded-xl text-blue-500"><Stethoscope size={24} /></div>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Meds Due Soon</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.medsDueSoon}</h3>
                        </div>
                        <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500"><Pill size={24} /></div>
                    </div>
                </div>

                <div className={clsx(cardClass, "flex items-center gap-4 bg-gradient-to-br from-emerald-900/20 to-[#161b22]")}>
                    <div className="relative w-14 h-14 shrink-0">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <path className="text-gray-800" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                            <path className="text-emerald-500 box-shadow-glow" strokeDasharray={hero.immunizationCompliancePercent + ", 100"} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center flex-col">
                            <span className="text-xs font-bold text-gray-100">{hero.immunizationCompliancePercent}%</span>
                        </div>
                    </div>
                    <div>
                        <h4 className="font-bold text-gray-100 text-sm">Vax Compliant</h4>
                        <p className="text-xs text-emerald-400 mt-0.5 font-medium">School-wide</p>
                    </div>
                </div>
            </div>

            {/* Row 1: Daily Log + Medications + Incident Heatmap (Proxy) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Daily Clinic Log */}
                <div className={clsx(cardClass, "lg:col-span-2")}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <FileText size={20} className="text-blue-400" /> Daily Clinic Log
                        </h3>
                        <button className="text-xs font-bold text-blue-400 hover:text-blue-300">View All</button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm whitespace-nowrap">
                            <thead className="text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-800/50 rounded-lg">
                                <tr>
                                    <th className="px-4 py-3 rounded-l-lg">Time</th>
                                    <th className="px-4 py-3">Student</th>
                                    <th className="px-4 py-3">Reason</th>
                                    <th className="px-4 py-3">Action</th>
                                    <th className="px-4 py-3 rounded-r-lg">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-800 text-gray-300">
                                {dailyLog.map((log) => (
                                    <tr key={log.id} className="hover:bg-[#21262d] transition-colors">
                                        <td className="px-4 py-3 font-mono text-xs">{log.time}</td>
                                        <td className="px-4 py-3 font-bold text-white">{log.studentName}</td>
                                        <td className="px-4 py-3">{log.reason}</td>
                                        <td className="px-4 py-3 text-gray-400">{log.actionTaken}</td>
                                        <td className="px-4 py-3">
                                            <span className={clsx(
                                                "px-2 py-1 rounded text-xs font-bold uppercase tracking-wider",
                                                log.status === 'Resolved' ? "bg-emerald-500/10 text-emerald-400" :
                                                    log.status === 'Sent Home' ? "bg-rose-500/10 text-rose-400" :
                                                        "bg-amber-500/10 text-amber-400"
                                            )}>
                                                {log.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Medications Schedule */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Pill size={20} className="text-amber-400" /> Medications Due
                    </h3>
                    <div className="space-y-3">
                        {medications.map(med => (
                            <div key={med.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl flex flex-col group hover:border-gray-700 transition-colors">
                                <div className="flex justify-between items-start mb-2">
                                    <div>
                                        <h4 className="font-bold text-white text-sm group-hover:text-amber-400 transition-colors">{med.studentName}</h4>
                                        <p className="text-xs text-gray-400 font-medium">{med.medication} • {med.dosage}</p>
                                    </div>
                                    <div className="flex flex-col items-end gap-1">
                                        <span className={clsx(
                                            "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                                            med.status === 'Dispensed' ? 'bg-emerald-500/10 text-emerald-500' :
                                                med.status === 'Missed' ? 'bg-rose-500/10 text-rose-500' : 'bg-amber-500/10 text-amber-500'
                                        )}>
                                            {med.status}
                                        </span>
                                        <span className="text-xs font-mono text-gray-500">{med.scheduledTime}</span>
                                    </div>
                                </div>
                                {med.status === 'Pending' && (
                                    <div className="grid grid-cols-2 gap-2 mt-2">
                                        <button className="py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-gray-900 transition-colors">Mark Dispensed</button>
                                        <button className="py-1.5 rounded-lg text-xs font-bold border border-gray-700 text-gray-400 hover:bg-gray-800 transition-colors">Remind</button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

            </div>

            {/* Row 2: Immunizations + Chronic + Screenings */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Immunizations Status */}
                <div className={clsx(cardClass, "flex flex-col")}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <ShieldCheck size={20} className="text-emerald-400" /> Immunization Checks
                    </h3>
                    <div className="flex-1 min-h-[200px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={immunizations} layout="vertical" margin={{ top: 0, right: 20, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#374151" />
                                <XAxis type="number" stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                                <YAxis dataKey="category" type="category" stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} width={100} />
                                <RechartsTooltip
                                    contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6' }}
                                    formatter={(value: number) => [value, 'Students']}
                                />
                                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                                    {immunizations.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={
                                            entry.category === 'Up to Date' ? '#10b981' :
                                                entry.category === 'Expiring < 30 Days' ? '#f59e0b' :
                                                    entry.category === 'Overdue' ? '#ef4444' : '#6b7280'
                                        } />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Chronic Conditions */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <HeartPulse size={20} className="text-rose-400" /> Chronic Conditions
                    </h3>
                    <div className="h-48 relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={chronicConditions}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={45}
                                    outerRadius={75}
                                    paddingAngle={3}
                                    dataKey="count"
                                    stroke="none"
                                >
                                    {chronicConditions.map((_, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <RechartsTooltip
                                    contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6' }}
                                    formatter={(value: number) => [value, 'Students']}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-3 mt-4">
                        {chronicConditions.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                                <span className="text-xs text-gray-300 font-medium truncate">{item.condition}</span>
                                <span className="text-xs text-gray-500 ml-auto">{item.count}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Incident Heatmap Abstracted to bubbles */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <MapPin size={20} className="text-indigo-400" /> Injury Locations
                    </h3>
                    <div className="h-48 relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                                <XAxis dataKey="location" name="Location" stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(val) => val.substring(0, 3)} />
                                <YAxis dataKey="count" name="Count" stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                                <ZAxis dataKey="count" range={[50, 400]} name="Score" />
                                <RechartsTooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6' }} />
                                <Scatter name="Incidents" data={incidents} fill="#8b5cf6" />
                            </ScatterChart>
                        </ResponsiveContainer>
                    </div>
                </div>

            </div>

            {/* Row 3: Insights + Inventory + Optionals */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Assistant Insights */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-pink-400">✨ Health AI</span>
                    </h3>
                    <div className="space-y-4">
                        {aiInsights.map((insight, idx) => (
                            <div key={idx} className="p-4 bg-gray-800/50 rounded-xl border border-gray-700/50 relative overflow-hidden">
                                <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-rose-500 to-pink-500"></div>
                                <p className="text-sm text-gray-300 pl-2 leading-relaxed">{insight}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Inventory Low Stock */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Thermometer size={20} className="text-gray-400" /> Inventory Watchlist
                    </h3>
                    <div className="space-y-3">
                        {inventory.map(item => (
                            <div key={item.id} className="flex justify-between items-center p-3 border border-gray-800 bg-[#0d1117] rounded-xl">
                                <div>
                                    <p className="font-bold text-gray-200 text-sm">{item.itemName}</p>
                                    <p className="text-[10px] text-gray-500 uppercase tracking-wider mt-0.5">Threshold: {item.threshold}</p>
                                </div>
                                <div className="text-right">
                                    <p className={clsx("font-black text-sm", item.status === 'Critical' ? 'text-rose-500' : item.status === 'Low' ? 'text-amber-500' : 'text-emerald-500')}>
                                        {item.stock} left
                                    </p>
                                    <p className={clsx("text-[10px] uppercase font-bold tracking-wider",
                                        item.status === 'Critical' ? 'text-rose-500' : item.status === 'Low' ? 'text-amber-500' : 'text-emerald-500'
                                    )}>{item.status}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Optionals Block */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Activity size={20} className="text-teal-400" /> Optionals & Referrals
                    </h3>

                    <div className="p-4 bg-gradient-to-br from-teal-900/30 to-emerald-900/20 border border-teal-500/30 rounded-xl mb-4">
                        <div className="flex items-center gap-2 mb-3">
                            <Activity size={16} className="text-teal-400" />
                            <h4 className="font-bold text-sm text-teal-300">Mental Health Referrals</h4>
                        </div>
                        <div className="flex justify-between items-end">
                            <div>
                                <p className="text-3xl font-black text-white">{mentalHealthReferrals}</p>
                                <p className="text-[10px] text-teal-400 uppercase tracking-wider font-bold">In past 30 days</p>
                            </div>
                            <div className="text-right">
                                <button className="px-3 py-1.5 rounded bg-teal-500/10 text-teal-300 font-bold text-xs hover:bg-teal-500/20 transition-colors">View Log</button>
                            </div>
                        </div>
                    </div>

                    <div className="p-3 border border-gray-800 rounded-xl bg-[#0d1117] relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-12 h-12 bg-rose-500/10 rounded-bl-full pointer-events-none" />
                        <h4 className="font-bold text-sm text-gray-200 mb-2">Active Outbreaks</h4>
                        <div className="flex flex-wrap gap-2">
                            {activeOutbreaks.map((ob, i) => (
                                <span key={i} className="px-2 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase bg-rose-500/20 text-rose-300">
                                    {ob}
                                </span>
                            ))}
                        </div>
                    </div>

                </div>

            </div>

        </div>
    );
}
