import type { ReactNode } from "react";
export default function StatCard({label,value,detail,icon}:{label:string;value:string;detail:string;icon:ReactNode}) {
 return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
  <div className="mb-4 flex items-center justify-between"><p className="text-sm font-medium text-slate-500">{label}</p>
  <span className="rounded-lg bg-indigo-50 p-2 text-indigo-700">{icon}</span></div>
  <p className="text-3xl font-bold tracking-tight">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p>
 </section>;
}
