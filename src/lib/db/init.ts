// Creates the tables on first start. Safe to run many times.
export const INIT_SQL = `
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  is_admin boolean not null default false,
  consent_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  id text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  title text not null,
  setup jsonb not null,
  answers jsonb not null default '{}'::jsonb,
  rounds jsonb not null default '[]'::jsonb,
  draft jsonb,
  drafts_made integer not null default 0,
  revisions_used integer not null default 0,
  demo_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  mime text not null,
  size integer not null,
  data_base64 text not null,
  extracted_text text,
  created_at timestamptz not null default now()
);
create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  target text not null,
  text text not null,
  status text not null default 'open',
  reply text,
  created_at timestamptz not null default now()
);
create table if not exists ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  project_id uuid,
  step text not null,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cache_write_tokens integer not null default 0,
  cost_usd double precision not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_created_idx on ai_usage(created_at);
create index if not exists files_project_idx on files(project_id);
create index if not exists comments_project_idx on comments(project_id);
alter table comments add column if not exists issue text;
alter table projects drop constraint if exists projects_user_id_key;
create index if not exists projects_user_idx on projects(user_id);
alter table users add column if not exists current_project_id uuid;
create table if not exists settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
`;
