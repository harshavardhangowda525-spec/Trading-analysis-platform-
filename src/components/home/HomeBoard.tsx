"use client";
import Link from "next/link";
import { useState } from "react";
import type { DayResult, Group, Now, Pulse } from "@/lib/engine/pulse";
import { buttonClass } from "@/components/ui/primitives";
import { cn, dayName, plural, rupees } from "@/lib/utils";
import { Hero } from "./Hero";
import { MonthCalendar } from "./MonthCalendar";
import { Arc, Money, Pips, Split } from "./parts";

export interface HomePeriod {
  id: string;
  label: string;
  /** Completes "You are up …". */
  phrase: string;
  previousPhrase: string;
  pulse: Pulse;
}

const delay = (i: number) => ({ "--i": i }) as React.CSSProperties;

export function HomeBoard({ periods, initial, now, days, today, journal }: { periods: HomePeriod[]; initial: string; now: Now; days: DayResult[]; today: string; journal: { day: string; written: boolean; carried: string | null } }) {
  const [id, setId] = useState(initial);
  const period = periods.find((p) => p.id === id) ?? periods[0];
  const { pulse } = period;
  const choose = (next: string) => {
    setId(next);
    const q = new URLSearchParams(location.search);
    q.set("range", next);
    history.replaceState(null, "", `?${q}`); // keeps the choice when moving to other pages
  };
  const biggest = Math.max(1, ...[...pulse.helping, ...pulse.hurting].map((g) => Math.abs(g.net)));

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-3.5">
        <h1 className="text-[clamp(26px,3vw,34px)] font-semibold leading-tight tracking-tight">How it’s going</h1>
        <div className="seg" role="group" aria-label="Period">
          {periods.map((p) => <button key={p.id} aria-pressed={p.id === period.id} onClick={() => choose(p.id)}>{p.label}</button>)}
        </div>
      </div>

      <Hero pulse={pulse} phrase={period.phrase} previousPhrase={period.previousPhrase} />

      <div className="mt-3.5 grid grid-cols-1 gap-3.5 md:grid-cols-3">
        {now.last && (
          <NowCard i={1} title={`Last session, ${dayName(now.last.day.date, "short")}`} net={now.last.day.net} values={now.last.trades}>
            {now.last.day.wins} of {plural(now.last.day.trades, "trade")} won.{now.usualDay != null && days.length > 1 && <> Your usual day is <span className="whitespace-nowrap">{rupees(now.usualDay)}</span>.</>}
          </NowCard>
        )}
        <NowCard i={2} title="This week" net={now.week.net} values={now.week.days.map((d) => d.net)}>
          {now.week.days.length ? `${now.week.days.filter((d) => d.net >= 1).length} of ${plural(now.week.days.length, "day")} in profit.` : "No trades closed yet this week."}
        </NowCard>
        <NowCard i={3} title={`${dayName(`${now.month.key}-01`, "month")} so far`} net={now.month.net} values={now.month.days.map((d) => d.net)}>
          {now.previousMonth ? <>{dayName(`${now.previousMonth.key}-01`, "month")} finished at <span className="whitespace-nowrap">{rupees(now.previousMonth.net)}</span>.</> : now.month.days.length ? `${now.month.days.filter((d) => d.net >= 1).length} of ${plural(now.month.days.length, "day")} in profit.` : "No trades closed yet this month."}
        </NowCard>
      </div>

      <div key={`why-${period.id}`} className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <Reasons i={4} title="What’s making you money" groups={pulse.helping} max={biggest} empty="Nothing stands out in this period yet." />
        <Reasons i={5} title="What’s costing you money" groups={pulse.hurting} max={biggest} empty="Nothing is consistently losing money in this period." />
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <section className="card rise" style={delay(6)}>
          <h2 className="text-xl font-semibold tracking-tight">How often you win</h2>
          <Frequency pulse={pulse} />
        </section>
        <section className="card rise" style={delay(7)}><MonthCalendar days={days} today={today} /></section>
      </div>

      <section className="card mt-3.5 flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">{journal.written ? `${dayName(journal.day)} is written up` : `You haven’t written up ${dayName(journal.day)}`}</h2>
          <p className="mt-1 text-text-3">{journal.carried ? `Last time you wanted to: ${journal.carried}` : "Note what happened and one thing to improve."}</p>
        </div>
        <Link href={`/journal?day=${journal.day}`} className={buttonClass("primary", "lg")}>{journal.written ? "Open entry" : "Write it now"}</Link>
      </section>
    </>
  );
}

