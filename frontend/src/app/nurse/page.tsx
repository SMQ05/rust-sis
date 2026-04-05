import { Activity, Clock, ShieldAlert, HeartPulse } from "lucide-react";

export default function NurseDashboardPage() {
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-800">Clinic Overview</h2>
                    <p className="text-slate-500 font-medium tracking-wide">Secure Health Command Center • HIPAA & FERPA Compliant</p>
                </div>
                <div className="flex gap-2">
                    <button className="px-5 py-2.5 bg-white border-2 border-slate-200 rounded-lg text-sm font-bold text-slate-600 hover:border-slate-300 hover:bg-slate-50 shadow-sm transition-all focus:ring-4 focus:ring-slate-100 outline-none">
                        Generate State Report
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-blue-300 transition-colors cursor-default">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider">Clinic Visits</h3>
                        <div className="p-2.5 bg-blue-50 rounded-xl">
                            <Activity className="h-5 w-5 text-blue-600" />
                        </div>
                    </div>
                    <p className="text-3xl font-black text-slate-800 mt-4">12</p>
                    <p className="text-sm text-slate-500 font-medium mt-1">Today</p>
                </div>

                <div className="bg-white p-6 rounded-2xl border-2 border-amber-200 shadow-sm relative overflow-hidden bg-amber-50/30">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider">Pending Meds</h3>
                        <div className="p-2.5 bg-amber-100 rounded-xl">
                            <Clock className="h-5 w-5 text-amber-600" />
                        </div>
                    </div>
                    <p className="text-3xl font-black text-amber-700 mt-4">3</p>
                    <p className="text-sm text-amber-600 font-bold mt-1">Due within next hour</p>
                </div>

                <div className="bg-rose-50 p-6 rounded-2xl border-2 border-rose-200 shadow-sm">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-rose-500 uppercase tracking-wider">Missing Vax</h3>
                        <div className="p-2.5 bg-rose-200/50 rounded-xl">
                            <ShieldAlert className="h-5 w-5 text-rose-700" />
                        </div>
                    </div>
                    <p className="text-3xl font-black text-rose-700 mt-4">8</p>
                    <p className="text-sm text-rose-600 font-bold mt-1">Non-compliant records</p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider">Action Plans</h3>
                        <div className="p-2.5 bg-emerald-50 rounded-xl">
                            <HeartPulse className="h-5 w-5 text-emerald-600" />
                        </div>
                    </div>
                    <p className="text-3xl font-black text-slate-800 mt-4">42</p>
                    <p className="text-sm text-emerald-600 font-medium mt-1 w-full truncate">Asthma, Anaphylaxis, Seizure</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-bold text-slate-800">Live Triage Queue</h3>
                            <span className="bg-slate-100 text-slate-600 text-xs font-bold px-2 py-1 rounded-md">2 Waiting</span>
                        </div>

                        <div className="space-y-4">
                            <div className="p-4 rounded-xl border-l-4 border-l-amber-400 bg-amber-50/50 flex justify-between items-center border-y border-r border-slate-200">
                                <div>
                                    <h4 className="font-bold text-slate-800">Student • ID hidden</h4>
                                    <p className="text-sm font-medium text-slate-500">Sent from Room 204 • Complaining of headache</p>
                                </div>
                                <button className="px-4 py-2 bg-white border-2 border-slate-200 rounded-lg text-sm font-bold text-slate-700 hover:bg-slate-50 shadow-sm">
                                    Begin Intake
                                </button>
                            </div>
                            <div className="p-4 rounded-xl border-l-4 border-l-slate-300 bg-slate-50 flex justify-between items-center border-y border-r border-slate-200">
                                <div>
                                    <h4 className="font-bold text-slate-800">Student • ID hidden</h4>
                                    <p className="text-sm font-medium text-slate-500">Routine scrape on playground</p>
                                </div>
                                <button className="px-4 py-2 bg-white border-2 border-slate-200 rounded-lg text-sm font-bold text-slate-700 hover:bg-slate-50 shadow-sm">
                                    Begin Intake
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 h-fit">
                    <h3 className="text-lg font-bold text-slate-800 mb-6">Quick Tools</h3>
                    <div className="space-y-3">
                        <button className="w-full flex items-center justify-between p-4 rounded-xl border-2 border-slate-100 bg-slate-50 hover:border-blue-300 hover:bg-blue-50 transition-colors group focus:outline-none focus:ring-4 focus:ring-blue-100">
                            <span className="font-bold text-slate-700 group-hover:text-blue-700">Issue Guardian Note</span>
                            <span className="text-blue-500 font-bold px-2 bg-white rounded-md border border-blue-100">→</span>
                        </button>
                        <button className="w-full flex items-center justify-between p-4 rounded-xl border-2 border-slate-100 bg-slate-50 hover:border-amber-300 hover:bg-amber-50 transition-colors group focus:outline-none focus:ring-4 focus:ring-amber-100">
                            <span className="font-bold text-slate-700 group-hover:text-amber-700">Emergency Contacts</span>
                            <span className="text-amber-500 font-bold px-2 bg-white rounded-md border border-amber-100">→</span>
                        </button>
                        <button className="w-full flex items-center justify-between p-4 rounded-xl border-2 border-rose-100 bg-rose-50 hover:border-rose-400 hover:bg-rose-100 transition-colors group focus:outline-none focus:ring-4 focus:ring-rose-200">
                            <span className="font-bold text-rose-700">Trigger Alert Broadcast</span>
                            <ShieldAlert className="h-5 w-5 text-rose-500" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
