import { useLibrarianDashboardOverview } from '../../hooks/useLibrarianDashboard';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
    LineChart, Line, PieChart, Pie, Cell
} from 'recharts';
import {
    Book,
    BookOpen,
    Clock,
    DollarSign,
    AlertCircle,
    Sparkles,
    TrendingUp,
    Users,
    Package,
    Search,
    QrCode,
    RotateCcw,
    BookMarked,
    Library,
    CheckCircle2,
    AlertTriangle,
    Smartphone,
    Monitor
} from 'lucide-react';
import { clsx } from 'clsx';

export default function LibrarianDashboard() {
    const { data: dashboard, isLoading } = useLibrarianDashboardOverview();

    const cardClass = "bg-[#161b22] border border-gray-800 rounded-2xl p-6 shadow-sm";

    if (isLoading || !dashboard) {
        return (
            <div className="flex items-center justify-center h-full min-h-[500px]">
                <div className="w-8 h-8 rounded-full animate-spin border-y-2 border-pink-500"></div>
            </div>
        );
    }

    const {
        hero, recentCirculation, holdsQueue, overdueItems,
        catalogPreview, inventory, trendingItems, genreStats,
        aiInsights, digitalResources
    } = dashboard;

    const COLORS = ['#ec4899', '#8b5cf6', '#6366f1', '#06b6d4', '#10b981', '#f59e0b'];

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">

            {/* Top Hero: Library Pulse */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* Today's Circulation */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Today's Circulation</p>
                            <div className="flex items-baseline gap-2 mt-1">
                                <h3 className="text-3xl font-black text-emerald-500">{hero.checkoutsToday}</h3>
                                <span className="text-sm text-gray-400">/ {hero.checkinsToday} in</span>
                            </div>
                        </div>
                        <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-500"><BookOpen size={28} /></div>
                    </div>
                    <div className="h-10 mt-3">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={hero.circulationSparkline.map((v, i) => ({ i, v }))}>
                                <Line type="monotone" dataKey="v" stroke="#10b981" strokeWidth={2} dot={false} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Overdue Items */}
                <div className={clsx(cardClass, "border border-rose-900/50 bg-rose-950/10")}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Overdue Items</p>
                            <h3 className="text-2xl font-black text-rose-500 mt-1">{hero.overdueCount}</h3>
                            <p className="text-xs text-rose-400 mt-1">${hero.totalFines.toFixed(2)} in fines</p>
                        </div>
                        <div className="p-3 bg-rose-500/10 rounded-xl text-rose-500"><AlertCircle size={24} /></div>
                    </div>
                    <button className="mt-3 w-full py-1.5 rounded-lg text-xs font-bold bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 transition-colors">
                        Send Reminders
                    </button>
                </div>

                {/* Holds Ready */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Holds Ready</p>
                            <h3 className="text-2xl font-black text-amber-500 mt-1">{hero.holdsReady}</h3>
                            <p className="text-xs text-gray-500 mt-1">Awaiting pickup</p>
                        </div>
                        <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500"><BookMarked size={24} /></div>
                    </div>
                </div>

                {/* Collection Usage */}
                <div className={clsx(cardClass, "flex items-center gap-4 bg-gradient-to-br from-purple-900/20 to-[#161b22]")}>
                    <div className="relative w-14 h-14 shrink-0">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <path className="text-gray-800" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                            <path className="text-purple-500 box-shadow-glow" strokeDasharray={`${hero.digitalUsagePercent}, 100`} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center flex-col">
                            <span className="text-xs font-bold text-gray-100">{hero.digitalUsagePercent}%</span>
                        </div>
                    </div>
                    <div>
                        <h4 className="font-bold text-gray-100 text-sm">Digital Usage</h4>
                        <p className="text-xs text-purple-400 mt-0.5 font-medium">Of total circulation</p>
                    </div>
                </div>

                {/* Quick Scanner Stub */}
                <div className={clsx(cardClass, "flex flex-col justify-center items-center text-center bg-gradient-to-br from-pink-900/20 to-[#161b22]")}>
                    <div className="w-12 h-12 rounded-xl bg-pink-500/10 flex items-center justify-center mb-2">
                        <QrCode size={24} className="text-pink-400" />
                    </div>
                    <h4 className="font-bold text-gray-100 text-sm">Quick Scan</h4>
                    <p className="text-xs text-gray-400 mb-2">Barcode / QR</p>
                    <button className="px-4 py-1.5 rounded-lg text-xs font-bold bg-pink-500/20 text-pink-300 hover:bg-pink-500/30 transition-colors">
                        Checkout
                    </button>
                </div>
            </div>

            {/* Row 1: Circulation Desk + Holds + Overdues */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Quick Circulation Desk */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <RotateCcw size={20} className="text-emerald-400" /> Recent Circulation
                        </h3>
                    </div>
                    <div className="space-y-3">
                        {recentCirculation.map((item) => (
                            <div key={item.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl flex items-center gap-3">
                                <div className={clsx(
                                    "w-10 h-10 rounded-lg flex items-center justify-center shrink-0",
                                    item.action === 'Checkout' ? 'bg-emerald-500/10' :
                                        item.action === 'Checkin' ? 'bg-blue-500/10' : 'bg-amber-500/10'
                                )}>
                                    {item.action === 'Checkout' && <BookOpen size={18} className="text-emerald-400" />}
                                    {item.action === 'Checkin' && <RotateCcw size={18} className="text-blue-400" />}
                                    {item.action === 'Renewal' && <Clock size={18} className="text-amber-400" />}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-white text-sm truncate">{item.itemTitle}</h4>
                                    <p className="text-xs text-gray-400">{item.patronName} • {item.patronType}</p>
                                </div>
                                <div className="text-right">
                                    <span className={clsx(
                                        "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                                        item.action === 'Checkout' ? 'bg-emerald-500/20 text-emerald-400' :
                                            item.action === 'Checkin' ? 'bg-blue-500/20 text-blue-400' :
                                                'bg-amber-500/20 text-amber-400'
                                    )}>
                                        {item.action}
                                    </span>
                                    <p className="text-[10px] text-gray-500 mt-1">{item.timestamp}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="mt-4 p-3 border border-dashed border-gray-700 rounded-xl bg-gray-800/30">
                        <div className="flex items-center gap-2">
                            <Search size={16} className="text-gray-500" />
                            <input
                                type="text"
                                placeholder="Scan barcode or search patron..."
                                className="flex-1 bg-transparent text-sm text-gray-200 placeholder-gray-500 focus:outline-none"
                            />
                        </div>
                    </div>
                </div>

                {/* Live Holds Queue */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <BookMarked size={20} className="text-amber-400" /> Holds & Reservations
                        </h3>
                        <span className="text-xs text-gray-400">{holdsQueue.filter(h => h.status === 'Ready').length} ready</span>
                    </div>
                    <div className="space-y-3">
                        {holdsQueue.map((hold) => (
                            <div key={hold.id} className={clsx(
                                "p-3 border rounded-xl",
                                hold.status === 'Ready' ? 'border-amber-500/30 bg-amber-950/10' : 'border-gray-800 bg-[#0d1117]'
                            )}>
                                <div className="flex justify-between items-start mb-2">
                                    <h4 className="font-bold text-white text-sm line-clamp-1">{hold.itemTitle}</h4>
                                    <span className={clsx(
                                        "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                                        hold.status === 'Ready' ? 'bg-amber-500/20 text-amber-400' :
                                            hold.status === 'Pending' ? 'bg-gray-700 text-gray-300' :
                                                'bg-rose-500/20 text-rose-400'
                                    )}>
                                        {hold.status}
                                    </span>
                                </div>
                                <p className="text-xs text-gray-400">{hold.author}</p>
                                <div className="flex justify-between items-center mt-2">
                                    <span className="text-xs text-gray-300">{hold.patronName}</span>
                                    <div className="flex items-center gap-2">
                                        {hold.position && (
                                            <span className="text-[10px] text-gray-500">#{hold.position} in queue</span>
                                        )}
                                        <span className="text-[10px] text-gray-500">{hold.holdDate}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Overdue & Fine Management */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <DollarSign size={20} className="text-rose-400" /> Overdues & Fines
                        </h3>
                        <button className="text-xs font-bold text-rose-400 hover:text-rose-300">Waive</button>
                    </div>
                    <div className="space-y-3">
                        {overdueItems.map((item) => (
                            <div key={item.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl">
                                <div className="flex justify-between items-start mb-2">
                                    <div>
                                        <h4 className="font-bold text-white text-sm line-clamp-1">{item.itemTitle}</h4>
                                        <p className="text-xs text-gray-400">{item.patronName} • {item.patronType}</p>
                                    </div>
                                    <span className="text-rose-400 font-bold text-sm">${item.fineAmount.toFixed(2)}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Clock size={12} className="text-rose-400" />
                                        <span className="text-xs text-rose-400">{item.daysOverdue} days overdue</span>
                                    </div>
                                    <span className="text-[10px] text-gray-500">Due: {item.dueDate}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

            </div>

            {/* Row 2: Catalog + Inventory + Trending */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Catalog Quick Search */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <Search size={20} className="text-blue-400" /> Catalog Preview
                        </h3>
                    </div>
                    <div className="space-y-3">
                        {catalogPreview.map((item) => (
                            <div key={item.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl flex gap-3">
                                <div className="w-12 h-16 bg-gradient-to-br from-blue-900/50 to-purple-900/50 rounded flex items-center justify-center shrink-0">
                                    <Book size={24} className="text-gray-400" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-white text-sm line-clamp-1">{item.title}</h4>
                                    <p className="text-xs text-gray-400">{item.author}</p>
                                    <p className="text-[10px] text-gray-500 mt-1">{item.genre}</p>
                                    <div className="flex items-center gap-2 mt-2">
                                        <span className={clsx(
                                            "px-2 py-0.5 rounded text-[10px] font-bold",
                                            item.availability === 'Available' ? 'bg-emerald-500/20 text-emerald-400' :
                                                item.availability === 'Checked Out' ? 'bg-rose-500/20 text-rose-400' :
                                                    'bg-amber-500/20 text-amber-400'
                                        )}>
                                            {item.availability}
                                        </span>
                                        <span className="text-[10px] text-gray-500">{item.copiesAvailable}/{item.copiesTotal} copies</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Inventory Snapshot */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <Package size={20} className="text-purple-400" /> Inventory
                        </h3>
                    </div>
                    <div className="space-y-3">
                        {inventory.map((cat) => (
                            <div key={cat.category} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl">
                                <div className="flex justify-between items-start mb-2">
                                    <div>
                                        <h4 className="font-bold text-white text-sm">{cat.category}</h4>
                                        <p className="text-xs text-gray-400">{cat.totalItems} items • {cat.checkedOut} out</p>
                                    </div>
                                    {cat.lowStock && (
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-400">Low Stock</span>
                                    )}
                                </div>
                                <div className="mt-2">
                                    <div className="flex justify-between text-xs mb-1">
                                        <span className="text-gray-400">Shelf-read</span>
                                        <span className="text-gray-200 font-bold">{cat.shelfReadPercent}%</span>
                                    </div>
                                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                                        <div
                                            className={clsx(
                                                "h-full rounded-full transition-all",
                                                cat.shelfReadPercent >= 90 ? 'bg-emerald-500' :
                                                    cat.shelfReadPercent >= 80 ? 'bg-amber-500' : 'bg-rose-500'
                                            )}
                                            style={{ width: `${cat.shelfReadPercent}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Popular & Trending */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <TrendingUp size={20} className="text-pink-400" /> Trending Items
                        </h3>
                    </div>
                    <div className="space-y-3">
                        {trendingItems.map((item, idx) => (
                            <div key={idx} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-pink-500/10 flex items-center justify-center shrink-0">
                                    <span className="text-pink-400 font-bold text-sm">{idx + 1}</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-white text-sm line-clamp-1">{item.title}</h4>
                                    <p className="text-xs text-gray-400">{item.author}</p>
                                </div>
                                <div className="text-right">
                                    <div className="flex items-center gap-1">
                                        <span className="text-sm font-bold text-gray-200">{item.checkouts}</span>
                                        {item.trend === 'up' && <TrendingUp size={14} className="text-emerald-400" />}
                                        {item.trend === 'down' && <TrendingUp size={14} className="text-rose-400 rotate-180" />}
                                        {item.trend === 'stable' && <span className="text-gray-400">−</span>}
                                    </div>
                                    <span className="text-[10px] text-gray-500">checkouts</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

            </div>

            {/* Row 3: Reading Analytics + AI Insights + Digital Resources */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Reading Analytics */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <Library size={20} className="text-indigo-400" /> Genre Analytics
                        </h3>
                    </div>
                    <div className="h-48 relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={genreStats} layout="vertical" margin={{ top: 0, right: 20, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#374151" />
                                <XAxis type="number" stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                                <YAxis dataKey="genre" type="category" stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} width={70} />
                                <RechartsTooltip
                                    contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6' }}
                                />
                                <Bar dataKey="circulationCount" radius={[0, 4, 4, 0]}>
                                    {genreStats.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* AI Library Insights */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Sparkles size={20} className="text-pink-400" /> AI Library Insights
                    </h3>
                    <div className="space-y-4">
                        {aiInsights.map((insight, idx) => (
                            <div key={idx} className={clsx(
                                "p-4 rounded-xl border relative overflow-hidden",
                                insight.type === 'alert' ? 'bg-rose-950/20 border-rose-500/30' :
                                    insight.type === 'opportunity' ? 'bg-emerald-950/20 border-emerald-500/30' :
                                        'bg-indigo-950/20 border-indigo-500/30'
                            )}>
                                <div className={clsx(
                                    "absolute top-0 left-0 w-1 h-full",
                                    insight.type === 'alert' ? 'bg-rose-500' :
                                        insight.type === 'opportunity' ? 'bg-emerald-500' :
                                            'bg-indigo-500'
                                )} />
                                <div className="flex items-start gap-2 pl-2">
                                    {insight.type === 'alert' && <AlertTriangle size={16} className="text-rose-400 shrink-0 mt-0.5" />}
                                    {insight.type === 'opportunity' && <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-0.5" />}
                                    {insight.type === 'trend' && <TrendingUp size={16} className="text-indigo-400 shrink-0 mt-0.5" />}
                                    <p className="text-sm text-gray-300 leading-relaxed">{insight.message}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Digital Resource Access */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <Monitor size={20} className="text-cyan-400" /> Digital Resources
                        </h3>
                    </div>
                    <div className="space-y-3">
                        {digitalResources.map((resource) => (
                            <div key={resource.name} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl">
                                <div className="flex justify-between items-start mb-2">
                                    <h4 className="font-bold text-white text-sm">{resource.name}</h4>
                                    <div className="flex items-center gap-1">
                                        {resource.trend > 0 && <TrendingUp size={12} className="text-emerald-400" />}
                                        {resource.trend < 0 && <TrendingUp size={12} className="text-rose-400 rotate-180" />}
                                        <span className={clsx(
                                            "text-xs font-bold",
                                            resource.trend > 0 ? 'text-emerald-400' : resource.trend < 0 ? 'text-rose-400' : 'text-gray-400'
                                        )}>
                                            {resource.trend > 0 ? '+' : ''}{resource.trend}%
                                        </span>
                                    </div>
                                </div>
                                <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-2">
                                        <Smartphone size={12} className="text-gray-500" />
                                        <span className="text-gray-400">{resource.accessCount.toLocaleString()} accesses</span>
                                    </div>
                                    <span className="text-gray-500">{resource.activeUsers} active</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

            </div>

        </div>
    );
}