function NowCard({ i, title, net, values, children }: { i: number; title: string; net: number; values: number[]; children: React.ReactNode }) {
  return (
    <section className="card rise flex flex-col max-md:grid max-md:grid-cols-2 max-md:gap-x-4" style={delay(i)}>
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="big mb-1.5 mt-2 text-[clamp(26px,2.7vw,36px)]"><Money value={net} /></p>
        <p className="mb-3 text-sm text-text-3 max-md:mb-0">{children}</p>
      </div>
      <div className="mt-auto max-md:my-auto">{values.length > 0 && <Pips values={values} />}</div>
    </section>
  );
}

function Reasons({ i, title, groups, max, empty }: { i: number; title: string; groups: Group[]; max: number; empty: string }) {
  return (
    <section className="card rise" style={delay(i)}>
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {groups.length === 0 && <p className="py-4 text-text-3">{empty}</p>}
      <ul>
        {groups.map((g, n) => (
          <li key={g.dim + g.key} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 py-3.5", n > 0 && "border-t border-line")}>
            <h3 className="font-semibold">{g.phrase}</h3>
            <Money value={g.net} className="text-lg font-semibold tracking-tight" />
            <span className="text-sm text-text-3">{g.wins} of {plural(g.trades, "trade")} won</span>
            <span className="split col-span-2 mt-1.5 !h-2" aria-hidden><i style={{ width: `${(Math.abs(g.net) / max) * 100}%`, background: g.net >= 0 ? "var(--viz-pos)" : "var(--viz-neg)" }} /></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Frequency({ pulse: p }: { pulse: Pulse }) {
  if (!p.days.length) return <p className="py-4 text-text-3">No trades closed in this period.</p>;
  const share = p.daysUp / p.days.length;
  const strong = "font-semibold whitespace-nowrap";
  return (
    <>
      <Arc share={share} fill="var(--viz-pos)" rest="var(--viz-neg)">
        <p className="big text-[46px]">{Math.round(share * 100)}%</p>
        <p className="text-sm text-text-3">of days in profit</p>
      </Arc>
      <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-2.5">
        <b className={cn(strong, "text-pos")}>{plural(p.daysUp, "day")} up</b><Split a={p.daysUp} b={p.daysDown} /><b className={cn(strong, "text-neg")}>{p.daysDown} down</b>
        <b className={cn(strong, "text-pos")}>{plural(p.tradesUp, "trade")} up</b><Split a={p.tradesUp} b={p.tradesDown} /><b className={cn(strong, "text-neg")}>{p.tradesDown} down</b>
        {p.avgUpDay != null && p.avgDownDay != null && (
          <><b className={cn(strong, "text-pos")}>{rupees(p.avgUpDay, false)}</b><Split a={p.avgUpDay} b={p.avgDownDay} /><b className={cn(strong, "text-neg")}>{rupees(p.avgDownDay, false)}</b></>
        )}
      </div>
      <p className="mt-2.5 text-sm text-text-3">
        {p.avgUpDay != null && p.avgDownDay != null && "The last row is your average good day against your average bad day. "}
        Your longest run was {plural(p.runUp, "day")} up and {plural(p.runDown, "day")} down.
        {p.daysFlat > 0 && ` ${plural(p.daysFlat, "day")} broke even.`}
      </p>
    </>
  );
}
