import Link from "next/link";
import { Wallet } from "lucide-react";
import { getWorkspace } from "@/lib/data/workspace";
import { getDailyJournal, moodByDay } from "@/lib/data/daily";
import { parseRange, rangeBounds, RANGES, type RangeId } from "@/lib/data/range";
import { buildNow, buildPulse, dayResults } from "@/lib/engine/pulse";
import { localDate } from "@/lib/engine/time";
import { carriedNote } from "@/lib/daily";
import { Empty, PageTitle, Panel, buttonClass } from "@/components/ui/primitives";
import { GettingStarted, type SetupStep } from "@/components/dashboard/GettingStarted";
import { HomeBoard } from "@/components/home/HomeBoard";

export const metadata = { title: "Home" };

const MAIN: RangeId[] = ["7d", "30d", "90d", "180d", "all"];
const PHRASE: Record<RangeId, [string, string]> = {
  today: ["today", "yesterday"],
  week: ["this week", "the same stretch before it"],
  "7d": ["over the last week", "the week before"],
  "30d": ["over the last month", "the month before"],
  month: ["this month", "the same stretch before it"],
  "90d": ["over the last three months", "the three months before"],
  "180d": ["over the last six months", "the six months before"],
  ytd: ["this year", "the same stretch before it"],
  all: ["overall", ""],
};

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const range = parseRange(sp.range);
  const connected = ["connected", "updated", "partial", "synchronizing"].includes(ws.connection.status);
  const steps: SetupStep[] = [
    { done: ws.setup.kiteApp, title: "Add your Kite Connect app", body: "Create a free Personal app on developers.kite.trade and paste its API key and secret.", href: "/broker", cta: "Open setup guide" },
    { done: connected, title: "Connect Zerodha (each morning)", body: "Zerodha logs API sessions out daily at 06:00 IST. Reconnect once per trading day.", href: "/broker", cta: "Connect Zerodha" },
    { done: ws.setup.riskCustomized, title: "Set your risk limits", body: "Capital, max loss per day and week, trades per day. Drives alerts and your discipline score.", href: "/risk", cta: "Set limits" },
    { done: ws.setup.totp, title: "Turn on two-factor sign-in", body: "Protects your trading records with an authenticator app.", href: "/settings", cta: "Enable 2FA" },
    { done: ws.dataQuality.executions > 0, title: "Import past trades", body: "Upload a Zerodha Console tradebook CSV to analyse your history from day one.", href: "/broker", cta: "Import CSV", optional: true },
  ];
  const setupIncomplete = ws.mode === "live" && steps.some((s) => !s.optional && !s.done);

  if (!ws.trades.length) {
    return (
      <>
        <PageTitle title="How it’s going" />
        {ws.mode === "live" && <GettingStarted steps={steps} />}
        <Panel>
          <Empty
            icon={<Wallet className="size-8" />}
            title="No trades yet"
            body="Once Zerodha is connected, every trade you take is recorded automatically and appears here with its P&L and charges. You can also import a Console tradebook CSV to analyse past trades."
            action={<Link href="/broker" className={buttonClass("primary")}>Connect or import</Link>}
          />
        </Panel>
      </>
    );
  }

  const now = new Date();
  const { entries } = await getDailyJournal(ws);
  const ctx = { tz: ws.tz, journal: ws.journal, moodByDay: moodByDay(entries) };
  const ids = MAIN.includes(range) ? MAIN : [range, ...MAIN];
  const periods = ids.map((id) => ({
    id,
    label: RANGES.find((r) => r.id === id)!.label,
    phrase: PHRASE[id][0],
    previousPhrase: PHRASE[id][1],
    pulse: buildPulse(ws.trades, rangeBounds(id, now, ws.tz, ws.weekStart), ctx),
  }));
  const days = dayResults(ws.trades, ws.tz);
  const lastDay = days[days.length - 1].date;

  return (
    <>
      {setupIncomplete && <GettingStarted steps={steps} />}
      <HomeBoard
        periods={periods}
        initial={range}
        now={buildNow(ws.trades, now, ws.tz, ws.weekStart)}
        days={days}
        today={localDate(now, ws.tz)}
        journal={{ day: lastDay, written: entries.some((e) => e.day === lastDay), carried: carriedNote(entries, lastDay)?.improve ?? null }}
      />
    </>
  );
}
