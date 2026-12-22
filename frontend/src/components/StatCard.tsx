import type { ReactNode } from "react";

export default function StatCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-brand-line bg-white p-5 transition hover:border-brand-border">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-muted">{label}</p>
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-soft text-brand">
          {icon}
        </span>
      </div>
      <p className="tabular-nums text-3xl font-bold tracking-tight text-brand-ink">{value}</p>
      <p className="mt-1 text-xs text-brand-muted">{detail}</p>
    </section>
  );
}
