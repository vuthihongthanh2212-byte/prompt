import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { body, route } from "@/lib/http";
import { COLUMNS, one, ownCategory } from "@/lib/prompts";
import type { Prompt } from "@/lib/types";
import { promptFields, uuidOrNull } from "@/lib/validate";

// Vercel giới hạn phản hồi 4,5 MB, nên trả về từng trang theo dung lượng.
const PAGE_BYTES = 2_500_000;

export const GET = route(async (req) => {
  const user = await requireUser();
  const after = uuidOrNull(new URL(req.url).searchParams.get("after")) ?? "00000000-0000-0000-0000-000000000000";
  const rows = await query<Prompt & { acc?: string; n?: string }>(
    `select * from (
       select ${COLUMNS}, row_number() over w as n,
         sum(octet_length(content) + octet_length(note) + octet_length(title) + 600) over w as acc
       from prompts where user_id = $1 and id > $2 window w as (order by id) limit 1001
     ) t where n = 1 or (acc <= ${PAGE_BYTES} and n <= 1000) order by id`, [user.id, after]);
  const prompts = rows.map(({ acc, n, ...p }) => p);
  const last = prompts.at(-1)?.id;
  const more = last ? (await query("select 1 from prompts where user_id = $1 and id > $2 limit 1", [user.id, last])).length > 0 : false;
  return { prompts, next: more ? last : null };
});

export const POST = route(async (req) => {
  const user = await requireUser();
  const b = await body(req);
  const f = promptFields(b);
  const category = await ownCategory(user.id, uuidOrNull(b.categoryId));
  return one(await query<Prompt>(
    `insert into prompts (user_id, category_id, title, content, note, tags, favorite) values ($1,$2,$3,$4,$5,$6,$7) returning ${COLUMNS}`,
    [user.id, category, f.title, f.content, f.note, f.tags, f.favorite]));
});
