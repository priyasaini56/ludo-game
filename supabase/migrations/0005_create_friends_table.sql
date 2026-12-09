-- People a player has met in an online room (they joined your room, or you joined theirs).
-- One row per direction: each phone saves the people it saw, so both players end up with a row.
create table friends (
  user_id uuid not null references auth.users (id) on delete cascade,
  friend_id uuid not null references auth.users (id) on delete cascade,
  friend_name text not null,
  last_played_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
