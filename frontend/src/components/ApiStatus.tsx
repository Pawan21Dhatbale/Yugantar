import { useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";
import { checkApiHealth } from "../lib/api";

export default function ApiStatus() {
  const [status, setStatus] = useState<"checking" | "online" | "offline">("checking");

  useEffect(() => {
    let active = true;
    checkApiHealth().then((ok) => {
      if (active) setStatus(ok ? "online" : "offline");
    });
    return () => {
      active = false;
    };
  }, []);

  const cfg = {
    checking: {
      label: "Checking API",
      icon: LoaderCircle,
      style: "border-[#E7E5E4] bg-[#F4F2EE] text-[#57534E]",
    },
    online: {
      label: "API online",
      icon: CheckCircle2,
      style: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]",
    },
    offline: {
      label: "API offline",
      icon: CircleAlert,
      style: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
    },
  }[status];

  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${cfg.style}`}
    >
      <Icon size={12} className={status === "checking" ? "animate-spin" : ""} />
      <span className="hidden sm:inline">{cfg.label}</span>
    </span>
  );
}
