import { NavLink, Route, Routes } from "react-router-dom";
import { Activity, Award, BookOpen, BriefcaseBusiness, ChartNoAxesCombined, GraduationCap, LayoutDashboard, Network } from "lucide-react";
import DashboardPage from "./pages/DashboardPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import ApiStatus from "./components/ApiStatus";

const nav = [
 {to:"/",label:"Overview",icon:LayoutDashboard,end:true},
 {to:"/skills",label:"Skill Profile",icon:Network},
 {to:"/roles",label:"Target Roles",icon:BriefcaseBusiness},
 {to:"/roadmap",label:"Learning Roadmap",icon:BookOpen},
 {to:"/assessments",label:"Assessments",icon:Award},
 {to:"/faculty",label:"Faculty Analytics",icon:ChartNoAxesCombined}
];
export default function App() {
 return <div className="min-h-screen bg-slate-50 text-slate-900 md:flex">
  <aside className="w-full border-b border-slate-200 bg-white md:min-h-screen md:w-64 md:border-b-0 md:border-r">
   <div className="flex items-center gap-3 px-5 py-5"><div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-white"><GraduationCap size={22}/></div><div><p className="font-bold leading-tight">Skill Intelligence</p><p className="text-xs text-slate-500">Career readiness platform</p></div></div>
   <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col">{nav.map(({to,label,icon:Icon,end})=><NavLink key={to} to={to} end={end} className={({isActive})=>`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive?"bg-indigo-50 text-indigo-700":"text-slate-600 hover:bg-slate-100"}`}><Icon size={18}/>{label}</NavLink>)}</nav>
   <div className="hidden px-5 pt-8 md:block"><div className="rounded-xl bg-slate-50 p-3"><p className="mb-2 text-xs font-semibold text-slate-500">DEVELOPMENT MODE</p><p className="text-xs leading-5 text-slate-500">Demo data only. Configure Supabase and authentication before real student use.</p></div></div>
  </aside>
  <main className="min-w-0 flex-1"><header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4 md:px-8"><div><p className="text-sm font-semibold">Engineering Employability Intelligence</p><p className="text-xs text-slate-500">Evidence-led skill development</p></div><div className="flex items-center gap-3"><ApiStatus/><div className="grid h-9 w-9 place-items-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">ST</div></div></header>
   <div className="mx-auto max-w-7xl p-5 md:p-8"><Routes>
    <Route path="/" element={<DashboardPage/>}/>
    <Route path="/skills" element={<PlaceholderPage title="Skill Profile" description="Canonical skills, proficiency estimates, confidence and evidence provenance." icon={<Network/>}/>}/>
    <Route path="/roles" element={<PlaceholderPage title="Target Roles" description="Explore engineering roles and their required skill profiles." icon={<BriefcaseBusiness/>}/>}/>
    <Route path="/roadmap" element={<PlaceholderPage title="Learning Roadmap" description="Prerequisite-aware learning paths and practical project milestones." icon={<BookOpen/>}/>}/>
    <Route path="/assessments" element={<PlaceholderPage title="Assessments" description="Adaptive MCQs, coding assessments and technical mock interviews." icon={<Activity/>}/>}/>
    <Route path="/faculty" element={<PlaceholderPage title="Faculty Analytics" description="Department skill gaps, cohort progress and curriculum alignment." icon={<ChartNoAxesCombined/>}/>}/>
   </Routes></div>
  </main>
 </div>;
}
