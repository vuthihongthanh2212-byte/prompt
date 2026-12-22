import { assertNotLimited, clientIp, recordAttempt, startSession, verifyPassword } from "@/lib/auth";
import { query } from "@/lib/db";
import { body, HttpError, route } from "@/lib/http";
import * as v from "@/lib/validate";

export const POST = route(async (req) => {
  const b = await body(req);
  const email = v.email(b.email);
  const password = typeof b.password === "string" ? b.password.slice(0, 200) : "";
  const ip = clientIp(req);
  const byAccount = `login:${ip}:${email}`;
  const byIp = `login:${ip}`;
  await assertNotLimited(byAccount, 10, 15);
  await assertNotLimited(byIp, 60, 15);
  const [u] = await query<{ id: string; password_hash: string | null }>("select id, password_hash from users where email = $1", [email]);
  if (!(await verifyPassword(password, u?.password_hash))) {
    await recordAttempt(byAccount);
    await recordAttempt(byIp);
    throw new HttpError(401, "Email hoặc mật khẩu không đúng.");
  }
  await startSession(u.id);
});
