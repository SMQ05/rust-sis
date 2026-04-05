import { Search, Filter, Download, MoreHorizontal } from "lucide-react";

const DEMO_ACCOUNTS = [
    { id: "ACC-101", name: "Ahmed Family", student: "Ali Ahmed", status: "Active", balance: 0.00, lastPayment: "2026-02-15" },
    { id: "ACC-102", name: "Khan Family", student: "Ayesha Khan", status: "Overdue", balance: 450.00, lastPayment: "2026-01-10" },
    { id: "ACC-103", name: "Malik Family", student: "Hassan Malik", status: "Active", balance: 0.00, lastPayment: "2026-02-14" },
    { id: "ACC-104", name: "Raza Family", student: "Zainab Raza", status: "Collections", balance: 1200.00, lastPayment: "2025-11-05" },
];

export default function StudentLedgersPage() {
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Student Ledgers</h2>
                    <p className="text-slate-500">Manage family accounts, view balances, and process refunds.</p>
                </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                {/* Table Toolbar */}
                <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-4 justify-between items-center bg-slate-50/50">
                    <div className="relative w-full sm:w-96">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search by student, account ID, or family name..."
                            className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                        />
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                        <button className="flex items-center justify-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-sm w-full sm:w-auto">
                            <Filter className="h-4 w-4" /> Filters
                        </button>
                        <button className="flex items-center justify-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-sm w-full sm:w-auto">
                            <Download className="h-4 w-4" /> Export
                        </button>
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4 font-medium">Account ID</th>
                                <th className="px-6 py-4 font-medium">Account Name</th>
                                <th className="px-6 py-4 font-medium">Primary Student</th>
                                <th className="px-6 py-4 font-medium">Status</th>
                                <th className="px-6 py-4 font-medium text-right">Balance</th>
                                <th className="px-6 py-4 font-medium">Last Payment</th>
                                <th className="px-6 py-4 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                            {DEMO_ACCOUNTS.map((acc, i) => (
                                <tr key={i} className="hover:bg-slate-50 transition-colors">
                                    <td className="px-6 py-4 font-medium text-slate-900">{acc.id}</td>
                                    <td className="px-6 py-4 text-slate-700">{acc.name}</td>
                                    <td className="px-6 py-4 text-slate-700">{acc.student}</td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2.5 py-1 text-xs font-semibold rounded-full 
                      ${acc.status === 'Active' ? 'bg-emerald-100 text-emerald-800' :
                                                acc.status === 'Overdue' ? 'bg-amber-100 text-amber-800' :
                                                    'bg-rose-100 text-rose-800'}`}>
                                            {acc.status}
                                        </span>
                                    </td>
                                    <td className={`px-6 py-4 text-right font-medium ${acc.balance > 0 ? 'text-rose-600' : 'text-slate-700'}`}>
                                        ${acc.balance.toFixed(2)}
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">{acc.lastPayment}</td>
                                    <td className="px-6 py-4 text-right">
                                        <button className="text-slate-400 hover:text-emerald-600 transition-colors p-1">
                                            <MoreHorizontal className="h-5 w-5" />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="p-4 border-t border-slate-200 flex justify-between items-center bg-slate-50/50 text-sm text-slate-500">
                    <span>Showing 1 to 4 of 4 accounts</span>
                    <div className="flex gap-1">
                        <button className="px-3 py-1 border border-slate-300 rounded-md bg-white disabled:opacity-50">Prev</button>
                        <button className="px-3 py-1 border border-slate-300 rounded-md bg-white disabled:opacity-50">Next</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
