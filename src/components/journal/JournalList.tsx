"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Minus, Search } from "lucide-react";
import { Badge, Input, Select, buttonClass } from "@/components/ui/primitives";
import { Money } from "@/components/home/parts";
import { localDate, zonedParts } from "@/lib/engine/time";
import { cn, dayName, duration, inr, pct, plural } from "@/lib/utils";
import type { TradeLite } from "./TradeRow";

const PAGE = 60;

export function JournalList({ trades, strategies, tz, initialFilter }: { trades: TradeLite[]; strategies: string[]; tz: string; initialFilter?: string }) {
  const [q, setQ] = useState("");
  const [outcome, setOutcome] = useState("all");
  const [strategy, setStrategy] = useState("all");
  const [journal, setJournal] = useState(initialFilter === "unjournaled" ? "missing" : "all");
  const [sort, setSort] = useState("recent");
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);

  const list = useMemo(() => {
    const s = q.trim().toUpperCase();
    return trades
      .filter(
        (t) =>
          (!s || t.tradingsymbol.includes(s) || (t.strategy ?? "").toUpperCase().includes(s)) &&
          (outcome === "all" || t.outcome === outcome) &&
          (strategy === "all" || (strategy === "none" ? !t.strategy : t.strategy === strategy)) &&
          (journal === "all" || (journal === "missing" ? !t.journaled : t.journaled))
      )
      .sort((a, b) => (sort === "best" ? b.netPnl - a.netPnl : sort === "worst" ? a.netPnl - b.netPnl : b.exitAt.localeCompare(a.exitAt)));
  }, [trades, q, outcome, strategy, journal, sort]);

  // Day totals cover every matching trade, not only the rows on screen.
  const dayNet = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of list) m.set(localDate(t.exitAt, tz), (m.get(localDate(t.exitAt, tz)) ?? 0) + t.netPnl);
    return m;
  }, [list, tz]);

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setLimit(PAGE);
  };
  const shown = list.slice(0, limit);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-text-3" aria-hidden />
          <Input aria-label="Search trades" placeholder="Search symbol or strategy" value={q} onChange={(e) => reset(setQ)(e.target.value)} className="h-12 pl-10" />
        </div>
        <div className="seg" role="group" aria-label="Outcome">
          {[["all", "All"], ["win", "Profit"], ["loss", "Loss"], ["breakeven", "Even"]].map(([id, label]) => <button key={id} aria-pressed={outcome === id} onClick={() => reset(setOutcome)(id)}>{label}</button>)}
        </div>
      </div>
      <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <Select aria-label="Strategy" value={strategy} onChange={(e) => reset(setStrategy)(e.target.value)}>
          <option value="all">All strategies</option>
          <option value="none">No strategy recorded</option>
          {strategies.map((s) => <option key={s}>{s}</option>)}
        </Select>
        <Select aria-label="Notes" value={journal} onChange={(e) => reset(setJournal)(e.target.value)}>
          <option value="all">With or without notes</option>
          <option value="missing">Missing notes</option>
          <option value="done">With notes</option>
        </Select>
        <Select aria-label="Sort" value={sort} onChange={(e) => reset(setSort)(e.target.value)}>
          <option value="recent">Newest first</option>
          <option value="best">Biggest profit</option>
          <option value="worst">Biggest loss</option>
        </Select>
      </div>
      <p className="px-1">{plural(list.length, "trade")}, <Money value={list.reduce((a, t) => a + t.netPnl, 0)} className="font-semibold" /> after charges</p>

      {list.length === 0 && <p className="px-1 py-8 text-text-3">No trades match. Clear the search or pick another filter.</p>}
      <ul>
        {shown.map((t, i) => {
          const d = localDate(t.exitAt, tz);
          const newDay = sort === "recent" && (i === 0 || localDate(shown[i - 1].exitAt, tz) !== d);
          return (
            <li key={t.tradeKey}>
              {newDay && (
                <div className="flex justify-between px-1 pb-2 pt-6 font-semibold">
                  <Link href={`/journal?day=${d}`} className="hover:underline">{dayName(d)}</Link>
                  <Money value={dayNet.get(d) ?? 0} />
                </div>
              )}
              <Row t={t} tz={tz} showDate={sort !== "recent"} open={open === t.tradeKey} toggle={() => setOpen(open === t.tradeKey ? null : t.tradeKey)} />
            </li>
          );
        })}
      </ul>
      {list.length > limit && <button className={cn(buttonClass("primary", "lg"), "mt-4")} onClick={() => setLimit(limit + PAGE)}>Show more</button>}
    </div>
  );
}

