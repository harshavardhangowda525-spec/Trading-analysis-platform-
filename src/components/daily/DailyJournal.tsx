"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { blankEntry, carriedNote, DEMO_DAILY_KEY, isBlank, KEPT, MOODS, SLIPS, type DailyEntry } from "@/lib/daily";
import { Input } from "@/components/ui/primitives";
import { Money } from "@/components/home/parts";
import { cn, dayName, plural, rupees } from "@/lib/utils";

export interface JournalDay {
  date: string;
  net: number;
  trades: { key: string; symbol: string; side: "long" | "short"; time: string; net: number }[];
}

type SaveState = { kind: "idle" | "saving" | "saved" | "error"; text: string };
const PAGE = 60;

export function DailyJournal({ days, entries, today, initialDay, mode, ready }: { days: JournalDay[]; entries: DailyEntry[]; today: string; initialDay: string; mode: "demo" | "live"; ready: boolean }) {
  const [book, setBook] = useState(() => new Map(entries.map((e) => [e.day, e])));
  const [day, setDay] = useState(initialDay);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [state, setState] = useState<SaveState>({ kind: "idle", text: "" });
  const { queue, retry } = useSaver(mode, setState);
  const list = useRef<HTMLDivElement>(null);

  // Demo entries are kept in this browser only.
  useEffect(() => {
    if (mode !== "demo") return;
    try {
      const saved = JSON.parse(localStorage.getItem(DEMO_DAILY_KEY) ?? "{}") as Record<string, DailyEntry>;
      setBook((b) => new Map([...b, ...Object.values(saved).map((e) => [e.day, { ...blankEntry(e.day), ...e }] as const)]));
    } catch {
      /* unreadable storage: keep the samples */
    }
  }, [mode]);

  const byDate = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);
  const written = useCallback((d: string) => (book.has(d) && !isBlank(book.get(d)!) ? book.get(d)! : null), [book]);
  const dates = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = [...new Set([today, day, ...days.map((d) => d.date), ...book.keys()])].sort().reverse();
    if (!q) return all;
    return all.filter((d) => {
      const e = book.get(d);
      return e && [e.mood, e.experience, e.wentWell, e.improve, ...e.slips].join(" ").toLowerCase().includes(q);
    });
  }, [days, book, query, today, day]);

  useEffect(() => {
    list.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [day]);

  const entry = book.get(day) ?? blankEntry(day);
  const result = byDate.get(day);
  const carried = carriedNote(book.values(), day);

  const open = (d: string) => {
    setDay(d);
    const q = new URLSearchParams(location.search);
    q.set("day", d);
    history.replaceState(null, "", `?${q}`);
  };
  const edit = <K extends keyof DailyEntry>(k: K, v: DailyEntry[K]) => {
    const next = { ...entry, [k]: v };
    setBook((b) => new Map(b).set(day, next));
    queue(next);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[clamp(26px,3vw,34px)] font-semibold leading-tight tracking-tight">Journal</h1>
        <p role="status" className={cn("text-sm", state.kind === "error" ? "text-neg" : "text-text-3")}>
          {state.text}
          {state.kind === "error" && <button onClick={retry} className="ml-2 min-h-11 font-semibold underline underline-offset-2">Try again</button>}
        </p>
      </div>
      {!ready && <p className="card mb-3.5 text-warn" role="alert">Your daily journal has no storage yet, so entries can’t be saved. Run db/migrations/003_daily_journal.sql on the database, then reload.</p>}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3.5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="min-w-0 lg:sticky lg:top-20">
          <Input type="search" placeholder="Search your notes" aria-label="Search your notes" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} className="mb-2.5 h-[46px]" />
          <div ref={list} className="flex gap-1 overflow-x-auto p-1 [scrollbar-width:thin] lg:grid lg:max-h-[calc(100dvh-170px)] lg:overflow-y-auto">
            {dates.slice(0, limit).map((d) => {
              const r = byDate.get(d);
              const e = written(d);
              return (
                <button key={d} onClick={() => open(d)} aria-pressed={d === day} className="grid min-h-[60px] shrink-0 grid-cols-[44px_auto] items-center gap-3 rounded-[14px] p-2 text-left transition-colors hover:bg-surface aria-pressed:bg-surface lg:grid-cols-[44px_minmax(0,1fr)_auto]">
                  <span className={cn("grid size-11 place-items-center rounded-xl text-[17px] font-semibold", r ? "text-white" : "bg-surface-2 text-text-2")} style={r ? { background: r.net >= 0 ? "#0f8059" : "#c04a26" } : undefined}>{+d.slice(8)}</span>
                  <span className="min-w-0">
                    <b className="block text-[15px] font-semibold">{d === today ? "Today" : dayName(d, "weekday")}</b>
                    <small className="block truncate text-xs text-text-3 max-lg:max-w-[90px]">{e ? e.improve || e.experience || "Written" : dayName(d, "month")}</small>
                  </span>
                  {r && <Money value={r.net} className="text-[15px] font-semibold max-lg:hidden" />}
                </button>
              );
            })}
            {dates.length === 0 && <p className="p-2.5 text-text-3">No entry mentions that.</p>}
            {dates.length > limit && <button onClick={() => setLimit(limit + PAGE)} className="min-h-11 shrink-0 rounded-[14px] px-3 font-semibold hover:bg-surface">Show older days</button>}
          </div>
        </div>

        <div key={day} className="min-w-0">
          <section className="hero rise !rounded-[22px]" data-loss={result ? result.net < 0 : false}>
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 p-6">
              <div>
                <h2 className="text-xl font-semibold">{dayName(day)}</h2>
                <p className="big num mt-1 text-[clamp(36px,5vw,56px)]">{result ? rupees(result.net) : "No trades closed"}</p>
              </div>
              {result && (
                <ul className="w-full sm:w-auto sm:min-w-[270px]">
                  {result.trades.slice(0, 6).map((t) => (
                    <li key={t.key}>
                      <Link href={`/journal/trade?key=${encodeURIComponent(t.key)}`} className="flex justify-between gap-5 py-1 text-[15px] hover:underline max-sm:py-2.5">
                        <span>{t.symbol} {t.side}, {t.time}</span>
                        <b className="num">{rupees(t.net)}</b>
                      </Link>
                    </li>
                  ))}
                  {result.trades.length > 6 && <li className="text-[15px]">and {plural(result.trades.length - 6, "more trade")}</li>}
                </ul>
              )}
            </div>
          </section>

          <div className="card rise mt-3.5 !pb-1 !pt-5" style={{ "--i": 1 } as React.CSSProperties}>
            {carried && (
              <div className="carry mt-0.5 rounded-[18px] bg-field px-5 py-4">
                <p className="text-sm text-text-3">On {dayName(carried.day)} you wanted to</p>
                <p className="mb-3 mt-1 text-[19px] font-medium leading-snug">{carried.improve}</p>
                <Choices label="Did you do it?" options={KEPT} value={entry.kept} onChange={(v) => edit("kept", v)} />
              </div>
            )}
            <Question title="How did you feel while trading?"><Choices label="Mood" options={MOODS.map(same)} value={entry.mood} onChange={(v) => edit("mood", v)} /></Question>
            <Writing title="What did you experience today?" placeholder="The market, your entries, anything that surprised you" max={8000} value={entry.experience} onChange={(v) => edit("experience", v)} />
            <Question title="Any of these happen?">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Mistakes">
                {SLIPS.map((s) => {
                  const on = entry.slips.includes(s);
                  return <button key={s} type="button" className="chip" aria-pressed={on} onClick={() => edit("slips", on ? entry.slips.filter((x) => x !== s) : [...entry.slips, s])}>{s}</button>;
                })}
              </div>
            </Question>
            <Writing title="What went well?" placeholder="Something worth repeating" max={4000} value={entry.wentWell} onChange={(v) => edit("wentWell", v)} />
            <Writing title="What will you improve in the next trade?" placeholder="One thing. You’ll see it here next session." max={1000} value={entry.improve} onChange={(v) => edit("improve", v)} />
            <Question title="How disciplined were you, out of five?"><Choices label="Discipline" options={[1, 2, 3, 4, 5].map((n) => ({ id: n, label: String(n) }))} value={entry.discipline} onChange={(v) => edit("discipline", v)} /></Question>
          </div>
        </div>
      </div>
    </>
  );
}

