"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DayResult } from "@/lib/engine/pulse";
import { dayName, plural, rupees } from "@/lib/utils";
import { heat } from "@/components/charts/theme";
import { Money } from "./parts";

const NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const short = (n: number) => {
  const a = Math.abs(n);
  return `${n >= 0 ? "+" : "−"}${a >= 1e5 ? `${(a / 1e5).toFixed(1)}L` : a >= 1e3 ? `${(a / 1e3).toFixed(1)}k` : Math.round(a)}`;
};

/** One month of daily results; each trading day opens its journal page. */
export function MonthCalendar({ days, today }: { days: DayResult[]; today: string }) {
  const [month, setMonth] = useState((days[days.length - 1]?.date ?? today).slice(0, 7));
  const [y, m] = month.split("-").map(Number);
  const inMonth = new Map(days.filter((d) => d.date.startsWith(month)).map((d) => [d.date, d]));
  const results = [...inMonth.values()];
  const max = Math.max(1, ...results.map((d) => Math.abs(d.net)));
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const all = Array.from({ length: count }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, "0")}`;
    return { date, n: i + 1, col: (new Date(Date.UTC(y, m - 1, i + 1)).getUTCDay() + 6) % 7 };
  });
  // Weekends only appear when there was a special session.
  const cols = 1 + Math.max(4, ...all.filter((d) => inMonth.has(d.date)).map((d) => d.col));
  const cells = all.filter((d) => d.col < cols);
  const shift = (n: number) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  };
  const first = (days[0]?.date ?? today).slice(0, 7);
  const net = results.reduce((a, d) => a + d.net, 0);
  const arrow = "grid size-11 place-items-center rounded-full bg-field disabled:opacity-35";
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">{dayName(`${month}-01`, "monthYear")}</h2>
          <p className="text-sm">{results.length ? <><Money value={net} />, {results.filter((d) => d.net >= 1).length} of {plural(results.length, "day")} up</> : <span className="text-text-3">No trades closed</span>}</p>
        </div>
        <div className="flex gap-1.5">
          <button className={arrow} onClick={() => shift(-1)} disabled={month <= first} aria-label="Previous month"><ChevronLeft className="size-5" /></button>
          <button className={arrow} onClick={() => shift(1)} disabled={month >= today.slice(0, 7)} aria-label="Next month"><ChevronRight className="size-5" /></button>
        </div>
      </div>
      <div key={month} className="mt-3.5 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {NAMES.slice(0, cols).map((n) => <span key={n} className="text-center text-xs text-text-3">{n}</span>)}
        {cells.map((c, i) => {
          const r = inMonth.get(c.date);
          const style = { "--i": i, ...(i === 0 ? { gridColumnStart: c.col + 1 } : {}), ...(r ? { background: heat(r.net, Math.abs(r.net) / max) } : {}) } as React.CSSProperties;
          return r ? (
            <Link key={c.date} href={`/journal?day=${c.date}`} className="cal-day" style={style} aria-label={`${dayName(c.date)}, ${rupees(r.net)}, ${plural(r.trades, "trade")}`}>
              {c.n}
              <b className="num text-[15px] font-semibold max-sm:text-[13px]">{short(r.net)}</b>
            </Link>
          ) : (
            <div key={c.date} className="cal-day off" style={style}>{c.n}</div>
          );
        })}
      </div>
    </div>
  );
}
