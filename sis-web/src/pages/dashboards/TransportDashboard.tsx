import { useTransportDashboardOverview } from '../../hooks/useTransportDashboard';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
    ScatterChart, Scatter, ZAxis, Cell
} from 'recharts';
import {
    AlertTriangle,
    BusFront,
    CheckCircle,
    Clock,
    Flame,
    Gauge,
    MapPin,
    RadioTower,
    ShieldCheck,
    Smartphone,
    TrendingUp,
    Users,
    Wrench
} from 'lucide-react';
import { clsx } from 'clsx';

export default function TransportDashboard() {
    const { data: dashboard, isLoading } = useTransportDashboardOverview();

    const cardClass = "bg-[#161b22] border border-gray-800 rounded-2xl p-6 shadow-sm";

    if (isLoading || !dashboard) {
        return (
            <div className="flex items-center justify-center h-full min-h-[500px]">
                <div className="w-8 h-8 rounded-full animate-spin border-y-2 border-yellow-500"></div>
            </div>
        );
    }

    const {
        hero, liveFleet, busStatuses, incidents, manifests,
        drivers, maintenanceAlerts, aiInsights,
        parentAlertQueue, routeOptimizationSavings, fuelEfficiencyStr
    } = dashboard;

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">

            {/* Top Hero: Fleet Pulse */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Active Fleet</p>
                            <h3 className="text-3xl font-black text-white mt-1">{hero.activeFleetCount}</h3>
                        </div>
                        <div className="p-3 bg-blue-500/10 rounded-xl text-blue-500"><BusFront size={28} /></div>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Current Delays</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.currentDelaysMins} <span className="text-sm font-medium text-gray-500">mins</span></h3>
                        </div>
                        <div className="p-3 bg-rose-500/10 rounded-xl text-rose-500"><Clock size={24} /></div>
                    </div>
                </div>

                <div className={clsx(cardClass, "flex items-center gap-4 bg-gradient-to-br from-emerald-900/20 to-[#161b22]")}>
                    <div className="relative w-14 h-14 shrink-0">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <path className="text-gray-800" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                            <path className="text-emerald-500 box-shadow-glow" strokeDasharray={hero.pickupCoveragePercent + ", 100"} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center flex-col">
                            <span className="text-xs font-bold text-gray-100">{hero.pickupCoveragePercent}%</span>
                        </div>
                    </div>
                    <div>
                        <h4 className="font-bold text-gray-100 text-sm">Pickup Coverage</h4>
                        <p className="text-xs text-emerald-400 mt-0.5 font-medium">Completed</p>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Safety Score</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.safetyScore} <span className="text-sm font-medium text-emerald-500">↑</span></h3>
                        </div>
                        <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-500"><ShieldCheck size={24} /></div>
                    </div>
                </div>
            </div>

            {/* Row 1: Live Maps Proxy + Bus Status + Incident Feed */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Abstract "Map" Area (Scatter Proxy) */}
                <div className={clsx(cardClass, "lg:col-span-1")}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <MapPin size={20} className="text-yellow-400" /> Live Fleet Radar
                    </h3>
                    <div className="h-48 relative bg-[#0d1117] rounded-xl border border-gray-800 p-2 overflow-hidden">
                        <div className="absolute inset-0 bg-[url('https://maps.wikimedia.org/osm-intl/12/653/1582.png')] opacity-10 grayscale mix-blend-overlay"></div>
                        <ResponsiveContainer width="100%" height="100%">
                            <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
                                <XAxis type="number" dataKey="lng" name="Lon" domain={[-118.26, -118.23]} hide />
                                <YAxis type="number" dataKey="lat" name="Lat" domain={[34.04, 34.06]} hide />
                                <RechartsTooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6' }} />
                                <Scatter name="Buses" data={liveFleet}>
                                    {liveFleet.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.status === 'On Time' ? '#10b981' : entry.status === 'Delayed' ? '#f59e0b' : '#ef4444'} />
                                    ))}
                                </Scatter>
                            </ScatterChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-4 text-xs font-bold">
                        <span className="flex items-center gap-1.5 text-gray-400"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> On Time</span>
                        <span className="flex items-center gap-1.5 text-gray-400"><div className="w-2 h-2 rounded-full bg-amber-500"></div> Delayed</span>
                        <span className="flex items-center gap-1.5 text-gray-400"><div className="w-2 h-2 rounded-full bg-rose-500"></div> Incident</span>
                    </div>
                </div>

                {/* Bus Status Cards */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <RadioTower size={20} className="text-emerald-400" /> Fleet Telemetry
                    </h3>
                    <div className="space-y-3">
                        {busStatuses.map(bus => (
                            <div key={bus.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl flex items-center justify-between group hover:border-gray-700 transition-colors">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h4 className="font-bold text-white text-sm group-hover:text-yellow-400 transition-colors">Bus {bus.busNumber}</h4>
                                        <span className={clsx(
                                            "px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider",
                                            bus.status === 'On Time' ? 'bg-emerald-500/10 text-emerald-500' :
                                                bus.status === 'Delayed' ? 'bg-amber-500/10 text-amber-500' : 'bg-rose-500/10 text-rose-500'
                                        )}>
                                            {bus.status}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-400 mt-0.5">{bus.route} • ETA: {bus.eta}</p>
                                </div>
                                <div className="text-right">
                                    <span className="text-sm font-black text-gray-200">{bus.occupancy}%</span>
                                    <p className="text-[10px] text-gray-500 uppercase font-bold tracking-wider">Full</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Delay & Incident Feed */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <AlertTriangle size={20} className="text-rose-400" /> Active Incidents
                    </h3>
                    <div className="space-y-4">
                        {incidents.map(inc => (
                            <div key={inc.id} className={clsx(
                                "p-3 border rounded-xl",
                                inc.severity === 'High' ? "border-rose-900/50 bg-rose-950/20" : "border-amber-900/50 bg-amber-950/20"
                            )}>
                                <div className="flex items-center justify-between mb-1">
                                    <span className={clsx("font-bold text-sm", inc.severity === 'High' ? 'text-rose-400' : 'text-amber-400')}>
                                        Bus {inc.busNumber}
                                    </span>
                                    <span className="text-xs text-gray-500 font-mono">{inc.time}</span>
                                </div>
                                <p className="text-sm text-gray-300">{inc.issue}</p>
                            </div>
                        ))}
                        {incidents.length === 0 && (
                            <div className="flex items-center justify-center p-6 border border-gray-800 border-dashed rounded-xl">
                                <p className="text-sm text-gray-500">No active incidents</p>
                            </div>
                        )}
                    </div>
                </div>

            </div>

            {/* Row 2: Manifest Grid + Driver Kanban */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* Daily Manifest Grid */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <Users size={20} className="text-blue-400" /> Route Manifests
                        </h3>
                        <button className="text-xs font-bold text-blue-400 hover:text-blue-300">Generate Report</button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm whitespace-nowrap">
                            <thead className="text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-800/50 rounded-lg">
                                <tr>
                                    <th className="px-4 py-3 rounded-l-lg">Route</th>
                                    <th className="px-4 py-3">Bus</th>
                                    <th className="px-4 py-3">Boarding</th>
                                    <th className="px-4 py-3 rounded-r-lg">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-800 text-gray-300">
                                {manifests.map((man) => (
                                    <tr key={man.id} className="hover:bg-[#21262d] transition-colors">
                                        <td className="px-4 py-3 font-bold text-white">{man.route}</td>
                                        <td className="px-4 py-3 font-mono text-gray-400">{man.assignedBus}</td>
                                        <td className="px-4 py-3">
                                            {man.boardingCount} <span className="text-gray-500">/ {man.totalCapacity}</span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={clsx(
                                                "px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider",
                                                man.status === 'Completed' ? "bg-emerald-500/10 text-emerald-400" :
                                                    man.status === 'In Progress' ? "bg-blue-500/10 text-blue-400" :
                                                        "bg-gray-800 text-gray-400"
                                            )}>
                                                {man.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Driver Assignments */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <BusFront size={20} className="text-purple-400" /> Driver Assignments
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                        {drivers.map(driver => (
                            <div key={driver.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl relative overflow-hidden">
                                <div className={clsx(
                                    "absolute top-0 right-0 w-16 h-16 rounded-bl-full pointer-events-none opacity-20",
                                    driver.shiftStatus === 'Active' ? 'bg-emerald-500' :
                                        driver.shiftStatus === 'On Break' ? 'bg-amber-500' : 'bg-gray-500'
                                )} />
                                <h4 className="font-bold text-gray-200 text-sm mb-1">{driver.driverName}</h4>
                                <p className="text-xs text-purple-400 font-medium">{driver.assignedRoute}</p>
                                <span className={clsx(
                                    "inline-block mt-3 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                                    driver.shiftStatus === 'Active' ? "bg-emerald-500/10 text-emerald-400" :
                                        driver.shiftStatus === 'On Break' ? "bg-amber-500/10 text-amber-400" :
                                            "bg-gray-800 text-gray-400"
                                )}>
                                    {driver.shiftStatus}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

            </div>

            {/* Row 3: Insights + Maintenance + Optionals */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* AI Routing Insights */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-amber-500">✨ AI Routing Insights</span>
                    </h3>
                    <div className="space-y-4">
                        {aiInsights.map((insight, idx) => (
                            <div key={idx} className="p-4 bg-gray-800/50 rounded-xl border border-gray-700/50 relative overflow-hidden">
                                <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-yellow-500 to-amber-600"></div>
                                <p className="text-sm text-gray-300 pl-2 leading-relaxed">{insight}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Maintenance Log Quick View */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Wrench size={20} className="text-gray-400" /> Maintenance Queue
                    </h3>
                    <div className="space-y-3">
                        {maintenanceAlerts.map(alert => (
                            <div key={alert.id} className="flex items-center justify-between p-3 border border-gray-800 bg-[#0d1117] rounded-xl hover:border-gray-700 transition-colors">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <p className={clsx("font-bold text-sm", alert.severity === 'Critical' ? 'text-rose-400' : 'text-gray-200')}>
                                            Bus {alert.busNumber}
                                        </p>
                                        <span className={clsx(
                                            "px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider",
                                            alert.severity === 'Critical' ? 'bg-rose-500/10 text-rose-500' :
                                                alert.severity === 'Warning' ? 'bg-amber-500/10 text-amber-500' :
                                                    'bg-blue-500/10 text-blue-500'
                                        )}>
                                            {alert.severity}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-400 mt-1">{alert.faultDescription}</p>
                                </div>
                                <div className="text-right text-[10px] text-gray-500 uppercase tracking-wider font-bold">
                                    By: {alert.reportedBy}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Optionals Block */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <TrendingUp size={20} className="text-emerald-400" /> Fleet Analytics
                    </h3>

                    <div className="p-4 bg-gradient-to-br from-emerald-900/30 to-teal-900/20 border border-emerald-500/30 rounded-xl mb-4">
                        <div className="flex items-center gap-2 mb-3">
                            <TrendingUp size={16} className="text-emerald-400" />
                            <h4 className="font-bold text-sm text-emerald-300">Optimization Savings</h4>
                        </div>
                        <div className="flex justify-between items-end">
                            <div>
                                <p className="text-3xl font-black text-white">{routeOptimizationSavings}%</p>
                                <p className="text-[10px] text-emerald-400 uppercase tracking-wider font-bold">Opex Reduction Est.</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="p-3 border border-gray-800 rounded-xl bg-[#0d1117] flex flex-col items-center justify-center text-center">
                            <Smartphone size={20} className="text-indigo-400 mb-1" />
                            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Parent Sms Queue</span>
                            <span className="text-lg font-black text-white mt-0.5">{parentAlertQueue}</span>
                        </div>
                        <div className="p-3 border border-gray-800 rounded-xl bg-[#0d1117] flex flex-col items-center justify-center text-center">
                            <Flame size={20} className="text-orange-400 mb-1" />
                            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Avg Efficiency</span>
                            <span className="text-sm font-black text-white mt-0.5">{fuelEfficiencyStr}</span>
                        </div>
                    </div>
                </div>

            </div>

        </div>
    );
}
