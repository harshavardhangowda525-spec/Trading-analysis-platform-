/**
 * "How is it going?" summaries for the home and patterns screens. Deterministic,
 * net of charges, and bucketed by exit date in the user's timezone like metrics.ts.
 */
import type { ClosedTrade, JournalEntry } from "./types";
import { addDays, calendarWeek, localDate, zonedParts, DEFAULT_TZ } from "./time";

const r2 = (n: number) => Math.round(n * 100) / 100;
const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Days within ±₹1 count as flat, matching the breakeven rule for trades. */
const FLAT = 1;

export interface DayResult {
  date: string;
  net: number;
  trades: number;
  wins: number;
}

export type Dimension = "strategy" | "weekday" | "hour" | "order" | "mood" | "symbol";
export const DIMENSIONS: { id: Dimension; label: string }[] = [
  { id: "strategy", label: "Strategy" },
  { id: "weekday", label: "Weekday" },
  { id: "hour", label: "Time" },
  { id: "order", label: "Trade count" },
  { id: "mood", label: "Mood" },
  { id: "symbol", label: "Stock" },
];

export interface Group {
  dim: Dimension;
  key: string;
  /** Short name for a chart label. */
  label: string;
  /** Reads as the subject of a sentence, e.g. "Trading on Fridays". */
  phrase: string;
  net: number;
  trades: number;
  wins: number;
}

const WEEKDAYS = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
const ORDER = ["First trade", "Second trade", "Third trade", "Fourth or later"];
const ORDER_PHRASE = ["First trade of the day", "Second trade of the day", "Third trade of the day", "Fourth trade or later"];

export interface GroupContext {
  tz?: string;
  journal?: Map<string, JournalEntry>;
  /** Mood from the daily journal, used when a trade has no mood of its own. */
  moodByDay?: Map<string, string>;
}

/** Position of every trade within its entry day (0 = first). */
function entryOrder(trades: ClosedTrade[], tz: string) {
  const seen = new Map<string, number>();
  const out = new Map<string, number>();
  for (const t of [...trades].sort((a, b) => a.entryAt.localeCompare(b.entryAt))) {
    const d = localDate(t.entryAt, tz);
    const n = seen.get(d) ?? 0;
    out.set(t.tradeKey, n);
    seen.set(d, n + 1);
  }
  return out;
}

/** Group trades along one dimension. Trades with no recorded strategy or mood are left out. */
export function groupTrades(trades: ClosedTrade[], dim: Dimension, ctx: GroupContext = {}): Group[] {
  const tz = ctx.tz ?? DEFAULT_TZ;
  const order = dim === "order" ? entryOrder(trades, tz) : null;
  const m = new Map<string, Group>();
  for (const t of trades) {
    let key: string | null = null;
    let label = "";
    let phrase = "";
    if (dim === "strategy") {
      key = ctx.journal?.get(t.tradeKey)?.strategy ?? null;
      label = phrase = key ?? "";
    } else if (dim === "mood") {
      key = ctx.journal?.get(t.tradeKey)?.emotionalState ?? ctx.moodByDay?.get(localDate(t.exitAt, tz)) ?? null;
      label = key ?? "";
      phrase = `Trading while ${label.toLowerCase()}`;
    } else if (dim === "weekday") {
      const d = zonedParts(t.entryAt, tz).weekday;
      key = String(d);
      label = WEEKDAYS[d];
      phrase = `Trading on ${label}`;
    } else if (dim === "hour") {
      const h = zonedParts(t.entryAt, tz).hour;
      key = String(h).padStart(2, "0");
      label = `${h}:00 to ${h + 1}:00`;
      phrase = `Entering from ${label}`;
    } else if (dim === "order") {
      const n = Math.min(3, order!.get(t.tradeKey) ?? 0);
      key = String(n);
      label = ORDER[n];
      phrase = ORDER_PHRASE[n];
    } else {
      key = label = phrase = t.tradingsymbol;
    }
    if (!key) continue;
    const g = m.get(key) ?? { dim, key, label, phrase, net: 0, trades: 0, wins: 0 };
    g.net += t.netPnl;
    g.trades++;
    if (t.outcome === "win") g.wins++;
    m.set(key, g);
  }
  const out = [...m.values()].map((g) => ({ ...g, net: r2(g.net) }));
  const natural = dim === "weekday" || dim === "hour" || dim === "order";
  return out.sort((a, b) => (natural ? a.key.localeCompare(b.key) : b.net - a.net));
}

export function dayResults(trades: ClosedTrade[], tz = DEFAULT_TZ): DayResult[] {
  const m = new Map<string, DayResult>();
  for (const t of trades) {
    const date = localDate(t.exitAt, tz);
    const d = m.get(date) ?? { date, net: 0, trades: 0, wins: 0 };
    d.net += t.netPnl;
    d.trades++;
    if (t.outcome === "win") d.wins++;
    m.set(date, d);
  }
  return [...m.values()].map((d) => ({ ...d, net: r2(d.net) })).sort((a, b) => a.date.localeCompare(b.date));
}

