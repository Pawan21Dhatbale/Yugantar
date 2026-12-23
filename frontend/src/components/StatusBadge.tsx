import { CheckCircle2, Clock, ShieldCheck, XCircle } from "lucide-react";

const STATUS_MAP: Record<
  string,
  { label: string; classes: string; icon: typeof CheckCircle2 }
> = {
  verified: {
    label: "Verified",
    classes: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]",
    icon: ShieldCheck,
  },
  partially_verified: {
    label: "Supported by Evidence",
    classes: "border-[#D6D3D1] bg-[#F5F5F4] text-[#15803D]",
    icon: CheckCircle2,
  },
  unverified: {
    label: "Claimed (Unverified)",
    classes: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
    icon: Clock,
  },
  rejected: {
    label: "Rejected",
    classes: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
    icon: XCircle,
  },
  essential: {
    label: "Essential",
    classes: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
    icon: Clock,
  },
  optional: {
    label: "Optional",
    classes: "border-[#D6D3D1] bg-[#F5F5F4] text-[#44403C]",
    icon: CheckCircle2,
  },
};

export default function StatusBadge({
  status,
  showIcon = true,
}: {
  status: string;
  showIcon?: boolean;
}) {
  const key = status.toLowerCase();
  const cfg = STATUS_MAP[key] ?? {
    label: status.replace(/_/g, " "),
    classes: "border-[#E7E5E4] bg-[#F4F2EE] text-[#57534E]",
    icon: Clock,
  };
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${cfg.classes}`}
    >
      {showIcon ? <Icon size={11} /> : null}
      {cfg.label}
    </span>
  );
}
