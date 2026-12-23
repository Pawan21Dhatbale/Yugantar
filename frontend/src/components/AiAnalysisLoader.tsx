import { motion } from "framer-motion";
import { CheckCircle2, LoaderCircle, Sparkles } from "lucide-react";

const STEPS = [
  "Parsing submitted skill sources",
  "Normalizing against ESCO v1.2.1 URIs",
  "Running deterministic gap calculation",
  "Ordering prioritized learning roadmap",
];

export default function AiAnalysisLoader({
  title = "Analyzing skill alignment…",
  activeStep = 1,
}: {
  title?: string;
  activeStep?: number;
}) {
  return (
    <div className="rounded-2xl border border-[#E7E5E4] bg-white p-8 text-center">
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-[#15803D]/30 bg-[#F0FDF4] text-[#15803D]">
        <Sparkles size={22} className="animate-pulse" />
      </div>
      <h3 className="text-base font-semibold text-[#1C1917]">{title}</h3>
      <p className="mt-1 text-xs text-[#57534E]">
        Comparing your normalized skills against official ESCO occupation requirements.
      </p>

      <div className="mx-auto mt-5 max-w-md space-y-2.5 text-left">
        {STEPS.map((label, idx) => {
          const done = idx < activeStep;
          const current = idx === activeStep;
          return (
            <motion.div
              key={label}
              initial={{ opacity: 0.4, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.08 }}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs ${
                done
                  ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                  : current
                    ? "border-[#15803D]/50 bg-[#F0FDF4] text-[#1C1917]"
                    : "border-[#E7E5E4] bg-[#F4F2EE] text-[#78716C]"
              }`}
            >
              {done ? (
                <CheckCircle2 size={14} />
              ) : current ? (
                <LoaderCircle size={14} className="animate-spin text-[#15803D]" />
              ) : (
                <span className="h-3.5 w-3.5 rounded-full border border-[#E7E5E4]" />
              )}
              <span>{label}</span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
