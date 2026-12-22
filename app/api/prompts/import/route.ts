import { createHash } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { body, HttpError, route } from "@/lib/http";
import { COLOR_COUNT, LIMITS } from "@/lib/types";
import { categoryName, clean, promptFields } from "@/lib/validate";

const md5 = (s: string) => createHash("md5").update(s, "utf8").digest("hex");

/** Nhập một lô prompt. Bỏ qua bản trùng cả tiêu đề lẫn nội dung, nên nhập lại cùng một tệp là an toàn. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const list = (await body(req)).prompts;
  if (!Array.isArray(list) || !list.length || list.length > LIMITS.importBatch)
    throw new HttpError(400, `Mỗi lô nhập từ 1 đến ${LIMITS.importBatch} prompt.`);

  const rows = list.map((r, i) => {
    try {
      const o = r && typeof r === "object" ? r : {};
      const created = new Date(o.createdAt ?? NaN);
      const year = created.getFullYear();
      return {
        ...promptFields(o),
        category: clean(o.category) ? categoryName(o.category) : "",
        use_count: Number.isInteger(o.useCount) && o.useCount > 0 ? Math.min(o.useCount, 1_000_000) : 0,
        created_at: year >= 2000 && created <= new Date() ? created.toISOString() : new Date().toISOString(),
      };
    } catch (e) {
      throw new HttpError(400, `Prompt thứ ${i + 1} trong lô: ${(e as Error).message}`);
    }
  });

  return transaction(async (c) => {
    await c.query("select 1 from users where id = $1 for update", [user.id]);
    const cats = new Map<string, string>();
    for (const r of (await c.query("select id, name from categories where user_id = $1", [user.id])).rows) cats.set(r.name.toLowerCase(), r.id);
    const seen = new Set<string>(
      (await c.query("select md5(title || E'\\n' || content) h from prompts where user_id = $1", [user.id])).rows.map((r) => r.h));

    const fresh = rows.filter((r) => {
      const h = md5(`${r.title}\n${r.content}`);
      return seen.has(h) ? false : !!seen.add(h);
    });
    for (const r of fresh) {
      const k = r.category.toLowerCase();
      if (!k || cats.has(k)) continue;
      const { rows: [n] } = await c.query(
        "insert into categories (user_id, name, color) values ($1,$2,$3) returning id", [user.id, r.category, cats.size % COLOR_COUNT]);
      cats.set(k, n.id);
    }
    if (fresh.length)
      await c.query(
        `insert into prompts (user_id, category_id, title, content, note, tags, favorite, use_count, created_at)
         select $1, category_id, title, content, note, array(select jsonb_array_elements_text(tags)), favorite, use_count, created_at
         from jsonb_to_recordset($2::jsonb) as t(category_id uuid, title text, content text, note text, tags jsonb,
           favorite boolean, use_count int, created_at timestamptz)`,
        [user.id, JSON.stringify(fresh.map((r) => ({ ...r, category_id: cats.get(r.category.toLowerCase()) ?? null })))]);
    return { added: fresh.length, skipped: rows.length - fresh.length };
  });
});
