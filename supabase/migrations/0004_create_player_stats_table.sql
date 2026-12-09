-- Running totals per player: the profile, the home bar (wins, coins, gems) and the leaderboard read these.
create table player_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  coins integer not null default 0,
  gems integer not null default 0,
  matches integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  exits integer not null default 0,
  captures integer not null default 0,
  best_score integer not null default 0,
  updated_at timestamptz not null default now()
);

-- The leaderboard ranks by wins, then coins.
create index player_stats_wins on player_stats (wins desc, coins desc);
