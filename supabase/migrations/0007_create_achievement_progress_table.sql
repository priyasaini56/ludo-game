-- Lifetime counters the 30 achievements are measured against; claims live in reward_claims (period 'once').
create table achievement_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  matches_pass_and_play integer not null default 0,
  matches_with_ai integer not null default 0,
  matches_with_friends integer not null default 0,
  wins_pass_and_play integer not null default 0,
  wins_with_ai integer not null default 0,
  wins_with_friends integer not null default 0,
  sixes integer not null default 0,
  triple_sixes integer not null default 0,
  captures integer not null default 0,
  tokens_home integer not null default 0,
  comeback_wins integer not null default 0,
  win_streak integer not null default 0,
  best_win_streak integer not null default 0,
  days_played integer not null default 0,
  -- Local calendar day (YYYY-MM-DD) of the last completed match, so each day is counted once.
  last_played_day text,
  updated_at timestamptz not null default now()
);
