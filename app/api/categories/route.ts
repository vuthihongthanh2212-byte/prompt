import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { body, HttpError, route } from "@/lib/http";
import { COLOR_COUNT } from "@/lib/types";
import { categoryName } from "@/lib/validate";

export const GET = route(async () => {
  const user = await requireUser();
  return { categories: await query("select id, name, color from categories where user_id = $1 order by created_at, id", [user.id]) };
});

export const POST = route(async (req) => {
  const user = await requireUser();
  const name = categoryName((await body(req)).name);
  const [c] = await query(
    `insert into categories (user_id, name, color)
     values ($1, $2, (select count(*) % ${COLOR_COUNT} from categories where user_id = $1))
     on conflict do nothing returning id, name, color`, [user.id, name]);
  if (!c) throw new HttpError(409, "Đã có danh mục tên này.");
  return c;
});
