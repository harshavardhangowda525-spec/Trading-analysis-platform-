"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pause, Play } from "lucide-react";
import type { Pulse } from "@/lib/engine/pulse";
import { dayName, plural, rupees } from "@/lib/utils";
import { Silk } from "./Silk";

const N = 180; // samples along the line, fixed so any two periods can morph
const BARS = 54;

/** Running totals [0, d1, d1+d2, …] resampled to N points. */
function resample(totals: number[]) {
  return Array.from({ length: N }, (_, i) => {
    const q = (i / (N - 1)) * (totals.length - 1);
    const a = Math.floor(q);
    return totals[a] + ((totals[a + 1] ?? totals[a]) - totals[a]) * (q - a);
  });
}
const easeOut = (q: number) => 1 - Math.pow(1 - q, 4);

export function Hero({ pulse, phrase, previousPhrase }: { pulse: Pulse; phrase: string; previousPhrase: string }) {
  const router = useRouter();
  const { days, net } = pulse;
  const totals = useMemo(() => {
    let c = 0;
    return [0, ...days.map((d) => (c += d.net))];
  }, [days]);
  const target = useMemo(() => resample(totals), [totals]);

  const [line, setLine] = useState(target);
  const [progress, setProgress] = useState(1);
  const [shown, setShown] = useState(net);
  const [replayDay, setReplayDay] = useState<number | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const [ripple, setRipple] = useState(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const svg = useRef<SVGSVGElement>(null);
  const job = useRef(0);
  const latest = useRef({ line: target, shown: 0, first: true });

  const animate = useCallback((ms: number, frame: (q: number) => void, done?: () => void) => {
    const id = ++job.current;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden) {
      frame(1);
      done?.();
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      if (id !== job.current) return;
      const q = Math.min(1, Math.max(0, (now - start) / ms));
      frame(q);
      if (q < 1) requestAnimationFrame(step);
      else done?.();
    };
    requestAnimationFrame(step);
  }, []);

  // First visit draws the line; changing period morphs it.
  useEffect(() => {
    const from = latest.current;
    const a = from.line;
    const n0 = from.shown;
    if (from.first) {
      animate(1500, (q) => {
        const k = easeOut(q);
        latest.current = { line: target, shown: net * k, first: false };
        setProgress(k);
        setShown(net * k);
      });
    } else {
      setRipple((r) => r + 1);
      animate(750, (q) => {
        const k = easeOut(q);
        const mixed = target.map((g, i) => a[i] + (g - a[i]) * k);
        const s = n0 + (net - n0) * k;
        latest.current = { line: mixed, shown: s, first: false };
        setProgress(1);
        setReplayDay(null);
        setScrub(null);
        setLine(mixed);
        setShown(s);
      });
    }
  }, [target, net, animate]);

  // Stop any running animation when leaving the page.
  useEffect(() => {
    const current = job;
    return () => {
      current.current++;
    };
  }, []);

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rest = () => {
    job.current++;
    setProgress(1);
    setReplayDay(null);
    setShown(net);
    latest.current.shown = net;
  };
  const replay = () => {
    if (replayDay != null) return rest();
    setScrub(null);
    setRipple((r) => r + 1);
    animate(
      Math.min(9000, 2500 + days.length * 90),
      (q) => {
        const x = q * (totals.length - 1);
        const a = Math.floor(x);
        setProgress(q);
        setReplayDay(Math.min(days.length - 1, Math.floor(q * days.length)));
        setShown(totals[a] + ((totals[a + 1] ?? totals[a]) - totals[a]) * (x - a));
      },
      rest
    );
  };

  const pad = Math.max(20, Math.min(34, size.w * 0.026));
  const inner = size.w - 2 * pad;
  const onMove = (e: React.PointerEvent) => {
    if (replayDay != null || progress < 1 || !days.length) return;
    const r = svg.current!.getBoundingClientRect();
    setScrub(Math.max(0, Math.min(days.length - 1, Math.floor(((e.clientX - r.left - pad) / inner) * days.length))));
  };

  const focus = scrub ?? replayDay;
  const day = focus == null ? null : days[focus];
  const value = scrub == null ? shown : totals[scrub + 1];
  const loss = value < -0.5;

  let headline: string;
  let detail: string;
  if (day) {
    headline = scrub == null ? dayName(day.date) : `Running total on ${dayName(day.date)}`;
    detail = `${rupees(day.net)} that day, from ${plural(day.trades, "trade")}.${scrub == null ? "" : " Click to open its journal."}`;
  } else if (!days.length) {
    headline = `No trades closed ${phrase}`;
    detail = "Pick a longer period to see how it has been going.";
  } else {
    headline = `You are ${net >= 0 ? "up" : "down"} ${phrase}`;
    const parts = [`${pulse.daysUp} of ${plural(days.length, "trading day")} ended in profit.`];
    if (pulse.previousNet != null) {
      const diff = net - pulse.previousNet;
      parts.push(`Your result is ${rupees(Math.abs(diff), false)} ${diff >= 0 ? "better" : "worse"} than ${previousPhrase}.`);
    }
    parts.push(pulse.belowPeak > 1 ? `You are ${rupees(pulse.belowPeak, false)} below your best point.` : "You are at your best point.");
    detail = parts.join(" ");
  }

  return (
    <section className="hero" data-loss={loss} aria-label="Net result">
      <Silk loss={loss} pulse={ripple} />
      <div className="flex flex-wrap justify-between gap-x-10 gap-y-5 px-5 pt-5 sm:px-8 sm:pt-8">
        <div className="min-w-0">
          <p className="font-medium">{headline}</p>
          <p className="hero-num num" data-testid="hero-net">{rupees(value)}</p>
          <p className="min-h-[2.9em] max-w-[36em] text-[17px] leading-[1.45]">{detail}</p>
          {days.length > 0 && (
            <p className="mt-1 text-[14px] text-white/80">
              Net realized P&L, after {rupees(pulse.costs, false)} in {pulse.costsVerified ? "verified" : "estimated"} charges.
            </p>
          )}
        </div>
        {days.length > 1 && (
          <button onClick={replay} className="inline-flex h-12 items-center gap-2.5 self-start rounded-full bg-white pl-4 pr-5 font-semibold text-[#0d120f] transition-transform hover:scale-[1.03] active:scale-95">
            {replayDay == null ? <Play className="size-[18px] fill-current" aria-hidden /> : <Pause className="size-[18px] fill-current" aria-hidden />}
            {replayDay == null ? "Replay it" : "Stop"}
          </button>
        )}
      </div>
      <svg
        ref={svg}
        className="hero-chart"
        role="img"
        aria-label={days.length ? `Running total ${phrase}, ending at ${rupees(net)}` : "No results to chart"}
        onPointerMove={onMove}
        onPointerLeave={() => setScrub(null)}
        onClick={() => scrub != null && router.push(`/journal?day=${days[scrub].date}`)}
      >
        {size.w > 0 && days.length > 0 && <Plot {...{ line, progress, days, totals, scrub, pad, inner, w: size.w, h: size.h }} />}
      </svg>
    </section>
  );
}

