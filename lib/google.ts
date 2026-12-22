import { createHash, randomBytes } from "node:crypto";

export const COOKIE = "kho_prompt_google";
export const googleEnabled = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Địa chỉ chính của app. Google chỉ chấp nhận đúng địa chỉ đã khai báo, nên các link phụ của Vercel phải quay về đây. */
export function appOrigin(req: Request) {
  if (process.env.APP_URL) return new URL(process.env.APP_URL).origin;
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return requestOrigin(req);
}

export function requestOrigin(req: Request) {
  const host = req.headers.get("host") ?? new URL(req.url).host;
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0] ?? new URL(req.url).protocol.replace(":", "");
  return `${proto}://${host}`;
}

export const callbackUrl = (origin: string) => `${origin}/api/auth/google/callback`;

export function newRequest(origin: string) {
  const [state, nonce, verifier] = [0, 1, 2].map(() => randomBytes(32).toString("base64url"));
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: callbackUrl(origin), response_type: "code", scope: "openid email",
    state, nonce, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", prompt: "select_account",
  }).toString();
  return { url: url.toString(), cookie: [state, nonce, verifier].join(".") };
}

export type GoogleUser = { sub: string; email: string; authoritative: boolean };

export async function exchange(code: string, verifier: string, nonce: string, origin: string): Promise<GoogleUser> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", signal: AbortSignal.timeout(10_000), cache: "no-store",
    body: new URLSearchParams({
      code, code_verifier: verifier, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: callbackUrl(origin), grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new Error(`Google token ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const { id_token } = await res.json();
  // Token nhận trực tiếp từ Google qua TLS nên không cần kiểm chữ ký, chỉ cần kiểm nội dung.
  const t = JSON.parse(Buffer.from(String(id_token).split(".")[1], "base64url").toString());
  if (!["https://accounts.google.com", "accounts.google.com"].includes(t.iss) || t.aud !== process.env.GOOGLE_CLIENT_ID
    || t.nonce !== nonce || !(t.exp * 1000 > Date.now()) || !t.sub || !t.email || t.email_verified !== true) throw new Error("Google id_token không hợp lệ");
  const email = String(t.email).toLowerCase();
  // Google chỉ bảo đảm chủ sở hữu hiện tại với Gmail và tên miền Workspace.
  return { sub: String(t.sub), email, authoritative: email.endsWith("@gmail.com") || !!t.hd };
}
