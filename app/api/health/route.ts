import { query } from "@/lib/db";
import { googleEnabled } from "@/lib/google";
import { route } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Kiểm tra app đã nối cơ sở dữ liệu và bật Google chưa; không lộ dữ liệu người dùng. */
export const GET = route(async () => {
  await query("select 1 from users limit 1");
  return { database: true, google: googleEnabled() };
});
