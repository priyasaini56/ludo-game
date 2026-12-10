-- The primary key stops any reward being claimed twice in the same period.
create table reward_claims (
  user_id uuid not null references auth.users (id) on delete cascade,
  reward_key text not null,
  period text not null,
  coins integer not null default 0,
  gems integer not null default 0,
  -- Login rewards only: the day of the 7-day cycle that was claimed.
  day integer,
  claimed_at timestamptz not null default now(),
  primary key (user_id, reward_key, period)
);

create index reward_claims_recent on reward_claims (user_id, reward_key, claimed_at desc);
