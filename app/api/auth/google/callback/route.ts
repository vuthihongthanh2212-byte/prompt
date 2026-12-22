import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createUser, emailAllowed, startSession } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { appOrigin, COOKIE, exchange, googleEnabled } from "@/lib/google";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const origin = appOrigin(req);
  const finish = (path: string) => {
    const res = NextResponse.redirect(origin + path);
    res.cookies.set(COOKIE, "", { path: "/api/auth/google", maxAge: 0 });
    return res;
  };
  const q = new URL(req.url).searchParams;
  const [state, nonce, verifier] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (q.get("error") === "access_denied") return finish("/dang-nhap?loi=huy");
  if (!googleEnabled() || !state || !verifier || q.get("state") !== state || !q.get("code")) return finish("/dang-nhap?loi=google");
  try {
    const g = await exchange(q.get("code")!, verifier, nonce, origin);
    const result = await transaction(async (c): Promise<{ id: string } | { error: string }> => {
      const known = (await c.query("select id from users where google_sub = $1", [g.sub])).rows[0];
      if (known) return known;
      const same = (await c.query("select id, google_sub from users where email = $1 for update", [g.email])).rows[0];
      if (same) {
        if (same.google_sub || !g.authoritative) return { error: "trung" };
        // Đăng ký bằng mật khẩu không xác minh email, nên người khác có thể đã chiếm trước địa chỉ này.
        // Chủ Gmail thật vào thì bỏ mật khẩu và phiên cũ.
        await c.query("update users set google_sub = $1, password_hash = null where id = $2", [g.sub, same.id]);
        await c.query("delete from sessions where user_id = $1", [same.id]);
        return { id: same.id };
      }
      if (!emailAllowed(g.email)) return { error: "quyen" };
      const id = await createUser(c, g.email, null, g.sub);
      return id ? { id } : { error: "google" };
    });
    if ("error" in result) return finish(`/dang-nhap?loi=${result.error}`);
    await startSession(result.id);
    return finish("/");
  } catch (e) {
    console.error("google login", e);
    return finish("/dang-nhap?loi=google");
  }
}
