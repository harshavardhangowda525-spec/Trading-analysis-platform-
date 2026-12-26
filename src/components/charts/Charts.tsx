"use client";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { cn, inr, pct } from "@/lib/utils";
import { VIZ, axisProps, heat } from "./theme";

/* eslint-disable @typescript-eslint/no-explicit-any */

function Tip({ active, payload, label, render }: any) {
  if (!active || !payload?.length) return null;
  return <div className="rounded-xl border border-line-2 bg-bg px-3 py-2 text-xs shadow-xl backdrop-blur">{render ? render(payload[0].payload, label) : null}</div>;
}

const tipRow = (k: string, v: React.ReactNode) => (
  <div className="flex justify-between gap-4">
    <span className="text-text-3">{k}</span>
    <span className="num font-semibold text-text">{v}</span>
  </div>
);

/** Horizontally scrollable frame so dense charts stay legible on phones. */
export function ChartFrame({ children, minWidth = 0, height = 240, className }: { children: React.ReactNode; minWidth?: number; height?: number; className?: string }) {
  return (
    <div className={cn("scroll-x -mx-1 px-1", className)}>
      <div style={{ minWidth, height }}>{children}</div>
    </div>
  );
}

export function EquityCurve({ data, startingCapital, height = 280 }: { data: { date: string; equity: number; cumulative: number; drawdown: number }[]; startingCapital: number; height?: number }) {
  const [mode, setMode] = useState<"cumulative" | "equity">("cumulative");
  const series = useMemo(() => [{ date: "start", equity: startingCapital, cumulative: 0, drawdown: 0 }, ...data], [data, startingCapital]);
  const last = series[series.length - 1]?.cumulative ?? 0;
  const color = last >= 0 ? VIZ.pos : VIZ.neg;
  return (
    <div>
      <div className="mb-2 flex justify-end gap-1" role="tablist" aria-label="Equity view">
        {(["cumulative", "equity"] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cn("h-7 rounded-lg px-2.5 text-xs font-semibold", mode === m ? "bg-ink/[0.08] text-text" : "text-text-3")}>
            {m === "cumulative" ? "Cumulative P&L" : "Account equity"}
          </button>
        ))}
      </div>
      <ChartFrame height={height}>
        <ResponsiveContainer>
          <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={VIZ.grid} vertical={false} />
            <XAxis dataKey="date" {...axisProps} minTickGap={40} tickFormatter={(d) => (d === "start" ? "" : d.slice(5))} />
            <YAxis {...axisProps} width={56} tickFormatter={(v) => inr(v, { compact: true, decimals: 0 })} domain={["auto", "auto"]} />
            {mode === "cumulative" && <ReferenceLine y={0} stroke={VIZ.zero} />}
            <Tooltip cursor={{ stroke: VIZ.zero }} content={<Tip render={(p: any) => (<><p className="mb-1 font-semibold">{p.date === "start" ? "Start" : p.date}</p>{tipRow("Cumulative", inr(p.cumulative, { sign: true }))}{tipRow("Equity", inr(p.equity))}{tipRow("Drawdown", inr(-p.drawdown))}</>)} />} />
            <Area type="monotone" dataKey={mode} stroke={color} strokeWidth={2} fill="url(#eqFill)" animationDuration={1100} dot={false} activeDot={{ r: 4, stroke: VIZ.surface, strokeWidth: 2 }} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartFrame>
    </div>
  );
}

