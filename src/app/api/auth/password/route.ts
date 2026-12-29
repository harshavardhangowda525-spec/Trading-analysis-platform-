import { z } from "zod";
import { clientIp, fail, json, requireUser } from "@/lib/api";
import { db } from "@/lib/db";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { audit } from "@/lib/data/pipeline";

export const dynamic = "force-dynamic";

const Body = z.object({ current: z.string().min(1).max(200), next: z.string().min(1).max(200) });

/** Change the password. Needs the current one, and signs out every other device. */
export async function POST(req: Request) {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const { userId, sessionId } = a.user;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Enter your current and new password");
  const problem = passwordProblem(b.data.next);
  if (problem) return fail(problem);
  if (b.data.next === b.data.current) return fail("Choose a password that is different from the current one.");
  const q = db();
  const [u] = await q`select password_hash, locked_until from users where id = ${userId}`;
  if (u?.locked_until && new Date(u.locked_until).getTime() > Date.now()) return fail("Too many failed attempts. Try again in 15 minutes.", 429);
  if (!u || !(await verifyPassword(b.data.current, u.password_hash))) {
    await q`update users set failed_logins = failed_logins + 1,
              locked_until = case when failed_logins + 1 >= 5 then now() + interval '15 minutes' else null end
            where id = ${userId}`;
    await audit(userId, "auth.password_change_failed", {}, "users", userId, clientIp(req));
    return fail("Current password is incorrect", 403);
  }
  const hash = await hashPassword(b.data.next);
  await q.transaction([
    q`update users set password_hash = ${hash}, failed_logins = 0, locked_until = null where id = ${userId}`,
    q`delete from sessions where user_id = ${userId} and id <> ${sessionId}`,
  ]);
  await audit(userId, "auth.password_changed", {}, "users", userId, clientIp(req));
  return json({ ok: true });
}
