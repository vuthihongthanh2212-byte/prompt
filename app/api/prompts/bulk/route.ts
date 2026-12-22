import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { body, HttpError, route } from "@/lib/http";
import { uuidOrNull } from "@/lib/validate";

/** Xếp nhiều prompt chưa phân loại vào danh mục trong một lần. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const items = (await body(req)).items;
  if (!Array.isArray(items) || items.length > 5000) throw new HttpError(400, "Danh sách không hợp lệ.");
  const pairs = items.map((i) => [uuidOrNull(i?.id), uuidOrNull(i?.categoryId)]).filter(([a, b]) => a && b);
  const rows = await query<{ id: string }>(
    `update prompts p set category_id = c.id
     from unnest($2::uuid[], $3::uuid[]) as t(pid, cid) join categories c on c.id = t.cid and c.user_id = $1
     where p.id = t.pid and p.user_id = $1 and p.category_id is null returning p.id`,
    [user.id, pairs.map((p) => p[0]), pairs.map((p) => p[1])]);
  return { updated: rows.length };
});
