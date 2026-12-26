import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { dayResults } from "@/lib/engine/pulse";
import { blankEntry, type DailyEntry } from "@/lib/daily";
import type { Workspace } from "./workspace";

/** Postgres "undefined_table": migration 003 hasn't been applied to this database yet. */
export const isMissingTable = (e: unknown) => (e as { code?: string } | null)?.code === "42P01";

function demoEntries(ws: Workspace): DailyEntry[] {
  const past = dayResults(ws.trades, ws.tz).slice(0, -1).reverse();
  const loss = past.find((d) => d.net < 0);
  const wins = past.filter((d) => d.net > 0).slice(0, 2);
  const out: DailyEntry[] = [];
  if (wins[0]) out.push({ ...blankEntry(wins[0].date), mood: "Impatient", experience: "Watched the first fifteen minutes and still jumped in before the pullback finished. The second entry was much cleaner.", slips: ["Entered early"], wentWell: "Kept my stop where I planned it.", improve: "Wait for the candle to close before I enter.", discipline: 3 });
  if (wins[1]) out.push({ ...blankEntry(wins[1].date), mood: "Calm", experience: "Slow open, so I sat out until the range was clear.", wentWell: "Took only setups I had written down before the open.", improve: "Scale out in two parts instead of closing everything at once.", discipline: 4, kept: "yes" });
  if (loss) out.push({ ...blankEntry(loss.date), mood: "Frustrated", experience: "Lost the first trade and tried to win it back straight away.", slips: ["Chased a loss"], wentWell: "Stopped before hitting my daily limit.", improve: "Take a ten minute break after any loss.", discipline: 2, kept: "no" });
  return out;
}

/** Daily journal entries, newest first. `ready` is false until the table exists. */
export const getDailyJournal = cache(async (ws: Workspace): Promise<{ entries: DailyEntry[]; ready: boolean }> => {
  if (ws.mode === "demo" || !ws.userId) return { entries: demoEntries(ws).sort((a, b) => b.day.localeCompare(a.day)), ready: true };
  try {
    const rows = await db()`select to_char(day, 'YYYY-MM-DD') as day, mood, experience, slips, went_well, improve, discipline, kept
                            from daily_journal where user_id = ${ws.userId} order by daily_journal.day desc`;
    return {
      ready: true,
      entries: rows.map((r) => ({
        day: r.day,
        mood: r.mood,
        experience: r.experience ?? "",
        slips: r.slips ?? [],
        wentWell: r.went_well ?? "",
        improve: r.improve ?? "",
        discipline: r.discipline,
        kept: r.kept,
      })),
    };
  } catch (e) {
    if (isMissingTable(e)) return { entries: [], ready: false };
    throw e;
  }
});

export const moodByDay = (entries: DailyEntry[]) => new Map(entries.filter((e) => e.mood).map((e) => [e.day, e.mood!]));
