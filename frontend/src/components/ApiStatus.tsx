import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

export default function ApiStatus() {
  const [status, setStatus] = useState<"checking" | "online" | "offline">("checking");

  useEffect(() => {
    let active = true;
    api
      .health()
      .then(() => {
        if (active) setStatus("online");
      })
      .catch(() => {
        if (active) setStatus("offline");
      });
    return () => {
      active = false;
    };
  }, []);

  const cfg = {
    checking: { label: "Connecting…", icon: LoaderCircle, style: "bg-slate-100 text-slate-600" },
    online: { label: "Ready", icon: CheckCircle2, style: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
    offline: { label: "Server offline", icon: CircleAlert, style: "bg-amber-50 text-amber-800 border border-amber-200" },
  }[status];

  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${cfg.style}`}>
      <Icon size={13} className={status === "checking" ? "animate-spin" : ""} />
      {cfg.label}
    </span>
  );
}
