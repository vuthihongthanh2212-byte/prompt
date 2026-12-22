import { Pool, type PoolClient } from "pg";

const g = globalThis as unknown as { pool?: Pool; schema?: Promise<void> };

export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

function pool() {
  if (!g.pool) {
    g.pool = new Pool({ connectionString: databaseUrl(), max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
    g.pool.on("error", (e) => console.error("pg pool", e.message));
  }
  return g.pool;
}

const SCHEMA = `
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);
alter table users alter column password_hash drop not null;
alter table users add column if not exists google_sub text unique;
create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_user on sessions (user_id);
create table if not exists attempts (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists attempts_key on attempts (key, at);
create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  name text not null,
  color smallint not null default 0,
  created_at timestamptz not null default clock_timestamp()
);
create unique index if not exists categories_name on categories (user_id, lower(name));
create table if not exists prompts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  category_id uuid references categories on delete set null,
  title text not null,
  content text not null,
  note text not null default '',
  tags text[] not null default '{}',
  favorite boolean not null default false,
  use_count integer not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists prompts_user on prompts (user_id, id);
create index if not exists prompts_category on prompts (category_id);
`;

/** Tạo bảng ở lần truy cập đầu tiên, nên không cần bước migrate riêng khi deploy. */
function ready() {
  g.schema ??= (async () => {
    const c = await pool().connect();
    try {
      await c.query("begin");
      await c.query("select pg_advisory_xact_lock(727001)");
      await c.query(SCHEMA);
      await c.query("commit");
    } catch (e) {
      await c.query("rollback").catch(() => {});
      throw e;
    } finally {
      c.release();
    }
  })().catch((e) => {
    g.schema = undefined;
    throw e;
  });
  return g.schema;
}

export async function query<T = Record<string, unknown>>(text: string, values: unknown[] = []): Promise<T[]> {
  await ready();
  return (await pool().query(text, values)).rows as T[];
}

export async function transaction<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  await ready();
  const c = await pool().connect();
  try {
    await c.query("begin");
    const out = await fn(c);
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
