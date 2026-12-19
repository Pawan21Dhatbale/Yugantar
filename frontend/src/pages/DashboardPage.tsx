import ReactECharts from "echarts-for-react";
import { Activity, Award, BriefcaseBusiness, Target, Sparkles } from "lucide-react";
import StatCard from "../components/StatCard";

const skills = [
 {name:"Python",level:3.6,confidence:.88,required:5},
 {name:"SQL",level:3.1,confidence:.78,required:4},
 {name:"REST APIs",level:2.8,confidence:.72,required:4},
 {name:"Git",level:4,confidence:.91,required:4},
 {name:"Cloud",level:1.8,confidence:.42,required:3}
];
const radar = {tooltip:{},radar:{indicator:skills.map(s=>({name:s.name,max:5})),radius:"62%",
 axisName:{color:"#475569",fontSize:11},splitArea:{areaStyle:{color:["#f8fafc","#fff"]}}},
 series:[{type:"radar",data:[
 {value:skills.map(s=>s.level),name:"Current profile",areaStyle:{opacity:.16},lineStyle:{width:2}},
 {value:skills.map(s=>s.required),name:"Target role",lineStyle:{type:"dashed",width:2}}
 ]}]};
const gaps = {tooltip:{trigger:"axis"},grid:{left:12,right:18,top:20,bottom:30,containLabel:true},
 xAxis:{type:"value",max:5,axisLabel:{color:"#64748b"}},yAxis:{type:"category",data:skills.map(s=>s.name),axisLabel:{color:"#475569"}},
 series:[{type:"bar",data:skills.map(s=>+(Math.max(0,s.required-s.level).toFixed(1))),barWidth:13,itemStyle:{borderRadius:[0,6,6,0]}}]};
export default function DashboardPage() {
 return <div className="space-y-7">
  <section className="flex flex-wrap items-end justify-between gap-4"><div>
   <p className="mb-2 text-sm font-medium text-indigo-700">STUDENT WORKSPACE</p>
   <h1 className="text-3xl font-bold tracking-tight text-slate-950">Your career readiness</h1>
   <p className="mt-2 max-w-2xl text-sm text-slate-500">Understand demonstrated skills, identify role-specific gaps and plan what to learn next.</p>
  </div><span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">Sample dashboard · Demo data</span></section>
  <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
   <StatCard label="Role readiness" value="68%" detail="Illustrative Backend Developer score" icon={<Target size={19}/>}/>
   <StatCard label="Skills mapped" value="24" detail="Across current evidence" icon={<Activity size={19}/>}/>
   <StatCard label="Evidence verified" value="12" detail="Out of 18 sample evidence items" icon={<Award size={19}/>}/>
   <StatCard label="Target roles" value="3" detail="Roles in comparison list" icon={<BriefcaseBusiness size={19}/>}/>
  </section>
  <section className="grid gap-5 xl:grid-cols-2">
   <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold">Skill profile vs target role</h2><p className="text-xs text-slate-500">Illustrative proficiency on a 0–5 scale</p><ReactECharts option={radar} style={{height:310}}/></div>
   <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold">Highest skill gaps</h2><p className="text-xs text-slate-500">Required level minus estimated current level</p><ReactECharts option={gaps} style={{height:310}}/></div>
  </section>
  <section className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
   <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold">Evidence and proficiency</h2><p className="mb-4 text-xs text-slate-500">Confidence is separate from proficiency</p>
    <div className="space-y-4">{skills.map(s=><div key={s.name}><div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{s.name}</span><span className="text-xs text-slate-500">Level {s.level} · Confidence {Math.round(s.confidence*100)}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{width:`${s.level/5*100}%`}}/></div></div>)}</div>
   </div>
   <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5"><div className="mb-3 flex items-center gap-2 text-indigo-800"><Sparkles size={18}/><h2 className="font-semibold">Suggested next action</h2></div>
    <h3 className="text-lg font-semibold">Strengthen cloud deployment evidence</h3><p className="mt-2 text-sm leading-6 text-slate-600">The sample profile shows a Cloud gap and relatively low evidence confidence. A small deployment project followed by a practical assessment could help verify the current level.</p>
    <p className="mt-4 text-xs font-medium text-indigo-800">Recommendation preview · Not generated from a real student profile</p>
   </div>
  </section>
 </div>;
}
