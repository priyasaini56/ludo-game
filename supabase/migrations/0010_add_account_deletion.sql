-- Deletes the signed-in player's own account; every table cascades from auth.users.
create or replace function delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;
