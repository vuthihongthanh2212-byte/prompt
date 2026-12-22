import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { body, route } from "@/lib/http";
import { COLUMNS, one, ownCategory } from "@/lib/prompts";
import type { Prompt } from "@/lib/types";
import { promptFields, uuidOrNull } from "@/lib/validate";

export const PUT = route(async (req, { id }) => {
  const user = await requireUser();
  const b = await body(req);
  const f = promptFields(b);
  const category = await ownCategory(user.id, uuidOrNull(b.categoryId));
  return one(await query<Prompt>(
    `update prompts set category_id=$3, title=$4, content=$5, note=$6, tags=$7, favorite=$8, updated_at=now()
     where id=$1 and user_id=$2 returning ${COLUMNS}`,
    [id, user.id, category, f.title, f.content, f.note, f.tags, f.favorite]));
});

/** Bật/tắt yêu thích; không đụng tới ngày sửa. */
export const PATCH = route(async (req, { id }) => {
  const user = await requireUser();
  const favorite = (await body(req)).favorite === true;
  return one(await query<Prompt>(`update prompts set favorite=$3 where id=$1 and user_id=$2 returning ${COLUMNS}`, [id, user.id, favorite]));
});

export const DELETE = route(async (_req, { id }) => {
  const user = await requireUser();
  await query("delete from prompts where id = $1 and user_id = $2", [id, user.id]);
});
