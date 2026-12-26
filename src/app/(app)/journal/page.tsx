import { redirect } from "next/navigation";
import { DailyJournal, type JournalDay } from "@/components/daily/DailyJournal";
import { getDailyJournal } from "@/lib/data/daily";
import { getWorkspace } from "@/lib/data/workspace";
import { dayResults } from "@/lib/engine/pulse";
import { localDate, zonedParts } from "@/lib/engine/time";

export const metadata = { title: "Journal" };

const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s);

export default async function JournalPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  // Older notifications link here for the trade list, which now lives at /trades.
  if (sp.filter) redirect("/trades?filter=unjournaled");
  const ws = await getWorkspace();
  const { entries, ready } = await getDailyJournal(ws);
  const today = localDate(new Date(), ws.tz);
  const days = new Map<string, JournalDay>(dayResults(ws.trades, ws.tz).map((d) => [d.date, { date: d.date, net: d.net, trades: [] }]));
  for (const t of ws.trades) {
    const p = zonedParts(t.exitAt, ws.tz);
    days.get(localDate(t.exitAt, ws.tz))!.trades.push({
      key: t.tradeKey,
      symbol: t.tradingsymbol,
      side: t.direction === "LONG" ? "long" : "short",
      time: `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`,
      net: t.netPnl,
    });
  }
  const list = [...days.values()];
  const last = list[list.length - 1]?.date;
  // Open on the requested day, else the latest session.
  const initial = isDay(sp.day) && sp.day <= today ? sp.day : (last ?? today);
  return <DailyJournal days={list} entries={entries} today={today} initialDay={initial} mode={ws.mode} ready={ready} />;
}
