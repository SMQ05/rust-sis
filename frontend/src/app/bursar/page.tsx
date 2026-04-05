import { BarChart3, TrendingUp, Wallet, AlertCircle } from "lucide-react";

export default function BursarDashboardPage() {
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Financial Overview</h2>
                    <p className="text-slate-500">View revenue, outstanding balances, and recent cash flow.</p>
                </div>
                <div className="flex gap-2">
                    <button className="px-4 py-2 bg-white border border-slate-200 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-sm transition-colors">
                        Export Report
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-slate-500">Total Revenue (YTD)</h3>
                        <div className="p-2 bg-emerald-50 rounded-lg">
                            <Wallet className="h-4 w-4 text-emerald-600" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 mt-4">$1,245,000.00</p>
                    <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center">
                        <TrendingUp className="h-3 w-3 mr-1" /> +12.5% from last year
                    </p>
                </div>

                <div className="bg-white p-6 rounded-xl border border-rose-200 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-2 h-full bg-rose-500"></div>
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-slate-500">Outstanding Balances</h3>
                        <div className="p-2 bg-rose-50 rounded-lg">
                            <AlertCircle className="h-4 w-4 text-rose-600" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 mt-4">$42,850.00</p>
                    <p className="text-xs text-rose-600 font-medium mt-1">14 accounts overdue</p>
                </div>

                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-slate-500">Expected (30 Days)</h3>
                        <div className="p-2 bg-blue-50 rounded-lg">
                            <BarChart3 className="h-4 w-4 text-blue-600" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 mt-4">$85,200.00</p>
                    <p className="text-xs text-slate-500 mt-1">Next billing cycle</p>
                </div>

                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-slate-500">Collection Rate</h3>
                        <div className="p-2 bg-indigo-50 rounded-lg">
                            <TrendingUp className="h-4 w-4 text-indigo-600" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 mt-4">96.4%</p>
                    <p className="text-xs text-slate-500 mt-1">Target is 98%</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm p-6 overflow-hidden">
                    <h3 className="text-base font-semibold text-slate-800 mb-6">Cash Flow Trend</h3>
                    <div className="h-64 flex items-center justify-center bg-slate-50 border border-dashed border-slate-200 rounded-lg text-slate-400">
                        [Chart Area: Use Recharts for Revenue/Cash Flow Line Chart here]
                    </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                    <h3 className="text-base font-semibold text-slate-800 mb-4">Quick Actions</h3>
                    <div className="space-y-3">
                        <button className="w-full flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 transition-colors group">
                            <span className="font-medium text-slate-700 group-hover:text-emerald-700">Generate Billing Run</span>
                            <span className="text-emerald-500">→</span>
                        </button>
                        <button className="w-full flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:border-blue-500 hover:bg-blue-50 transition-colors group">
                            <span className="font-medium text-slate-700 group-hover:text-blue-700">Process Manual Payment</span>
                            <span className="text-blue-500">→</span>
                        </button>
                        <button className="w-full flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:border-rose-500 hover:bg-rose-50 transition-colors group">
                            <span className="font-medium text-slate-700 group-hover:text-rose-700">Send Bulk Reminders</span>
                            <span className="text-rose-500">→</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
