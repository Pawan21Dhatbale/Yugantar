import type { ReactNode } from "react";
export default function PlaceholderPage({title,description,icon}:{title:string;description:string;icon:ReactNode}) {
 return <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 md:p-12">
  <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-indigo-50 text-indigo-700">{icon}</div>
  <h1 className="text-2xl font-bold">{title}</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">{description}</p>
  <p className="mt-6 inline-flex rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600">Foundation page — implementation is scheduled in the roadmap.</p>
 </section>;
}
