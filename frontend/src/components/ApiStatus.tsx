import { useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";
import { checkApiHealth } from "../lib/api";
export default function ApiStatus() {
  const [status, setStatus] = useState<"checking"|"online"|"offline">("checking");
  useEffect(() => { let active = true; checkApiHealth().then(ok => { if(active) setStatus(ok?"online":"offline"); });
    return () => { active = false; }; }, []);
  const cfg = {
    checking:{label:"Checking API",icon:LoaderCircle,style:"text-slate-500"},
    online:{label:"API connected",icon:CheckCircle2,style:"text-emerald-700"},
    offline:{label:"API offline",icon:CircleAlert,style:"text-amber-700"}
  }[status];
  const Icon = cfg.icon;
  return <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${cfg.style}`}>
    <Icon size={15} className={status==="checking"?"animate-spin":""}/>{cfg.label}</span>;
}
