import type { ReactNode } from "react";

export default function EmptyDataState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E7E5E4] bg-[#F5F5F4] px-6 py-10 text-center">
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-[#E7E5E4] bg-white text-[#57534E]">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#1C1917]">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-5 text-[#57534E]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
