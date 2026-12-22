import { NextResponse } from "next/server";
import { appOrigin, COOKIE, googleEnabled, newRequest, requestOrigin } from "@/lib/google";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const origin = appOrigin(req);
  if (!googleEnabled()) return NextResponse.redirect(`${origin}/dang-nhap?loi=google`);
  // Cookie phải nằm cùng địa chỉ với nơi Google trả về.
  if (origin !== requestOrigin(req)) return NextResponse.redirect(`${origin}/api/auth/google`);
  const { url, cookie } = newRequest(origin);
  const res = NextResponse.redirect(url);
  res.cookies.set(COOKIE, cookie, { httpOnly: true, sameSite: "lax", path: "/api/auth/google", maxAge: 600, secure: origin.startsWith("https:") });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