const same = (s: string) => ({ id: s, label: s });

function Question({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-6 last:border-0">
      <h3 className="mb-3 text-xl font-semibold leading-tight tracking-tight">{title}</h3>
      {children}
    </div>
  );
}

function Writing({ title, value, onChange, placeholder, max }: { title: string; value: string; onChange: (v: string) => void; placeholder: string; max: number }) {
  return (
    <label className="block border-b border-line py-6">
      <span className="mb-3 block text-xl font-semibold leading-tight tracking-tight">{title}</span>
      <textarea className="note" value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Choices<T extends string | number>({ label, options, value, onChange }: { label: string; options: readonly { id: T; label: string }[]; value: T | string | null; onChange: (v: T | null) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((o) => <button key={o.id} type="button" className="chip" aria-pressed={value === o.id} onClick={() => onChange(value === o.id ? null : o.id)}>{o.label}</button>)}
    </div>
  );
}

/**
 * Autosave. Edits wait briefly, then go out one request at a time so an older save can
 * never land after a newer one. Anything unsaved is sent when the page is left.
 */
function useSaver(mode: "demo" | "live", report: (s: SaveState) => void) {
  const pending = useRef(new Map<string, DailyEntry>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (mode === "demo") {
      try {
        const saved = JSON.parse(localStorage.getItem(DEMO_DAILY_KEY) ?? "{}");
        for (const [d, e] of pending.current) saved[d] = e;
        localStorage.setItem(DEMO_DAILY_KEY, JSON.stringify(saved));
        pending.current.clear();
        report({ kind: "saved", text: "Saved in this browser (demo)" });
      } catch {
        report({ kind: "error", text: "This browser blocked saving." });
      }
      return;
    }
    if (busy.current) return; // the running flush picks up whatever is pending
    busy.current = true;
    try {
      while (pending.current.size) {
        const [d, e] = pending.current.entries().next().value!;
        const res = await fetch("/api/daily", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(e) });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn’t save.");
        if (pending.current.get(d) === e) pending.current.delete(d);
      }
      report({ kind: "saved", text: "Saved" });
    } catch (err) {
      report({ kind: "error", text: err instanceof TypeError ? "You seem to be offline, so this isn’t saved yet." : (err as Error).message });
    } finally {
      busy.current = false;
    }
  }, [mode, report]);

  const queue = useCallback(
    (e: DailyEntry) => {
      pending.current.set(e.day, e);
      report({ kind: "saving", text: "Saving" });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 700);
    },
    [flush, report]
  );

  useEffect(() => {
    const unsaved = pending.current;
    const leave = () => {
      if (!unsaved.size) return;
      if (mode === "demo") return void flush();
      for (const e of unsaved.values()) void fetch("/api/daily", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(e) }).catch(() => undefined);
    };
    addEventListener("pagehide", leave);
    return () => {
      removeEventListener("pagehide", leave);
      if (timer.current) clearTimeout(timer.current);
      leave();
    };
  }, [flush, mode]);

  return { queue, retry: flush };
}
