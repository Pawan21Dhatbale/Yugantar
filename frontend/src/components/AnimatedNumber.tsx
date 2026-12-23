import { useEffect, useState } from "react";

export default function AnimatedNumber({
  value,
  suffix = "",
  decimals = 0,
  durationMs = 650,
}: {
  value: number | null | undefined;
  suffix?: string;
  decimals?: number;
  durationMs?: number;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (value === null || value === undefined || Number.isNaN(value)) return;
    let frame = 0;
    const start = performance.now();
    const from = 0;
    const to = value;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      // Ease-out cubic for a crisp SaaS feel
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (to - from) * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, durationMs]);

  if (value === null || value === undefined || Number.isNaN(value)) {
    return <>—</>;
  }

  return (
    <>
      {display.toFixed(decimals)}
      {suffix}
    </>
  );
}