function longestRun(days: DayResult[], hit: (d: DayResult) => boolean) {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = hit(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export interface Pulse {
  days: DayResult[];
  net: number;
  costs: number;
  costsVerified: boolean;
  daysUp: number;
  daysDown: number;
  daysFlat: number;
  tradesUp: number;
  tradesDown: number;
  avgUpDay: number | null;
  /** Positive magnitude. */
  avgDownDay: number | null;
  runUp: number;
  runDown: number;
  /** How far the running total sits below its best point in the period (≥ 0). */
  belowPeak: number;
  /** Net result of the equally long period before this one; null when history doesn't cover it. */
  previousNet: number | null;
  helping: Group[];
  hurting: Group[];
}

/** Best group from each dimension, so one habit can't fill the whole list. */
function strongest(groups: Group[], sign: 1 | -1, n = 3) {
  const used = new Set<Dimension>();
  const out: Group[] = [];
  for (const g of groups.filter((x) => x.net * sign > 0).sort((a, b) => (b.net - a.net) * sign)) {
    if (used.has(g.dim)) continue;
    used.add(g.dim);
    out.push(g);
    if (out.length === n) break;
  }
  return out;
}

/** Summary of the trades that closed in [from, to]. `from` null = all history. */
export function buildPulse(all: ClosedTrade[], range: { from: string | null; to: string }, ctx: GroupContext = {}): Pulse {
  const tz = ctx.tz ?? DEFAULT_TZ;
  const dated = all.map((t) => ({ t, d: localDate(t.exitAt, tz) }));
  const inRange = (from: string | null, to: string) => dated.filter((x) => (!from || x.d >= from) && x.d <= to).map((x) => x.t);
  const trades = inRange(range.from, range.to);
  const days = dayResults(trades, tz);
  const up = days.filter((d) => d.net >= FLAT);
  const down = days.filter((d) => d.net <= -FLAT);

  let previousNet: number | null = null;
  if (range.from) {
    const span = Math.round((Date.parse(range.to) - Date.parse(range.from)) / 86400000) + 1;
    const prevFrom = addDays(range.from, -span);
    const first = dated.reduce<string | null>((m, x) => (!m || x.d < m ? x.d : m), null);
    if (first && first <= prevFrom) previousNet = r2(total(inRange(prevFrom, addDays(range.from, -1)).map((t) => t.netPnl)));
  }

  let cum = 0;
  let peak = 0;
  for (const d of days) {
    cum += d.net;
    peak = Math.max(peak, cum);
  }

  // Too few trades would make a "pattern" out of luck.
  const minTrades = days.length <= 5 ? 2 : 4;
  const groups = (["strategy", "weekday", "hour", "order", "mood"] as const).flatMap((d) => groupTrades(trades, d, ctx)).filter((g) => g.trades >= minTrades);

  return {
    days,
    net: r2(total(trades.map((t) => t.netPnl))),
    costs: r2(total(trades.map((t) => t.verifiedCosts ?? t.estCosts))),
    costsVerified: trades.length > 0 && trades.every((t) => t.costStatus === "verified"),
    daysUp: up.length,
    daysDown: down.length,
    daysFlat: days.length - up.length - down.length,
    tradesUp: trades.filter((t) => t.outcome === "win").length,
    tradesDown: trades.filter((t) => t.outcome === "loss").length,
    avgUpDay: up.length ? r2(total(up.map((d) => d.net)) / up.length) : null,
    avgDownDay: down.length ? r2(-total(down.map((d) => d.net)) / down.length) : null,
    runUp: longestRun(days, (d) => d.net >= FLAT),
    runDown: longestRun(days, (d) => d.net <= -FLAT),
    belowPeak: r2(peak - cum),
    previousNet,
    helping: strongest(groups, 1),
    hurting: strongest(groups, -1),
  };
}

export interface Now {
  /** Most recent day with closed trades. */
  last: { day: DayResult; trades: number[] } | null;
  usualDay: number | null;
  week: { days: DayResult[]; net: number };
  month: { key: string; days: DayResult[]; net: number };
  previousMonth: { key: string; net: number } | null;
}

export function buildNow(all: ClosedTrade[], now = new Date(), tz = DEFAULT_TZ, weekStart = 1): Now {
  const days = dayResults(all, tz);
  const wk = calendarWeek(now, tz, weekStart);
  const month = localDate(now, tz).slice(0, 7);
  const prevKey = addDays(`${month}-01`, -1).slice(0, 7);
  const week = days.filter((d) => d.date >= wk.start && d.date <= wk.end);
  const mdays = days.filter((d) => d.date.startsWith(month));
  const prev = days.filter((d) => d.date.startsWith(prevKey));
  const last = days[days.length - 1] ?? null;
  const net = (xs: DayResult[]) => r2(total(xs.map((d) => d.net)));
  return {
    last: last && {
      day: last,
      trades: all.filter((t) => localDate(t.exitAt, tz) === last.date).sort((a, b) => a.exitAt.localeCompare(b.exitAt)).map((t) => t.netPnl),
    },
    usualDay: days.length ? r2(total(days.map((d) => d.net)) / days.length) : null,
    week: { days: week, net: net(week) },
    month: { key: month, days: mdays, net: net(mdays) },
    previousMonth: prev.length ? { key: prevKey, net: net(prev) } : null,
  };
}
