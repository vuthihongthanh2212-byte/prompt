import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { route } from "@/lib/http";
import { COLUMNS, one } from "@/lib/prompts";
import type { Prompt } from "@/lib/types";

export const POST = route(async (_req, { id }) => {
  const user = await requireUser();
  return one(await query<Prompt>(
    `update prompts set use_count = use_count + 1, last_used_at = now() where id=$1 and user_id=$2 returning ${COLUMNS}`, [id, user.id]));
});
