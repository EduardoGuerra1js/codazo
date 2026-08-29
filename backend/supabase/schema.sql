-- Codazo: alumnos + profesores + historial + candado de pistas.
-- Los ejercicios viven en OmegaUp.
-- Si ya tenías `users` sin username/password, este script agrega las columnas.

alter table if exists submits drop constraint if exists submits_alias_fkey;
drop table if exists problems;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  password_hash text not null,
  display_name text not null,
  created_at timestamptz not null default now()
);

-- Migración si la tabla ya existía sin auth
alter table users add column if not exists username text;
alter table users add column if not exists password_hash text;

-- Filas viejas sin username: placeholder único (no podrán login hasta re-registrarse)
update users
set username = 'legacy_' || substr(replace(id::text, '-', ''), 1, 12)
where username is null or username = '';

update users
set password_hash = 'invalid'
where password_hash is null or password_hash = '';

alter table users alter column username set not null;
alter table users alter column password_hash set not null;

create unique index if not exists users_username_key on users (username);

alter table users add column if not exists role text;
update users set role = 'student' where role is null or role = '';
alter table users alter column role set default 'student';
alter table users alter column role set not null;
alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check
  check (role in ('student', 'teacher'));

create table if not exists submits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users (id),
  alias text not null,
  verdict text not null,
  score double precision not null,
  language text,
  source text,
  created_at timestamptz not null default now()
);

alter table submits add column if not exists user_id uuid references users (id);
alter table submits add column if not exists language text;
alter table submits add column if not exists source text;

create table if not exists hint_sessions (
  id uuid primary key default gen_random_uuid(),
  submit_id uuid not null references submits (id) on delete cascade,
  alias text not null,
  unlocked_level integer not null default 1
    constraint hint_sessions_unlocked_level_check
      check (unlocked_level >= 1 and unlocked_level <= 3),
  ragflow_session_id text,
  created_at timestamptz not null default now()
);

create unique index if not exists hint_sessions_submit_id_key
  on hint_sessions (submit_id);

alter table hint_sessions add column if not exists ragflow_session_id text;

-- Chat parametrizado por alumno (no un hilo global)
alter table hint_sessions add column if not exists user_id uuid references users (id);
update hint_sessions hs
set user_id = s.user_id
from submits s
where hs.submit_id = s.id and hs.user_id is null;

create index if not exists hint_sessions_user_id_idx
  on hint_sessions (user_id, created_at desc);

create table if not exists hint_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references hint_sessions (id) on delete cascade,
  level integer not null
    constraint hint_messages_level_check check (level >= 1 and level <= 3),
  role text not null
    constraint hint_messages_role_check check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

-- Overlay + prompt interno (historial completo al recargar / descargar)
alter table hint_messages add column if not exists meta jsonb;

create index if not exists submits_alias_created_at_idx
  on submits (alias, created_at desc);

create index if not exists submits_user_id_idx
  on submits (user_id, created_at desc);

create index if not exists hint_messages_session_created_at_idx
  on hint_messages (session_id, created_at);

alter table users enable row level security;
alter table submits enable row level security;
alter table hint_sessions enable row level security;
alter table hint_messages enable row level security;

-- Progreso por alumno y problema (el Front manda started / in_progress / solved)
create table if not exists progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  alias text not null,
  status text not null default 'started'
    constraint progress_status_check
      check (status in ('started', 'in_progress', 'solved')),
  last_verdict text,
  best_score double precision not null default 0,
  submit_count integer not null default 0,
  hint_level integer not null default 0
    constraint progress_hint_level_check
      check (hint_level >= 0 and hint_level <= 3),
  updated_at timestamptz not null default now(),
  unique (user_id, alias)
);

create index if not exists progress_user_id_idx
  on progress (user_id, updated_at desc);

alter table progress enable row level security;

