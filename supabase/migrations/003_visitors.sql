-- Visitor accounts, likes and newsletter sign-ups. Run this BEFORE allowing public sign-ups.

-- The account that connected Facebook is the operator. To add another admin, run the same update with
-- where email='person@example.com'.
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where id in (select owner from public.facebook_connections where id = 'main');

create function public.is_admin() returns boolean language sql stable as $$
 select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin' $$;

-- Restrictive policies are ANDed with the existing ones: visitors get nothing from the manager tables.
do $$
declare t text;
begin
foreach t in array string_to_array('profiles facebook_pages facebook_connections facebook_videos facebook_posts video_insights local_folders local_videos video_fingerprints video_matches duplicate_groups video_categories seo_generations seo_versions upload_queue scheduled_posts upload_history deleted_history protected_videos saved_searches notifications activity_logs ai_settings app_settings sync_jobs', ' ') loop
 execute format('create policy admins_only on public.%I as restrictive for all to authenticated using(public.is_admin()) with check(public.is_admin())', t);
end loop;
end $$;
create policy staging_admins_only on storage.objects as restrictive for insert to authenticated
 with check(bucket_id <> 'staging' or public.is_admin());

create table public.site_likes(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 post_id text not null check(length(post_id) between 1 and 100),
 created_at timestamptz not null default now(),
 primary key(user_id, post_id));
alter table public.site_likes enable row level security;
revoke all on public.site_likes from anon, authenticated;
grant select, insert, delete on public.site_likes to authenticated;
grant all on public.site_likes to service_role;
create policy own_likes on public.site_likes for all to authenticated
 using(user_id = (select auth.uid())) with check(user_id = (select auth.uid()));

-- Written only by the server; no browser access. Ready to sync to Resend later.
create table public.site_subscribers(
 email text primary key check(length(email) <= 254),
 created_at timestamptz not null default now());
alter table public.site_subscribers enable row level security;
revoke all on public.site_subscribers from anon, authenticated;
grant all on public.site_subscribers to service_role;
