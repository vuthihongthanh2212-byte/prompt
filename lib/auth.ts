import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { PoolClient } from "pg";
import { query } from "./db";
import { HttpError } from "./http";
import { COLOR_COUNT, DEFAULT_CATEGORIES } from "./types";

const COOKIE = "kho_prompt_session";
const DAYS = 30;
const PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, fail) => scrypt(password.normalize("NFKC"), salt, 64, PARAMS, (e, k) => (e ? fail(e) : ok(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}:${(await derive(password, salt)).toString("base64")}`;
}

// Băm giả để thời gian trả lời giống nhau dù email có tồn tại hay không.
const DUMMY = `${Buffer.alloc(16).toString("base64")}:${Buffer.alloc(64).toString("base64")}`;

export async function verifyPassword(password: string, stored: string | null | undefined) {
  const [salt, key] = (stored ?? DUMMY).split(":").map((s) => Buffer.from(s, "base64"));
  return timingSafeEqual(await derive(password, salt), key) && !!stored;
}

export function emailAllowed(email: string) {
  const allowed = (process.env.ALLOWED_EMAILS ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  return !allowed.length || allowed.includes(email);
}

/** Tạo tài khoản kèm danh mục mặc định. Trả về null nếu email đã có người dùng. */
export async function createUser(c: PoolClient, email: string, hash: string | null, googleSub: string | null) {
  const { rows } = await c.query(
    "insert into users (email, password_hash, google_sub) values ($1, $2, $3) on conflict do nothing returning id", [email, hash, googleSub]);
  if (!rows[0]) return null;
  for (const [i, name] of DEFAULT_CATEGORIES.entries())
    await c.query("insert into categories (user_id, name, color) values ($1, $2, $3)", [rows[0].id, name, i % COLOR_COUNT]);
  return rows[0].id as string;
}

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await query("delete from sessions where expires_at < now()");
  await query("insert into sessions values ($1, $2, now() + make_interval(days => $3))", [sha(token), userId, DAYS]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: DAYS * 86400, secure: process.env.NODE_ENV === "production",
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await query("delete from sessions where token_hash = $1", [sha(token)]);
  jar.delete(COOKIE);
}

export type User = { id: string; email: string; hasPassword: boolean };

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [u] = await query<User>(
    `select u.id, u.email, u.password_hash is not null as "hasPassword" from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()`,
    [sha(token)],
  );
  return u ?? null;
}

export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.");
  return u;
}

export function clientIp(req: Request) {
  return req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

export async function assertNotLimited(key: string, max: number, minutes: number) {
  const [r] = await query<{ n: number }>(
    "select count(*)::int n from attempts where key = $1 and at > now() - make_interval(mins => $2)", [key, minutes]);
  if (r.n >= max) throw new HttpError(429, `Thử quá nhiều lần. Hãy đợi ${minutes} phút rồi thử lại.`);
}

export async function recordAttempt(key: string) {
  await query("delete from attempts where at < now() - interval '1 day'");
  await query("insert into attempts (key) values ($1)", [key]);
}
