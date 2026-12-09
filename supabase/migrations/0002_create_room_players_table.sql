-- Who sits in which room, and with which colour.
create table room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  color text not null check (color in ('red', 'green', 'yellow', 'blue')),
  joined_at timestamptz not null default now(),
  unique (room_id, user_id),
  unique (room_id, color)
);

-- Lets phones see players join and leave live; full identity so a leave event still says which room it was.
alter table room_players replica identity full;
alter publication supabase_realtime add table room_players;
