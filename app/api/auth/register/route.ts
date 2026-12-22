import { assertNotLimited, clientIp, createUser, emailAllowed, hashPassword, recordAttempt, startSession } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { body, HttpError, route } from "@/lib/http";
import * as v from "@/lib/validate";

export const POST = route(async (req) => {
  const b = await body(req);
  const email = v.email(b.email);
  const password = v.password(b.password);
  if (!emailAllowed(email)) throw new HttpError(403, "Email này chưa được phép đăng ký. Hãy liên hệ người quản lý kho.");
  const key = `reg:${clientIp(req)}`;
  await assertNotLimited(key, 20, 60);
  await recordAttempt(key);
  const hash = await hashPassword(password);
  const id = await transaction((c) => createUser(c, email, hash, null));
  if (!id) throw new HttpError(409, "Email này đã có tài khoản. Hãy đăng nhập.");
  await startSession(id);
});
