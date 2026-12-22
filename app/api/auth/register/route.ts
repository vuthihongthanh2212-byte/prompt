import { assertNotLimited, clientIp, hashPassword, recordAttempt, startSession } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { body, HttpError, route } from "@/lib/http";
import { COLOR_COUNT, DEFAULT_CATEGORIES } from "@/lib/types";
import * as v from "@/lib/validate";

export const POST = route(async (req) => {
  const b = await body(req);
  const email = v.email(b.email);
  const password = v.password(b.password);
  const allowed = (process.env.ALLOWED_EMAILS ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  if (allowed.length && !allowed.includes(email)) throw new HttpError(403, "Email này chưa được phép đăng ký. Hãy liên hệ người quản lý kho.");
  const key = `reg:${clientIp(req)}`;
  await assertNotLimited(key, 20, 60);
  await recordAttempt(key);
  const hash = await hashPassword(password);
  const id = await transaction(async (c) => {
    const { rows } = await c.query("insert into users (email, password_hash) values ($1, $2) on conflict do nothing returning id", [email, hash]);
    if (!rows[0]) throw new HttpError(409, "Email này đã có tài khoản. Hãy đăng nhập.");
    for (const [i, name] of DEFAULT_CATEGORIES.entries())
      await c.query("insert into categories (user_id, name, color) values ($1, $2, $3)", [rows[0].id, name, i % COLOR_COUNT]);
    return rows[0].id as string;
  });
  await startSession(id);
});