export function DrawdownChart({ data, height = 200 }: { data: { date: string; drawdown: number; drawdownPct: number | null }[]; height?: number }) {
  return (
    <ChartFrame height={height}>
      <ResponsiveContainer>
        <AreaChart data={data.map((d) => ({ ...d, dd: -d.drawdown }))} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={VIZ.grid} vertical={false} />
          <XAxis dataKey="date" {...axisProps} minTickGap={40} tickFormatter={(d) => d.slice(5)} />
          <YAxis {...axisProps} width={56} tickFormatter={(v) => inr(v, { compact: true, decimals: 0 })} />
          <Tooltip content={<Tip render={(p: any) => (<><p className="mb-1 font-semibold">{p.date}</p>{tipRow("Drawdown", inr(-p.drawdown))}{tipRow("From peak", p.drawdownPct == null ? "—" : pct(-p.drawdownPct, 2))}</>)} />} />
          <Area type="stepAfter" dataKey="dd" stroke={VIZ.neg} strokeWidth={2} fill={VIZ.neg} fillOpacity={0.15} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/** Signed bars: position above/below zero is the primary encoding; color is secondary. */
export function PnlBars({ data, height = 220, minWidth = 0, labelKey = "label" }: { data: { label: string; netPnl: number; trades?: number; winRate?: number | null }[]; height?: number; minWidth?: number; labelKey?: string }) {
  return (
    <ChartFrame height={height} minWidth={minWidth}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid stroke={VIZ.grid} vertical={false} />
          <XAxis dataKey={labelKey} {...axisProps} interval="preserveStartEnd" minTickGap={8} />
          <YAxis {...axisProps} width={56} tickFormatter={(v) => inr(v, { compact: true, decimals: 0 })} />
          <ReferenceLine y={0} stroke={VIZ.zero} />
          <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<Tip render={(p: any) => (<><p className="mb-1 font-semibold">{p[labelKey]}</p>{tipRow("Net P&L", inr(p.netPnl, { sign: true }))}{p.trades != null && tipRow("Trades", p.trades)}{p.winRate != null && tipRow("Win rate", pct(p.winRate))}</>)} />} />
          <Bar dataKey="netPnl" radius={[4, 4, 4, 4]} maxBarSize={36} animationDuration={800}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.netPnl >= 0 ? VIZ.pos : VIZ.neg} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function HorizontalPnl({ data, height }: { data: { label: string; netPnl: number; trades: number }[]; height?: number }) {
  const h = height ?? Math.max(160, data.length * 30 + 20);
  return (
    <div style={{ height: h }}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 4, bottom: 0 }} barCategoryGap="25%">
          <CartesianGrid stroke={VIZ.grid} horizontal={false} />
          <XAxis type="number" {...axisProps} tickFormatter={(v) => inr(v, { compact: true, decimals: 0 })} />
          <YAxis type="category" dataKey="label" {...axisProps} width={150} tick={{ fill: VIZ.axis, fontSize: 13 }} />
          <ReferenceLine x={0} stroke={VIZ.zero} />
          <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<Tip render={(p: any) => (<><p className="mb-1 font-semibold">{p.label}</p>{tipRow("Net P&L", inr(p.netPnl, { sign: true }))}{tipRow("Trades", p.trades)}</>)} />} />
          <Bar dataKey="netPnl" radius={4} maxBarSize={18}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.netPnl >= 0 ? VIZ.pos : VIZ.neg} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Histogram({ data, height = 220 }: { data: { from: number; to: number; count: number }[]; height?: number }) {
  const d = data.map((b) => ({ ...b, label: inr((b.from + b.to) / 2, { compact: true, decimals: 0 }), mid: (b.from + b.to) / 2 }));
  return (
    <ChartFrame height={height} minWidth={420}>
      <ResponsiveContainer>
        <BarChart data={d} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
          <CartesianGrid stroke={VIZ.grid} vertical={false} />
          <XAxis dataKey="label" {...axisProps} interval={1} />
          <YAxis {...axisProps} width={32} allowDecimals={false} />
          <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<Tip render={(p: any) => (<>{tipRow("Range", `${inr(p.from)} to ${inr(p.to)}`)}{tipRow("Trades", p.count)}</>)} />} />
          <Bar dataKey="count" radius={[4, 4, 0, 0]}>
            {d.map((b, i) => (
              <Cell key={i} fill={b.mid >= 0 ? VIZ.pos : VIZ.neg} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function RRScatter({ data, height = 240 }: { data: { risk: number; pnl: number; symbol: string; r: number }[]; height?: number }) {
  return (
    <ChartFrame height={height}>
      <ResponsiveContainer>
        <ScatterChart margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={VIZ.grid} />
          <XAxis type="number" dataKey="risk" name="Planned risk" {...axisProps} tickFormatter={(v) => inr(v, { compact: true, decimals: 0 })} />
          <YAxis type="number" dataKey="pnl" name="Net P&L" {...axisProps} width={56} tickFormatter={(v) => inr(v, { compact: true, decimals: 0 })} />
          <ZAxis range={[64, 64]} />
          <ReferenceLine y={0} stroke={VIZ.zero} />
          <Tooltip content={<Tip render={(p: any) => (<><p className="mb-1 font-semibold">{p.symbol}</p>{tipRow("Planned risk", inr(p.risk))}{tipRow("Net P&L", inr(p.pnl, { sign: true }))}{tipRow("Result", `${p.r.toFixed(2)}R`)}</>)} />} />
          <Scatter data={data} stroke={VIZ.surface} strokeWidth={2}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.pnl >= 0 ? VIZ.pos : VIZ.neg} />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/** Monthly return heatmap (years × months) — value printed in every cell. */
export function MonthlyHeatmap({ months }: { months: { key: string; netPnl: number }[] }) {
  const years = [...new Set(months.map((m) => m.key.slice(0, 4)))].sort();
  const max = Math.max(1, ...months.map((m) => Math.abs(m.netPnl)));
  const get = (y: string, i: number) => months.find((m) => m.key === `${y}-${String(i + 1).padStart(2, "0")}`);
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return (
    <div className="scroll-x">
      <table className="w-full min-w-[640px] border-separate border-spacing-1 text-xs">
        <thead>
          <tr>
            <th className="text-left font-semibold text-text-3">Year</th>
            {names.map((n) => <th key={n} className="font-semibold text-text-3">{n}</th>)}
          </tr>
        </thead>
        <tbody>
          {years.map((y) => (
            <tr key={y}>
              <td className="num pr-2 font-semibold text-text-2">{y}</td>
              {names.map((_, i) => {
                const v = get(y, i);
                return (
                  <td key={i} className="num h-10 rounded-lg text-center text-xs font-semibold" style={v ? { background: heat(v.netPnl, Math.abs(v.netPnl) / max), color: "#fff" } : undefined}>
                    {v ? inr(v.netPnl, { compact: true, sign: true, decimals: 1 }) : "—"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CategoryBars({ data, height = 220, valueKey, unit = "pct" }: { data: Record<string, any>[]; height?: number; valueKey: string; unit?: "pct" | "inr" | "num" }) {
  const format = (v: number) => (unit === "pct" ? `${Math.round(v)}%` : unit === "inr" ? inr(v, { compact: true, decimals: 0 }) : String(v));
  return (
    <ChartFrame height={height}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid stroke={VIZ.grid} vertical={false} />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis {...axisProps} width={44} tickFormatter={(v) => format(v)} />
          <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<Tip render={(p: any) => (<><p className="mb-1 font-semibold">{p.full ?? p.label}</p>{tipRow(valueKey === "winRate" ? "Win rate" : valueKey, format(p[valueKey]))}{p.trades != null && tipRow("Trades", p.trades)}</>)} />} />
          <Bar dataKey={valueKey} radius={[4, 4, 0, 0]} fill={VIZ.cat[0]} maxBarSize={40} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
