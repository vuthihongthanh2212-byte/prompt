import { assertNotLimited, hashPassword, recordAttempt, requireUser, startSession, verifyPassword } from "@/lib/auth";
import { query } from "@/lib/db";
import { body, HttpError, route } from "@/lib/http";
import * as v from "@/lib/validate";

export const POST = route(async (req) => {
  const user = await requireUser();
  const b = await body(req);
  const next = v.password(b.next);
  const key = `pw:${user.id}`;
  await assertNotLimited(key, 10, 15);
  const [u] = await query<{ password_hash: string | null }>("select password_hash from users where id = $1", [user.id]);
  // Tài khoản tạo bằng Google chưa có mật khẩu: cho đặt mới mà không hỏi mật khẩu cũ.
  if (u?.password_hash !== null && !(await verifyPassword(typeof b.current === "string" ? b.current.slice(0, 200) : "", u?.password_hash))) {
    await recordAttempt(key);
    throw new HttpError(400, "Mật khẩu hiện tại không đúng.");
  }
  await query("update users set password_hash = $1 where id = $2", [await hashPassword(next), user.id]);
  await query("delete from sessions where user_id = $1", [user.id]);
  await startSession(user.id);
});
