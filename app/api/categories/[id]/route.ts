import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { body, HttpError, route } from "@/lib/http";
import { categoryName } from "@/lib/validate";

export const PATCH = route(async (req, { id }) => {
  const user = await requireUser();
  const name = categoryName((await body(req)).name);
  const clash = await query("select 1 from categories where user_id = $1 and lower(name) = lower($2) and id <> $3", [user.id, name, id]);
  if (clash.length) throw new HttpError(409, "Đã có danh mục tên này.");
  const [c] = await query("update categories set name = $1 where id = $2 and user_id = $3 returning id, name, color", [name, id, user.id]);
  if (!c) throw new HttpError(404, "Không tìm thấy danh mục.");
  return c;
});

export const DELETE = route(async (_req, { id }) => {
  const user = await requireUser();
  await query("delete from categories where id = $1 and user_id = $2", [id, user.id]);
});
