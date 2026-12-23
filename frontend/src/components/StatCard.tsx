import type { ReactNode } from "react";

export default function StatCard({
  label,
  value,
  detail,
  icon,
  accent = "blue",
}: {
  label: string;
  value: ReactNode;
  detail: string;
  icon: ReactNode;
  accent?: "blue" | "cyan" | "emerald" | "amber" | "rose";
}) {
  const accentMap = {
    blue: "bg-[#F0FDF4] text-[#15803D] border-[#15803D]/25",
    cyan: "bg-[#F5F5F4] text-[#15803D] border-[#D6D3D1]",
    emerald: "bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]",
    amber: "bg-[#FFFBEB] text-[#B45309] border-[#FBBF24]/25",
    rose: "bg-[#FEF2F2] text-[#B91C1C] border-[#F87171]/25",
  }[accent];

  return (
    <section className="ds-card-hover p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-[#57534E]">{label}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-xl border ${accentMap}`}>
          {icon}
        </span>
      </div>
      <p className="text-3xl font-bold tracking-tight text-[#1C1917]">{value}</p>
      <p className="mt-1.5 text-xs text-[#57534E]">{detail}</p>
    </section>
  );
}
