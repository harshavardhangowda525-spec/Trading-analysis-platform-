/** Shared shape of the daily journal (client and server). */
export const MOODS = ["Calm", "Focused", "Confident", "Impatient", "Anxious", "Frustrated"] as const;
export const SLIPS = ["Entered early", "Chased a loss", "Moved my stop", "Too big", "Exited early", "Overtraded", "Broke my plan"] as const;
export const KEPT = [
  { id: "yes", label: "Did it" },
  { id: "partly", label: "Partly" },
  { id: "no", label: "Didn’t" },
] as const;

export interface DailyEntry {
  day: string; // YYYY-MM-DD in the user's timezone
  mood: string | null;
  experience: string;
  slips: string[];
  wentWell: string;
  improve: string;
  discipline: number | null; // 1–5
  kept: (typeof KEPT)[number]["id"] | null; // did they act on the previous "improve" note
}

export const blankEntry = (day: string): DailyEntry => ({ day, mood: null, experience: "", slips: [], wentWell: "", improve: "", discipline: null, kept: null });

export const isBlank = (e: DailyEntry) => !e.mood && !e.experience.trim() && !e.slips.length && !e.wentWell.trim() && !e.improve.trim() && !e.discipline && !e.kept;

/** The most recent "improve" note written before `day`. */
export function carriedNote(entries: Iterable<DailyEntry>, day: string): { day: string; improve: string } | null {
  let best: DailyEntry | null = null;
  for (const e of entries) if (e.day < day && e.improve.trim() && (!best || e.day > best.day)) best = e;
  return best && { day: best.day, improve: best.improve.trim() };
}

/** Demo-mode entries live only in the visitor's browser. */
export const DEMO_DAILY_KEY = "tradeos.demo.daily";