const clock = (iso: string, tz: string) => {
  const p = zonedParts(iso, tz);
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
};
const when = (iso: string, tz: string) => `${dayName(localDate(iso, tz), "short")}, ${clock(iso, tz)}`;

function Row({ t, tz, showDate, open, toggle }: { t: TradeLite; tz: string; showDate: boolean; open: boolean; toggle: () => void }) {
  const Icon = t.outcome === "win" ? ArrowUpRight : t.outcome === "loss" ? ArrowDownRight : Minus;
  const facts: [string, React.ReactNode][] = [
    ["Entry", `${inr(t.avgEntry)} on ${when(t.entryAt, tz)}`],
    ["Exit", `${inr(t.avgExit)} on ${when(t.exitAt, tz)}`],
    ["Quantity", t.quantity],
    ["Before charges", inr(t.grossPnl, { sign: true })],
    [t.costStatus === "verified" ? "Charges" : "Charges, estimated", inr(t.grossPnl - t.netPnl)],
    ["Return", pct(t.returnPct, 2, true)],
    ["Market", `${t.exchange}, ${t.product}`],
  ];
  return (
    <div className="mt-1.5 overflow-hidden rounded-2xl bg-surface">
      <button onClick={toggle} aria-expanded={open} className="grid min-h-16 w-full grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3.5 py-2.5 pl-3 pr-4 text-left md:grid-cols-[40px_minmax(0,1.3fr)_minmax(0,1fr)_120px]">
        <span className="grid size-10 place-items-center rounded-full text-white" style={{ background: t.outcome === "win" ? "#0f8059" : t.outcome === "loss" ? "#c04a26" : "#5a635e" }}><Icon className="size-[18px]" strokeWidth={2.6} aria-label={t.outcome === "win" ? "Profit" : t.outcome === "loss" ? "Loss" : "Breakeven"} /></span>
        <span className="min-w-0">
          <b className="font-semibold">{t.tradingsymbol}</b> <span className="text-sm text-text-3">{t.direction === "LONG" ? "long" : "short"}</span>
          <span className="flex items-center gap-2 text-sm text-text-3"><span className={cn("truncate", !t.strategy && "max-sm:hidden")}>{t.strategy ?? "No strategy recorded"}</span>{!t.journaled && <Badge tone="warn" className="shrink-0">Needs notes</Badge>}</span>
        </span>
        <span className="hidden text-sm text-text-3 md:block">{showDate ? when(t.exitAt, tz) : clock(t.exitAt, tz)}, held {duration(t.holdingSeconds)}</span>
        <Money value={t.netPnl} className="text-right text-[17px] font-semibold" />
      </button>
      <div className="drawer" data-open={open}>
        <div>
          <dl className="grid grid-cols-2 gap-3.5 px-4 pb-4 pt-2 sm:grid-cols-3 md:pl-[66px] lg:grid-cols-4">
            {facts.map(([k, v]) => <div key={k}><dt className="text-xs text-text-3">{k}</dt><dd className="num font-medium">{v}</dd></div>)}
            <Link href={`/journal/trade?key=${encodeURIComponent(t.tradeKey)}`} className={cn(buttonClass("subtle"), "self-end justify-self-start")}>Review this trade</Link>
          </dl>
        </div>
      </div>
    </div>
  );
}
