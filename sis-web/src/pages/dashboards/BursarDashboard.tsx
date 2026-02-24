import { useBursarDashboardOverview } from '../../hooks/useBursarDashboard';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
    PieChart, Pie, Cell
} from 'recharts';
import {
    Wallet,
    TrendingUp,
    Receipt,
    CreditCard,
    AlertTriangle,
    Building2,
    CalendarDays,
    UploadCloud,
    FileBarChart,
    Banknote,
    Activity,
    Users,
    Calculator
} from 'lucide-react';
import { clsx } from 'clsx';

export default function BursarDashboard() {
    const { data: dashboard, isLoading } = useBursarDashboardOverview();

    const cardClass = "bg-[#161b22] border border-gray-800 rounded-2xl p-6 shadow-sm";

    if (isLoading || !dashboard) {
        return (
            <div className="flex items-center justify-center h-full min-h-[500px]">
                <div className="w-8 h-8 rounded-full animate-spin border-y-2 border-emerald-500"></div>
            </div>
        );
    }

    const {
        hero, arAging, topDelinquent, paymentInbox,
        revenueBreakdown, billingPreview, scholarships, transactions,
        aiInsights, donorCrmSummary, expenseQueue
    } = dashboard;

    const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">

            {/* Top Hero: Financial Pulse */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={clsx(cardClass, "flex items-center gap-4 bg-gradient-to-br from-emerald-900/20 to-[#161b22]")}>
                    <div className="relative w-14 h-14 shrink-0">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <path className="text-gray-800" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                            <path className="text-emerald-500 box-shadow-glow" strokeDasharray={hero.tuitionTargetPercent + ", 100"} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center flex-col">
                            <span className="text-xs font-bold text-gray-100">{hero.tuitionTargetPercent}%</span>
                        </div>
                    </div>
                    <div>
                        <h4 className="font-bold text-gray-100 text-sm">Tuition Target</h4>
                        <p className="text-xs text-emerald-400 mt-0.5 font-medium">FY 2026</p>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Outstanding A/R</p>
                            <h3 className="text-2xl font-black text-white mt-1">${(hero.outstandingAR / 1000).toFixed(1)}k</h3>
                        </div>
                        <div className="p-3 bg-red-500/10 rounded-xl text-red-500"><Receipt size={24} /></div>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Collection Rate</p>
                            <h3 className="text-2xl font-black text-white mt-1">{hero.collectionRatePercent}% <span className="text-sm font-medium text-emerald-500">↑ 1.2%</span></h3>
                        </div>
                        <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-500"><TrendingUp size={24} /></div>
                    </div>
                </div>

                <div className={cardClass}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-400 font-medium">Cash Flow Today</p>
                            <h3 className="text-2xl font-black text-white mt-1">+${(hero.cashFlowToday / 1000).toFixed(1)}k</h3>
                        </div>
                        <div className="p-3 bg-blue-500/10 rounded-xl text-blue-500"><Banknote size={24} /></div>
                    </div>
                </div>
            </div>

            {/* Row 1: AR Aging Analysis + Delinquency Heatmap + Payment Inbox */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* AR Aging Waterfall */}
                <div className={clsx(cardClass, "flex flex-col")}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Wallet size={20} className="text-blue-400" /> A/R Aging Analysis
                    </h3>
                    <div className="flex-1 min-h-[200px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={arAging} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151" />
                                <XAxis dataKey="bucket" stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                                <YAxis stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(value) => `$${value / 1000}k`} />
                                <RechartsTooltip
                                    contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6' }}
                                    formatter={(value: any) => [`$${Number(value).toLocaleString()}`, 'Amount']}
                                />
                                <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
                                    {arAging.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={
                                            entry.bucket === '90+ Days' ? '#ef4444' :
                                                entry.bucket === '61-90 Days' ? '#f59e0b' :
                                                    entry.bucket === '31-60 Days' ? '#3b82f6' : '#10b981'
                                        } />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Top Delinquent Accounts */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <AlertTriangle size={20} className="text-red-400" /> Delinquency Watchlist
                    </h3>
                    <div className="space-y-4">
                        {topDelinquent.map(account => (
                            <div key={account.id} className="p-3 border border-red-900/50 bg-red-950/20 rounded-xl flex items-center justify-between group">
                                <div>
                                    <h4 className="font-bold text-gray-200 text-sm group-hover:text-white transition-colors">{account.studentName}</h4>
                                    <p className="text-xs text-red-400 mt-0.5">{account.daysPastDue} days past due • {account.cause}</p>
                                </div>
                                <div className="text-right">
                                    <span className="text-sm font-black text-white">${account.amount.toLocaleString()}</span>
                                    <button className="block text-[10px] text-gray-400 hover:text-white uppercase tracking-wider mt-1 underline">Action</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Payment Inbox Kanban Stub */}
                <div className={cardClass}>
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                            <CreditCard size={20} className="text-emerald-400" /> Approval Queue
                        </h3>
                        <span className="bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded text-xs font-bold">{paymentInbox.length}</span>
                    </div>
                    <div className="space-y-3">
                        {paymentInbox.map(payment => (
                            <div key={payment.id} className="p-3 border border-gray-800 bg-[#0d1117] rounded-xl relative overflow-hidden">
                                <div className={clsx(
                                    "absolute top-0 w-full h-1 left-0",
                                    payment.status === 'Refund Requested' ? 'bg-amber-500' : 'bg-emerald-500'
                                )}></div>
                                <div className="flex justify-between items-center mb-2 mt-1">
                                    <span className="font-bold text-gray-200 text-sm">{payment.payer}</span>
                                    <span className="font-black text-gray-100">${payment.amount.toLocaleString()}</span>
                                </div>
                                <div className="flex items-center justify-between text-[11px]">
                                    <div className="flex items-center gap-1.5 text-gray-400">
                                        <CreditCard size={12} /> {payment.method}
                                    </div>
                                    <span className={clsx(
                                        "px-2 py-0.5 rounded font-bold tracking-wider uppercase",
                                        payment.status === 'Refund Requested' ? 'text-amber-400 bg-amber-500/10' : 'text-emerald-400 bg-emerald-500/10'
                                    )}>{payment.status}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Row 2: Billing Preview + Revenue Breakdown + Scholarship Tracker */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Revenue Breakdown */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <FileBarChart size={20} className="text-purple-400" /> Revenue Distribution
                    </h3>
                    <div className="h-48 relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={revenueBreakdown}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={50}
                                    outerRadius={80}
                                    paddingAngle={2}
                                    dataKey="amount"
                                    stroke="none"
                                >
                                    {revenueBreakdown.map((_, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <RechartsTooltip
                                    contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6' }}
                                    formatter={(value: any) => {
                                        const num = Number(value);
                                        const v = num >= 1000000 ? `$${(num / 1000000).toFixed(1)}M` : `$${(num / 1000).toFixed(0)}k`;
                                        return [v, 'Revenue'];
                                    }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-4">
                        {revenueBreakdown.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                                <span className="text-xs text-gray-400">{item.category}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Upcoming Billing Runs */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <CalendarDays size={20} className="text-indigo-400" /> Upcoming Billing Cycles
                    </h3>
                    <div className="space-y-4">
                        {billingPreview.map(bill => (
                            <div key={bill.id} className="p-3 border border-indigo-900/30 bg-indigo-900/10 rounded-xl">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="font-bold text-sm text-gray-200">{bill.description}</span>
                                </div>
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-gray-400 flex items-center gap-1.5"><CalendarDays size={12} /> {bill.dueDate}</span>
                                    <span className="text-indigo-300 font-medium">Est. ${(bill.projectedAmount / 1000).toFixed(0)}k</span>
                                </div>
                            </div>
                        ))}
                    </div>
                    <button className="w-full mt-4 flex items-center justify-center gap-2 py-2 border border-gray-700 hover:bg-gray-800 text-gray-300 rounded-lg text-sm transition-colors">
                        <UploadCloud size={16} /> Schedule New Run
                    </button>
                </div>

                {/* Aid & Scholarship Tracker */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Building2 size={20} className="text-amber-400" /> Scholarship Utilization
                    </h3>
                    <div className="space-y-5">
                        {scholarships.map(scholar => {
                            const utilized = scholar.allocated - scholar.remaining;
                            const percent = (utilized / scholar.allocated) * 100;
                            return (
                                <div key={scholar.id}>
                                    <div className="flex items-center justify-between mb-1 text-sm">
                                        <span className="font-bold text-gray-300 truncate pr-2 text-xs">{scholar.fundName}</span>
                                        <span className="text-gray-400 font-medium text-xs">${(scholar.remaining / 1000).toFixed(0)}k left</span>
                                    </div>
                                    <div className="w-full bg-gray-800 rounded-full h-1.5">
                                        <div className={clsx("h-1.5 rounded-full", percent > 85 ? 'bg-red-500' : 'bg-amber-500')} style={{ width: percent + "%" }}></div>
                                    </div>
                                    <div className="flex justify-between mt-1">
                                        <span className="text-[10px] text-gray-500">Allocated: ${(scholar.allocated / 1000).toFixed(0)}k</span>
                                        <span className="text-[10px] text-gray-500">{percent.toFixed(0)}% Distributed</span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

            </div>

            {/* Row 3: Insights + Transactions + Optionals */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Assistant Insights */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-400">✨ Financial AI</span>
                    </h3>
                    <div className="space-y-4">
                        {aiInsights.map((insight, idx) => (
                            <div key={idx} className="p-4 bg-gray-800/50 rounded-xl border border-gray-700/50 relative overflow-hidden">
                                <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-emerald-500 to-teal-500"></div>
                                <p className="text-sm text-gray-300 pl-2 leading-relaxed">{insight}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Live Transactions Feed */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <Activity size={20} className="text-gray-400" /> Live Transactions
                    </h3>
                    <div className="space-y-3">
                        {transactions.map(tx => (
                            <div key={tx.id} className="flex items-center justify-between p-3 bg-[#0d1117] border border-gray-800 rounded-xl group hover:border-gray-700 transition-colors">
                                <div className="flex items-center gap-3">
                                    <div className={clsx(
                                        "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                                        tx.type === 'Payment' ? 'bg-emerald-500/10 text-emerald-500' :
                                            tx.type === 'Refund' ? 'bg-red-500/10 text-red-500' : 'bg-blue-500/10 text-blue-500'
                                    )}>
                                        <Wallet size={14} />
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-200 text-sm group-hover:text-white transition-colors">{tx.studentName}</p>
                                        <p className="text-[10px] text-gray-500">{tx.date} • {tx.type}</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className={clsx("font-black text-sm", tx.amount > 0 ? 'text-emerald-400' : 'text-red-400')}>
                                        {tx.amount > 0 ? '+' : ''}{tx.amount}
                                    </p>
                                    <p className={clsx("text-[10px] uppercase font-bold tracking-wider",
                                        tx.status === 'Cleared' ? 'text-emerald-500' : 'text-amber-500'
                                    )}>{tx.status}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Optionals Box */}
                <div className={cardClass}>
                    <h3 className="text-lg font-bold text-gray-100 mb-6 flex items-center gap-2">
                        <FileBarChart size={20} className="text-indigo-400" /> Planning & CRM
                    </h3>

                    <div className="p-4 bg-gradient-to-br from-indigo-900/30 to-purple-900/20 border border-indigo-500/30 rounded-xl mb-4">
                        <div className="flex items-center gap-2 mb-3">
                            <Users size={16} className="text-indigo-400" />
                            <h4 className="font-bold text-sm text-indigo-300">Donor CRM Snapshot</h4>
                        </div>
                        <div className="flex justify-between items-end">
                            <div>
                                <p className="text-2xl font-black text-white">${(donorCrmSummary.ytdContributions / 1000).toFixed(0)}k</p>
                                <p className="text-[10px] text-indigo-400 uppercase tracking-wider font-bold">YTD Contributions</p>
                            </div>
                            <div className="text-right">
                                <p className="text-lg font-bold text-gray-200">{donorCrmSummary.activeDonors}</p>
                                <p className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">Active</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="p-3 border border-gray-800 rounded-xl bg-[#0d1117] flex flex-col items-center justify-center text-center hover:bg-gray-800 transition-colors cursor-pointer">
                            <span className="text-xl font-black text-amber-500">{expenseQueue}</span>
                            <span className="text-[10px] text-gray-400 uppercase font-bold mt-1 tracking-wider">Expense AP Q</span>
                        </div>
                        <div className="p-3 border border-gray-800 rounded-xl bg-[#0d1117] flex flex-col items-center justify-center text-center hover:bg-gray-800 transition-colors cursor-pointer">
                            <Calculator size={20} className="text-blue-400 mb-1" />
                            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Fee Simulator</span>
                        </div>
                    </div>
                </div>

            </div>

        </div>
    );
}
