import { useParentDashboardOverview } from '../../hooks/useParentDashboard';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import {
  Users,
  AlertTriangle,
  CreditCard,
  Calendar as CalendarIcon,
  MessageSquare,
  TrendingUp,
  Activity,
  CheckCircle,
  FileText,
  Clock,
  ChevronRight,
  Bus,
  Coffee,
  Book,
  PenTool,
  MessageCircle,
  ShieldCheck,
  Star,
  ThumbsDown
} from 'lucide-react';
import { clsx } from 'clsx';

export default function ParentDashboard() {
  const { data: dashboard, isLoading } = useParentDashboardOverview();

  // Ensuring 2026 dark mode compliance as the designated baseline
  const cardClass = "bg-[#161b22] border border-gray-800 rounded-2xl p-6 shadow-sm";

  if (isLoading || !dashboard) {
    return (
      <div className="flex items-center justify-center h-full min-h-[500px]">
        <div className="w-8 h-8 rounded-full animate-spin border-y-2 border-indigo-500"></div>
      </div>
    );
  }

  const { childrenSummaries, familyAggregates, criticalAlerts, gpaTrends, ledger, calendar, aiInsights, behaviorSummary, operations } = dashboard;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Hero: Per-child summary cards + Family aggregates */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

        {/* Child Cards */}
        <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
          {childrenSummaries.map(child => (
            <div key={child.id} className={clsx(cardClass, "relative overflow-hidden group hover:border-indigo-500/50 transition-colors")}>
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <Users size={64} />
              </div>
              <div className="flex items-start justify-between relative z-10">
                <div>
                  <h3 className="text-xl font-bold text-gray-100">{child.name}</h3>
                  <p className="text-indigo-400 font-medium">{child.grade}</p>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-black text-gray-100">{child.gpa.toFixed(2)}</div>
                  <p className="text-xs text-gray-400">Current GPA</p>
                </div>
              </div>
              <div className="mt-6 flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <Activity size={16} className={child.attendancePercent > 95 ? "text-emerald-400" : "text-amber-400"} />
                  <span className="text-gray-300">{child.attendancePercent}% Attendance</span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex flex-col text-xs space-y-1 mt-2">
                    {behaviorSummary?.find(b => b.childId === child.id) && (
                      <span className="flex items-center text-gray-400">
                        <Star size={12} className="text-amber-400 mr-1" />
                        {behaviorSummary.find(b => b.childId === child.id)?.merits} Merits
                        <span className="mx-2">|</span>
                        <ThumbsDown size={12} className="text-red-400 mr-1" />
                        {behaviorSummary.find(b => b.childId === child.id)?.demerits} Demerits
                      </span>
                    )}
                  </div>
                  <button className="flex items-center text-sm px-2 py-1 rounded text-indigo-400 hover:bg-indigo-900/20 hover:text-indigo-300 transition-colors mt-2">
                    Full Profile <ChevronRight size={16} className="ml-1" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Family Aggregates */}
        <div className={clsx(cardClass, "bg-gradient-to-br from-[#161b22] to-indigo-900/20")}>
          <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
            <CreditCard size={20} className="text-indigo-400" />
            Family Aggregates
          </h3>
          <div className="space-y-6">
            <div>
              <p className="text-sm text-gray-400 mb-1">Average Attendance</p>
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-gray-800 rounded-full h-2">
                  <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${familyAggregates.averageAttendance}%` }}></div>
                </div>
                <span className="text-sm font-bold text-gray-200">{familyAggregates.averageAttendance}%</span>
              </div>
            </div>
            <div>
              <p className="text-sm text-gray-400 mb-1">Total Fees Due This Month</p>
              <div className="flex items-end justify-between">
                <span className="text-2xl font-black text-white">${familyAggregates.totalFeesDueThisMonth.toLocaleString()}</span>
                <span className="text-sm text-amber-400 font-medium">Due in {familyAggregates.dueDays} days</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 1: Critical Alerts + AI Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Critical Alerts Feed */}
        <div className={clsx(cardClass, "lg:col-span-2")}>
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
              <AlertTriangle size={20} className="text-amber-500" />
              Critical Alerts Feed
            </h3>
            <span className="bg-red-500/10 text-red-500 text-xs font-bold px-2.5 py-1 rounded-full border border-red-500/20">
              {criticalAlerts.filter(a => !a.isRead).length} Unread
            </span>
          </div>
          <div className="space-y-3">
            {criticalAlerts.map(alert => (
              <div key={alert.id} className={clsx("p-4 rounded-xl border flex items-start gap-4 transition-colors", alert.isRead ? "bg-[#0d1117] border-gray-800 opacity-70" : "bg-amber-500/5 border-amber-500/30")}>
                <div className={clsx("p-2 rounded-full shrink-0", alert.type === 'Fee' ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400")}>
                  {alert.type === 'Fee' ? <CreditCard size={18} /> : <Activity size={18} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="font-semibold text-gray-200 truncate">{alert.title}</h4>
                    <span className="text-xs text-gray-500 shrink-0">{new Date(alert.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="text-sm text-gray-400 mb-3">{alert.message}</p>
                  <div className="flex items-center gap-2">
                    {!alert.isRead && (
                      <button className="h-8 text-xs px-3 rounded-md bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors flex items-center">
                        <CheckCircle size={14} className="mr-1.5" /> Mark Read
                      </button>
                    )}
                    <button className="h-8 text-xs px-3 rounded-md border border-gray-700 hover:bg-gray-800 text-gray-300 transition-colors flex items-center">
                      <MessageSquare size={14} className="mr-1.5" /> Contact Staff
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Family Insights */}
        <div className={clsx(cardClass, "bg-gradient-to-b from-indigo-900/10 to-[#161b22]")}>
          <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">✨ AI Insights</span>
          </h3>
          <div className="space-y-4">
            {aiInsights.map((insight, idx) => (
              <div key={idx} className="p-4 bg-gray-800/50 rounded-xl border border-gray-700/50 relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-indigo-500 to-purple-500"></div>
                <p className="text-sm text-gray-300 pl-2 leading-relaxed">{insight}</p>
              </div>
            ))}
          </div>
          <div className="mt-6">
            <h4 className="text-sm font-semibold text-gray-400 mb-3 uppercase tracking-wider">Quick Actions</h4>
            <div className="grid grid-cols-2 gap-2">
              <button className="flex justify-start items-center text-left px-3 py-2.5 rounded-md border border-gray-700 hover:bg-gray-800 text-gray-200 transition-colors">
                <FileText size={16} className="mr-2 text-indigo-400 shrink-0" />
                <span className="text-xs truncate">Report Cards PDF</span>
              </button>
              <button className="flex justify-start items-center text-left px-3 py-2.5 rounded-md border border-gray-700 hover:bg-gray-800 text-gray-200 transition-colors">
                <MessageCircle size={16} className="mr-2 text-emerald-400 shrink-0" />
                <span className="text-xs truncate">WhatsApp Link</span>
              </button>
              <button className="flex justify-start items-center text-left px-3 py-2.5 rounded-md bg-indigo-600/20 border border-indigo-500/50 hover:bg-indigo-600/30 text-indigo-300 transition-colors">
                <ShieldCheck size={16} className="mr-2 text-indigo-400 shrink-0" />
                <span className="text-xs truncate">MFA Setup</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Per-child charts + Financial Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Child Academic Charts */}
        <div className={cardClass}>
          <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
            <TrendingUp size={20} className="text-indigo-400" />
            Academic Progress
          </h3>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={gpaTrends[0].history} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorGpa1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorGpa2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" vertical={false} />
                <XAxis dataKey="term" stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} domain={[2.0, 4.0]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', borderRadius: '8px', color: '#f3f4f6' }}
                  itemStyle={{ color: '#f3f4f6' }}
                />
                <Area type="monotone" name="Aisha" dataKey="gpa" data={gpaTrends[0].history} stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorGpa1)" />
                <Area type="monotone" name="Omar" dataKey="gpa" data={gpaTrends[1].history} stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorGpa2)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-6 mt-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-indigo-500 box-shadow-glow"></div>
              <span className="text-sm text-gray-400">Aisha Khan</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-emerald-500 box-shadow-glow"></div>
              <span className="text-sm text-gray-400">Omar Khan</span>
            </div>
          </div>
        </div>

        {/* Financial Snapshot */}
        <div className={cardClass}>
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
              <CreditCard size={20} className="text-indigo-400" />
              Financial Ledger
            </h3>
            <span className="text-sm font-medium text-amber-400 bg-amber-400/10 px-3 py-1 rounded-full">Outstanding Balance</span>
          </div>

          <div className="flex items-end justify-between mb-8 pb-8 border-b border-gray-800">
            <div>
              <p className="text-gray-400 text-sm mb-1">Total Due</p>
              <h1 className="text-4xl font-black text-white">${Math.abs(ledger.balance).toLocaleString()}</h1>
            </div>
            <button className="bg-[#635BFF] hover:bg-[#4E44CE] text-white text-sm font-medium py-2 rounded-full px-6 shadow-lg shadow-indigo-900/30 transition-colors">
              Pay via Stripe
            </button>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-gray-400 mb-4 uppercase tracking-wider flex items-center gap-2">
              <Clock size={16} /> Recent Transactions
            </h4>
            <div className="space-y-4">
              {ledger.recentTransactions.map(tx => (
                <div key={tx.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                      <CreditCard size={18} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-200">{tx.description}</p>
                      <p className="text-xs text-gray-500">{new Date(tx.date).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-gray-200">${tx.amount.toLocaleString()}</p>
                    <p className="text-xs text-emerald-400">{tx.status}</p>
                  </div>
                </div>
              ))}
            </div>
            <button className="text-indigo-400 hover:text-indigo-300 font-medium px-0 mt-4 w-full flex items-center justify-center text-sm transition-colors">
              View Full History & Tax Forms <ChevronRight size={16} className="ml-1" />
            </button>
            <button className="text-emerald-400 hover:text-emerald-300 font-medium px-0 mt-3 w-full flex items-center justify-center text-sm transition-colors border-t border-gray-800 pt-3">
              <PenTool size={16} className="mr-2" />
              Sign Pending E-Documents
            </button>
          </div>
        </div>
      </div>

      {/* Row 3: Upcoming Family Calendar */}
      <div className={cardClass}>
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
            <CalendarIcon size={20} className="text-indigo-400" />
            Upcoming Family Calendar
          </h3>
          <button className="text-xs font-medium px-3 py-1.5 rounded-md border border-gray-700 text-gray-300 hover:bg-gray-800 transition-colors">
            Sync to iCal
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {calendar.map(event => (
            <div key={event.id} className="p-4 rounded-xl bg-gray-800/50 border border-gray-700 flex items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-[#0d1117] border border-gray-700 flex flex-col items-center justify-center shrink-0">
                <span className="text-xs text-indigo-400 font-bold uppercase">{new Date(event.date).toLocaleDateString([], { month: 'short' })}</span>
                <span className="text-lg font-black text-gray-100">{new Date(event.date).getDate()}</span>
              </div>
              <div>
                <h4 className="font-semibold text-gray-200">{event.title}</h4>
                <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                  <span className="flex items-center gap-1"><Clock size={12} /> {new Date(event.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {event.childId && <span className="px-2 py-0.5 rounded bg-gray-700 text-gray-300">Aisha</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Row 4: Operational Status (Optionals) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className={clsx(cardClass, "flex items-center gap-4 bg-gradient-to-br from-blue-900/20 to-[#161b22]")}>
          <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
            <Bus size={24} />
          </div>
          <div>
            <h4 className="font-bold text-gray-100">Transport GPS</h4>
            <p className="text-sm text-gray-400 mt-1">{operations.transportStatus}</p>
          </div>
        </div>
        <div className={clsx(cardClass, "flex items-center gap-4")}>
          <div className="w-12 h-12 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
            <Coffee size={24} />
          </div>
          <div>
            <h4 className="font-bold text-gray-100">Cafeteria Balance</h4>
            <p className="text-xl font-black text-gray-100 mt-1">${operations.cafeteriaBalance.toFixed(2)}</p>
            <button className="text-xs text-indigo-400 hover:underline mt-1">Top-up Balance</button>
          </div>
        </div>
        <div className={clsx(cardClass, "flex items-center gap-4")}>
          <div className="w-12 h-12 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
            <Book size={24} />
          </div>
          <div>
            <h4 className="font-bold text-gray-100">Library Status</h4>
            <p className="text-lg font-black text-gray-100 mt-1">{operations.libraryItemsOut} Checked Out</p>
            <p className="text-xs text-emerald-400 mt-0.5">All items in good standing</p>
          </div>
        </div>
      </div>

    </div>
  );
}
