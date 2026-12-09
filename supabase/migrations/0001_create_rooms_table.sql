-- Online game rooms: one row per room, holding the live game state.
create table rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  host_id uuid not null references auth.users (id) on delete cascade,
  max_players smallint not null check (max_players between 2 and 4),
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  game_state jsonb,
  version integer not null default 0,
  created_at timestamptz not null default now()
);

-- Lets phones follow room changes live (Supabase Realtime).
alter publication supabase_realtime add table rooms;
