-- Shop items a player has bought; the primary key stops the same item being bought twice.
-- Free starter items are never stored: a category with nothing equipped uses its starter item.
create table player_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null,
  -- 'board', 'pawn', 'theme' or 'avatar'.
  category text not null,
  -- What it was paid with: 'coins' or 'gems'.
  currency text not null,
  price integer not null,
  equipped boolean not null default false,
  purchased_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create index player_items_equipped on player_items (user_id, category) where equipped;
