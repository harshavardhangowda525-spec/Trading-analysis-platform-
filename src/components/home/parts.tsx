import { cn, rupees } from "@/lib/utils";

export const toneOf = (n: number) => (n >= 1 ? "text-pos" : n <= -1 ? "text-neg" : "text-text-2");
export const fillOf = (n: number) => (n >= 0 ? "var(--viz-pos)" : "var(--viz-neg)");

export function Money({ value, className }: { value: number; className?: string }) {
  return <span className={cn("num whitespace-nowrap", toneOf(value), className)}>{rupees(value)}</span>;
}

/** Up/down bars around a midline, one per result. Decorative: the numbers sit beside it. */
export function Pips({ values }: { values: number[] }) {
  const max = Math.max(1, ...values.map(Math.abs));
  return (
    <div className="pips" aria-hidden>
      {values.map((n, i) => {
        const h = Math.max(8, (Math.abs(n) / max) * 46);
        return <i key={i} style={{ "--i": i, height: `${h}%`, top: `${n >= 0 ? -h / 2 : h / 2}%`, background: fillOf(n), transformOrigin: n >= 0 ? "bottom" : "top" } as React.CSSProperties} />;
      })}
    </div>
  );
}

export function Split({ a, b, className }: { a: number; b: number; className?: string }) {
  const t = a + b || 1;
  return (
    <span className={cn("split", className)} aria-hidden>
      {a > 0 && <i style={{ width: `${(a / t) * 100}%`, background: "var(--viz-pos)" }} />}
      {b > 0 && <i style={{ width: `${(b / t) * 100}%`, background: "var(--viz-neg)" }} />}
    </span>
  );
}

const ARC = "M20 110A90 90 0 0 1 200 110";
const ARC_LENGTH = 283;
/** Half-circle gauge. `share` is 0–1. */
export function Arc({ share, fill, rest, children }: { share: number; fill: string; rest: string; children: React.ReactNode }) {
  const q = Math.max(0, Math.min(1, share));
  const gap = q > 0 && q < 1 ? 11 : 0;
  return (
    <div className="arc relative mx-auto mb-1.5 mt-3 max-w-[300px]">
      <svg viewBox="0 0 220 122" className="block w-full" aria-hidden>
        {q < 1 && <path d={ARC} stroke={rest} strokeDasharray={`${Math.max(0.1, (1 - q) * ARC_LENGTH - gap)} 999`} strokeDashoffset={-(q * ARC_LENGTH + gap)} />}
        {q > 0 && <path key={q} className="fill" d={ARC} stroke={fill} strokeDasharray={`${Math.max(0.1, q * ARC_LENGTH - gap)} 999`} />}
      </svg>
      <div className="absolute inset-x-0 bottom-0.5 text-center">{children}</div>
    </div>
  );
}
