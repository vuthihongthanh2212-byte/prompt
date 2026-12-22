import { query } from "./db";
import { HttpError } from "./http";
import type { Prompt } from "./types";

export const COLUMNS = `id, category_id as "categoryId", title, content, note, tags, favorite, use_count as "useCount",
  last_used_at as "lastUsedAt", created_at as "createdAt", updated_at as "updatedAt"`;

export async function ownCategory(userId: string, id: string | null) {
  if (!id) return null;
  const [c] = await query("select 1 from categories where id = $1 and user_id = $2", [id, userId]);
  if (!c) throw new HttpError(400, "Danh mục này không còn tồn tại.");
  return id;
}

export const one = (rows: Prompt[]) => {
  if (!rows[0]) throw new HttpError(404, "Không tìm thấy prompt này.");
  return rows[0];
};
