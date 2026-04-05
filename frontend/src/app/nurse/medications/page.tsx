import { Check, X, ShieldAlert } from "lucide-react";

export default function NurseMedicationsPage() {
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-800">Daily Medications</h2>
                    <p className="text-slate-500 font-medium tracking-wide">Schedule • Required daily administrations</p>
                </div>
                <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 px-4 py-2 rounded-lg">
                    <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></div>
                    <span className="text-sm font-bold text-amber-700">12:00 PM Block Approaching</span>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                {/* Urgent/Upcoming Block */}
                <div className="p-6 bg-slate-50 border-b border-slate-200 flex flex-col gap-4">
                    <h3 className="font-bold text-slate-800 text-lg uppercase tracking-wide flex items-center gap-2">
                        12:00 PM - Routine Block
                    </h3>

                    <div className="grid gap-4">
                        {/* Med Card */}
                        <div className="bg-white border-2 border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm relative overflow-hidden">
                            <div className="absolute left-0 top-0 w-1.5 h-full bg-amber-400"></div>
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <h4 className="font-black text-slate-800 text-lg">Student • ID hidden</h4>
                                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-xs font-bold rounded-md">Grade 8</span>
                                </div>
                                <p className="text-slate-600 font-medium text-sm">Adderall XR • 15mg • Oral</p>
                                <p className="text-slate-500 text-xs mt-1 italic">Must be taken with food (Cafeteria lunch period)</p>
                            </div>
                            <div className="flex gap-2 w-full sm:w-auto">
                                <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3 bg-white border-2 border-slate-200 rounded-lg text-sm font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors">
                                    <X className="h-4 w-4" /> Missed
                                </button>
                                <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 border-2 border-emerald-600 rounded-lg text-sm font-bold text-white shadow-sm transition-colors">
                                    <Check className="h-4 w-4" /> Log Dose
                                </button>
                            </div>
                        </div>

                        {/* Med Card 2 */}
                        <div className="bg-white border-2 border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm relative overflow-hidden">
                            <div className="absolute left-0 top-0 w-1.5 h-full bg-slate-300"></div>
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <h4 className="font-black text-slate-800 text-lg">Student • ID hidden</h4>
                                </div>
                                <p className="text-slate-600 font-medium text-sm">Albuterol Inhaler • 2 Puffs • As Needed / Pre-PE</p>
                                <div className="flex items-center gap-1 mt-1 text-xs font-bold text-rose-600">
                                    <ShieldAlert className="h-3 w-3" />
                                    <span>Severe Peanut Allergy - Epipen in Nurse Office</span>
                                </div>
                            </div>
                            <div className="flex gap-2 w-full sm:w-auto">
                                <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 border-2 border-emerald-600 rounded-lg text-sm font-bold text-white shadow-sm transition-colors">
                                    <Check className="h-4 w-4" /> Log Dose
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Completed Log */}
                <div className="p-6 pb-2">
                    <h3 className="font-bold text-slate-400 text-sm uppercase tracking-wide mb-4">
                        Completed Today
                    </h3>
                    <table className="w-full text-sm text-left font-medium">
                        <tbody className="divide-y divide-slate-100">
                            <tr className="text-slate-400 line-through">
                                <td className="py-3">08:00 AM</td>
                                <td className="py-3">Student • ID hidden</td>
                                <td className="py-3">Insulin Aspart</td>
                                <td className="py-3 text-right"><span className="text-emerald-500 font-bold no-underline">Logged • 08:04 AM</span></td>
                            </tr>
                            <tr className="text-slate-400 line-through">
                                <td className="py-3">10:00 AM</td>
                                <td className="py-3">Student • ID hidden</td>
                                <td className="py-3">Focalin XR</td>
                                <td className="py-3 text-right"><span className="text-emerald-500 font-bold no-underline">Logged • 10:12 AM</span></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