function Plot({ line, progress, days, totals, scrub, pad, inner, w, h }: { line: number[]; progress: number; days: Pulse["days"]; totals: number[]; scrub: number | null; pad: number; inner: number; w: number; h: number }) {
  const top = 30;
  const bottom = h - BARS - 50;
  const lo = Math.min(0, ...line);
  const hi = Math.max(0, ...line);
  const x = (i: number) => pad + (i / (N - 1)) * inner;
  const y = (v: number) => top + (1 - (v - lo) / (hi - lo || 1)) * (bottom - top);
  const end = progress * (N - 1);
  const whole = Math.floor(end);
  let d = "";
  for (let i = 0; i <= whole; i++) d += `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(line[i]).toFixed(1)}`;
  const tip = whole < N - 1 ? line[whole] + (line[whole + 1] - line[whole]) * (end - whole) : line[N - 1];
  const ex = x(end);
  const ey = y(tip);
  if (whole < N - 1) d += `L${ex.toFixed(1)} ${ey.toFixed(1)}`;

  const step = inner / days.length;
  const biggest = Math.max(1, ...days.map((r) => Math.abs(r.net)));
  const mid = h - 34 - BARS / 2;
  const sx = scrub == null ? 0 : x(((scrub + 1) / days.length) * (N - 1));
  return (
    <>
      <defs>
        <linearGradient id="hero-fill" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".34" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1={pad} x2={w - pad} y1={y(0)} y2={y(0)} stroke="#fff" opacity=".4" strokeDasharray="3 6" />
      <path d={`${d}L${ex} ${y(lo)}L${pad} ${y(lo)}Z`} fill="url(#hero-fill)" />
      <path d={d} fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      {scrub == null ? (
        <>
          <circle className="ping" cx={ex} cy={ey} r="6" fill="#fff" />
          <circle cx={ex} cy={ey} r="6" fill="#fff" />
        </>
      ) : (
        <>
          <line x1={sx} x2={sx} y1={top - 14} y2={h - 36} stroke="#fff" opacity=".6" />
          <circle cx={sx} cy={y(totals[scrub + 1])} r="7" fill="#fff" />
        </>
      )}
      {days.map((r, i) => {
        const shown = Math.min(1, progress * days.length - i);
        if (shown <= 0) return null;
        const bar = Math.max(2, (Math.abs(r.net) / biggest) * (BARS / 2) * shown);
        const width = Math.max(0.8, Math.min(step * 0.66, 26));
        return <rect key={r.date} x={pad + i * step + (step - width) / 2} y={r.net >= 0 ? mid - bar : mid} width={width} height={bar} rx={Math.min(2, width / 2)} fill="#fff" opacity={scrub == null ? (r.net >= 0 ? 0.92 : 0.45) : scrub === i ? 1 : 0.3} />;
      })}
      <text x={pad} y={h - 14}>{dayName(days[0].date, "short")}</text>
      {days.length > 1 && <text x={w - pad} y={h - 14} textAnchor="end">{dayName(days[days.length - 1].date, "short")}</text>}
    </>
  );
}
