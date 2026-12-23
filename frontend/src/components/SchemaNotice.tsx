import { Database } from "lucide-react";

export default function SchemaNotice({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-5 text-[#78350F]">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#FDE68A] bg-[#FEF3C7] text-[#B45309]">
          <Database size={18} />
        </span>
        <div className="space-y-1.5 text-sm">
          <p className="font-semibold text-[#92400E]">Supabase database setup required</p>
          <p className="text-xs leading-5 text-[#78350F]">{message}</p>
          <p className="text-xs text-[#92400E]">
            Run <code className="rounded bg-white px-1.5 py-0.5">202612190001_initial_schema.sql</code>,{" "}
            <code className="rounded bg-white px-1.5 py-0.5">202612190002_auth_roles_and_faculty_rls.sql</code>, and{" "}
            <code className="rounded bg-white px-1.5 py-0.5">202612190003_grant_roles_and_sync_users.sql</code>{" "}
            in your Supabase SQL Editor, then refresh.
          </p>
        </div>
      </div>
    </div>
  );
}
