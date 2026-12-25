import type { ReactNode } from "react";

export type StatAccent = "teal" | "warm" | "plum" | "rose" | "ok";

const ACCENT_MAP: Record<StatAccent, { bar: string; iconBox: string; border: string }> = {
  teal: {
    bar: "bg-brand",
    iconBox: "bg-brand-soft text-brand border border-brand-border",
    border: "border-brand-line hover:border-brand-border",
  },
  warm: {
    bar: "bg-brand-warm",
    iconBox: "bg-brand-warm-soft text-brand-warm-ink border border-brand-warm-border",
    border: "border-brand-line hover:border-brand-warm-border",
  },
  plum: {
    bar: "bg-brand-plum",
    iconBox: "bg-brand-plum-soft text-brand-plum-ink border border-brand-plum-border",
    border: "border-brand-line hover:border-brand-plum-border",
  },
  rose: {
    bar: "bg-brand-rose",
    iconBox: "bg-brand-rose-soft text-brand-rose-ink border border-brand-rose-border",
    border: "border-brand-line hover:border-brand-rose-border",
  },
  ok: {
    bar: "bg-brand-ok",
    iconBox: "bg-brand-ok-soft text-brand-ok border border-brand-ok-border",
    border: "border-brand-line hover:border-brand-ok-border",
  },
};

export default function StatCard({
  label,
  value,
  detail,
  icon,
  accent = "teal",
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  accent?: StatAccent;
}) {
  const s = ACCENT_MAP[accent];
  return (
    <section
      className={`relative overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${s.border}`}
    >
      <div className={`absolute inset-x-0 top-0 h-[3.5px] ${s.bar}`} />
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-brand-muted">{label}</p>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${s.iconBox}`}>
          {icon}
        </span>
      </div>
      <p className="tabular-nums text-3xl font-extrabold tracking-tight text-brand-ink">{value}</p>
      <p className="mt-1.5 text-xs font-medium text-brand-muted">{detail}</p>
    </section>
  );
}
