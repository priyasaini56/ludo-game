-- Profile pictures live in the public "Profile_picture" Storage bucket, one folder per player: <user id>/<timestamp>.jpg.
-- The public link of a player's current picture is kept on their stats row, so the leaderboard and friends list can
-- show everyone's picture with the rows they already read.

alter table player_stats add column if not exists avatar_url text;

-- The app uploads small square JPEGs (about 30-60 KB); anything bigger or of another type is turned away.
update storage.buckets
set file_size_limit = 1048576, allowed_mime_types = array['image/jpeg']
where id = 'Profile_picture';

-- Anyone may view pictures through their public links (the bucket is public). Signed-in players may only add, see,
-- replace or delete files inside their own folder.
drop policy if exists "Players upload their own profile picture" on storage.objects;
create policy "Players upload their own profile picture"
on storage.objects for insert to authenticated
with check (bucket_id = 'Profile_picture' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Players list their own profile pictures" on storage.objects;
create policy "Players list their own profile pictures"
on storage.objects for select to authenticated
using (bucket_id = 'Profile_picture' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Players replace their own profile picture" on storage.objects;
create policy "Players replace their own profile picture"
on storage.objects for update to authenticated
using (bucket_id = 'Profile_picture' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'Profile_picture' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Players delete their own profile pictures" on storage.objects;
create policy "Players delete their own profile pictures"
on storage.objects for delete to authenticated
using (bucket_id = 'Profile_picture' and (storage.foldername(name))[1] = (select auth.uid())::text);
