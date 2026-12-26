import { describe, expect, it } from "vitest";
import { reconstruct } from "@/lib/engine/reconstruct";
import { buildNow, buildPulse, dayResults, groupTrades } from "@/lib/engine/pulse";
import { blankEntry, carriedNote, isBlank } from "@/lib/daily";
import { dayName, rupees } from "@/lib/utils";
import type { CostLine, JournalEntry } from "@/lib/engine/types";
import { ex } from "./fixtures/executions";

const zero = (key: string): [string, CostLine[]] => [key, [{ component: "other", amount: 0, source: "verified" }]];

/** Trades with zero verified charges, so net = gross. */
function trades(list: [date: string, time: string, pnl: number, symbol?: string][]) {
  const execs = list.flatMap(([d, t, pnl, s = "INFY"], i) => [
    ex(s, "BUY", 10, 1000, d, `${t}:00`, { id: `P${i}b` }),
    ex(s, "SELL", 10, 1000 + pnl / 10, d, `${t}:30`, { id: `P${i}s` }),
  ]);
  const keys = reconstruct(execs).closedTrades.map((t) => t.tradeKey);
  return reconstruct(execs, { verifiedCosts: new Map(keys.map(zero)) }).closedTrades;
}

const sample = trades([
  ["2026-11-02", "10:00", 500], // Mon
  ["2026-11-02", "11:00", -100],
  ["2026-11-03", "10:00", -300], // Tue
  ["2026-11-04", "10:00", 200], // Wed
  ["2026-11-05", "10:00", 0], // Thu, flat
  ["2026-11-06", "10:00", -50], // Fri
]);

describe("day results", () => {
  it("adds up each exit day and counts wins", () => {
    expect(dayResults(sample)[0]).toEqual({ date: "2026-11-02", net: 400, trades: 2, wins: 1 });
    expect(dayResults(sample)).toHaveLength(5);
  });
});

describe("buildPulse", () => {
  const p = buildPulse(sample, { from: "2026-11-02", to: "2026-11-08" });
  it("counts days up, down and flat", () => {
    expect([p.net, p.daysUp, p.daysDown, p.daysFlat]).toEqual([250, 2, 2, 1]);
    expect([p.tradesUp, p.tradesDown]).toEqual([2, 3]);
    expect(p.avgUpDay).toBe(300);
    expect(p.avgDownDay).toBe(175);
  });
  it("measures the gap below the best point", () => {
    expect(p.belowPeak).toBe(150); // peak 400, now 250
  });
  it("only compares with the previous period when history covers it", () => {
    expect(p.previousNet).toBeNull();
    const older = trades([["2026-10-19", "10:00", 70], ["2026-10-28", "10:00", 100], ["2026-11-03", "10:00", 40]]);
    const q = buildPulse(older, { from: "2026-11-02", to: "2026-11-08" });
    expect(q.previousNet).toBe(100); // 26 Oct – 1 Nov only
    expect(q.net).toBe(40);
  });
  it("handles a period with no trades", () => {
    const e = buildPulse(sample, { from: "2027-01-01", to: "2027-01-07" });
    expect([e.net, e.days.length, e.avgUpDay, e.belowPeak]).toEqual([0, 0, null, 0]);
    expect(e.helping).toEqual([]);
  });
  it("lists helping and hurting groups once per dimension, with enough trades", () => {
    expect(p.helping.every((g) => g.net > 0 && g.trades >= 2)).toBe(true);
    expect(p.hurting.every((g) => g.net < 0 && g.trades >= 2)).toBe(true);
    expect(new Set(p.helping.map((g) => g.dim)).size).toBe(p.helping.length);
  });
});

describe("groupTrades", () => {
  it("numbers trades within the day by entry time", () => {
    const g = groupTrades(sample, "order");
    expect(g.map((x) => [x.label, x.net])).toEqual([["First trade", 350], ["Second trade", -100]]);
  });
  it("orders weekdays from Monday", () => {
    expect(groupTrades(sample, "weekday").map((x) => x.label)).toEqual(["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays"]);
  });
  it("prefers the trade's own mood, then the day's, and skips trades with neither", () => {
    const journal = new Map([[sample[0].tradeKey, { emotionalState: "Calm" } as JournalEntry]]);
    const g = groupTrades(sample, "mood", { journal, moodByDay: new Map([["2026-11-02", "Anxious"]]) });
    expect(g.map((x) => [x.key, x.net])).toEqual([["Calm", 500], ["Anxious", -100]]);
  });
});

describe("buildNow", () => {
  it("separates the last session, this week and this month", () => {
    const n = buildNow(sample, new Date("2026-11-07T06:00:00Z"));
    expect(n.last?.day.date).toBe("2026-11-06");
    expect(n.last?.trades).toEqual([-50]);
    expect([n.week.net, n.month.net, n.previousMonth]).toEqual([250, 250, null]);
  });
  it("shows an empty week when nothing has closed", () => {
    expect(buildNow(sample, new Date("2026-11-10T06:00:00Z")).week).toEqual({ days: [], net: 0 });
  });
});

describe("daily journal helpers", () => {
  it("carries forward the latest earlier improvement note", () => {
    const e = (day: string, improve: string) => ({ ...blankEntry(day), improve });
    const all = [e("2026-11-02", "wait"), e("2026-11-04", "  "), e("2026-11-03", "smaller size "), e("2026-11-06", "later")];
    expect(carriedNote(all, "2026-11-05")).toEqual({ day: "2026-11-03", improve: "smaller size" });
    expect(carriedNote(all, "2026-11-02")).toBeNull();
  });
  it("treats whitespace as blank", () => {
    expect(isBlank({ ...blankEntry("2026-11-02"), experience: " \n" })).toBe(true);
    expect(isBlank({ ...blankEntry("2026-11-02"), discipline: 1 })).toBe(false);
  });
});

describe("display helpers", () => {
  it("formats rupees and calendar days", () => {
    expect([rupees(120370.4), rupees(-807), rupees(0.2), rupees(500, false)]).toEqual(["+₹1,20,370", "−₹807", "₹0", "₹500"]);
    expect([dayName("2026-12-25"), dayName("2026-09-05", "short")]).toEqual(["Friday, 25 December", "5 Sep"]);
  });
});
