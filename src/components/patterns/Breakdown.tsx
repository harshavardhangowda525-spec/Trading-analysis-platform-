"use client";
import { useState } from "react";
import { DIMENSIONS, type Dimension, type Group } from "@/lib/engine/pulse";
import { toneOf } from "@/components/home/parts";
import { cn, rupees } from "@/lib/utils";

const MAX_COLUMNS = 12;

/** Signed columns that slide into place when the breakdown changes. */
export function Breakdown({ data }: { data: Record<Dimension, Group[]> }) {
  const [dim, setDim] = useState<Dimension>("strategy");
  const all = data[dim];
  // With many stocks, keep the strongest and weakest.
  const list = all.length <= MAX_COLUMNS ? all : [...all.slice(0, MAX_COLUMNS / 2), ...all.slice(-MAX_COLUMNS / 2)];
  const up = Math.max(0, ...list.map((g) => g.net));
  const down = Math.max(0, ...list.map((g) => -g.net));
  const span = up + down || 1;
  const zero = (up / span) * 100;
  const best = list.reduce<Group | null>((a, g) => (!a || g.net > a.net ? g : a), null);
  const worst = list.reduce<Group | null>((a, g) => (!a || g.net < a.net ? g : a), null);
  const title = !best
    ? "Nothing recorded for this yet"
    : best.net <= 0
      ? `${best.phrase} loses the least`
      : `${best.phrase} earns the most${worst && worst.net < 0 ? `. ${worst.phrase} loses the most` : ""}`;

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <div className="seg" role="group" aria-label="Break down by">
          {DIMENSIONS.map((d) => <button key={d.id} aria-pressed={dim === d.id} onClick={() => setDim(d.id)}>{d.label}</button>)}
        </div>
      </div>
      {list.length === 0 ? (
        <p className="py-6 text-text-3">{dim === "mood" ? "Pick a mood in your journal and it will show up here." : "Add a strategy to your trades and it will show up here."}</p>
      ) : (
        <div className="cols mt-5" role="list" aria-label="Net result by group">
          {list.map((g, i) => {
            const h = Math.max(0.8, (Math.abs(g.net) / span) * 100);
            const pos = g.net >= 0;
            return (
              <div className="col" key={i} role="listitem">
                <div style={{ "--z": `${zero}%` } as React.CSSProperties}>
                  <i style={{ top: `${pos ? zero - h : zero}%`, height: `${h}%`, background: pos ? "var(--viz-pos)" : "var(--viz-neg)" }} />
                  <b className={cn("num", toneOf(g.net))} style={{ top: `calc(${pos ? zero - h : zero + h}% ${pos ? "- 25px" : "+ 3px"})` }}>{rupees(g.net)}</b>
                </div>
                <p className="text-sm font-medium leading-tight [overflow-wrap:anywhere]">{g.label}<span className="mt-0.5 block text-xs font-normal text-text-3">{g.wins} of {g.trades} won</span></p>
              </div>
            );
          })}
        </div>
      )}
      {all.length > list.length && <p className="mt-2 text-sm text-text-3">Showing your {MAX_COLUMNS / 2} best and {MAX_COLUMNS / 2} worst of {all.length}.</p>}
    </section>
  );
}
