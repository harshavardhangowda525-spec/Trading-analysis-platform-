import { z } from "zod";
import { fail, json, requireUser } from "@/lib/api";
import { db } from "@/lib/db";
import { isBlank } from "@/lib/daily";
import { isMissingTable } from "@/lib/data/daily";
import { addDays, localDate } from "@/lib/engine/time";

const Entry = z.object({
  day: z.iso.date(),
  mood: z.string().max(40).nullable(),
  experience: z.string().max(8000),
  slips: z.array(z.string().max(60)).max(20),
  wentWell: z.string().max(4000),
  improve: z.string().max(1000),
  discipline: z.number().int().min(1).max(5).nullable(),
  kept: z.enum(["yes", "partly", "no"]).nullable(),
});

/** Save one day's journal. An empty entry removes the day. */
export async function POST(req: Request) {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const uid = a.user.userId;
  const parsed = Entry.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const e = parsed.data;
  // one day of slack covers timezones ahead of IST
  if (e.day > addDays(localDate(new Date()), 1)) return fail("day: can't be in the future");
  const q = db();
  try {
    if (isBlank(e)) await q`delete from daily_journal where user_id = ${uid} and day = ${e.day}::date`;
    else
      await q`insert into daily_journal (user_id, day, mood, experience, slips, went_well, improve, discipline, kept, updated_at)
              values (${uid}, ${e.day}::date, ${e.mood}, ${e.experience}, ${e.slips}::text[], ${e.wentWell}, ${e.improve}, ${e.discipline}, ${e.kept}, now())
              on conflict (user_id, day) do update set mood = excluded.mood, experience = excluded.experience, slips = excluded.slips,
                went_well = excluded.went_well, improve = excluded.improve, discipline = excluded.discipline, kept = excluded.kept, updated_at = now()`;
  } catch (err) {
    if (isMissingTable(err)) return fail("The daily journal isn't set up on this database yet. Run db/migrations/003_daily_journal.sql.", 503);
    throw err;
  }
  return json({ ok: true });
}
