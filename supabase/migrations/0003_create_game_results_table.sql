-- One row per player per finished game: the game history screen reads these.
-- Each phone saves only its own row; game_key (the game's start time) stops the same game being saved twice.
create table game_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  game_key text not null,
  mode text not null check (mode in ('pass_and_play', 'with_ai', 'with_friends')),
  detail text not null,
  player_count smallint not null check (player_count between 2 and 4),
  outcome text not null check (outcome in ('won', 'lost', 'played', 'left')),
  place smallint check (place between 1 and 4),
  winner_name text not null,
  score integer not null default 0,
  coins integer not null default 0,
  gems integer not null default 0,
  captures integer not null default 0,
  duration_seconds integer not null default 0,
  played_at timestamptz not null default now(),
  unique (user_id, game_key)
);

create index game_results_user_played_at on game_results (user_id, played_at desc);
