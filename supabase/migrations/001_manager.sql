create function public.touch_record() returns trigger language plpgsql as $$
begin new.updated_at=now(); return new; end $$;
create function public.record_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.activity_logs(owner,id,data) values(coalesce(new.owner,old.owner),gen_random_uuid()::text,
 jsonb_build_object('message',tg_table_name||' '||tg_op,'record',coalesce(new.id,old.id)));
 return null;
end $$;
do $$
declare t text;
begin
foreach t in array string_to_array('profiles facebook_pages facebook_connections facebook_videos facebook_posts video_insights local_folders local_videos video_fingerprints video_matches duplicate_groups video_categories seo_generations seo_versions upload_queue scheduled_posts upload_history deleted_history protected_videos saved_searches notifications activity_logs ai_settings app_settings sync_jobs',' ') loop
 execute format('create table public.%I(
 owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
 id text not null check(length(id) between 1 and 1024), data jsonb not null check(jsonb_typeof(data)=''object''),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),primary key(owner,id))',t);
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 execute format('create index on public.%I(owner,updated_at desc)',t);
 execute format('create trigger touch before update on public.%I for each row execute function public.touch_record()',t);
 if t <> 'facebook_connections' then
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy own_read on public.%I for select to authenticated using(owner=(select auth.uid()))',t);
 end if;
 if t=any(string_to_array('profiles local_folders local_videos video_fingerprints video_matches duplicate_groups video_categories seo_versions protected_videos saved_searches ai_settings app_settings',' ')) then
 execute format('grant insert on public.%I to authenticated',t);
 execute format('create policy own_insert on public.%I for insert to authenticated with check(owner=(select auth.uid()))',t);
 if t <> 'seo_versions' then
 execute format('grant update,delete on public.%I to authenticated',t);
 execute format('create policy own_change on public.%I for all to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()))',t);
 end if;
 end if;
 if t <> 'activity_logs' then
 execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.record_change()',t);
 end if;
end loop;end $$;
alter table video_matches add local_id text generated always as (data->>'local') stored not null,
 add post_id text generated always as (data->>'post') stored not null,
 add foreign key(owner,local_id) references local_videos(owner,id),
 add foreign key(owner,post_id) references facebook_posts(owner,id),
 add unique(owner,local_id,post_id);
alter table video_insights add post_id text generated always as (data->>'post') stored not null,
 add foreign key(owner,post_id) references facebook_posts(owner,id);
alter table upload_queue add due timestamptz not null default now(), add state text not null default 'queued',
 add constraint states check(state in ('queued','paused','sending','verify','checking','published','failed','uncertain','cancelled'));
create index due_jobs on upload_queue(state,due);
create function claim_job() returns setof upload_queue language sql security definer set search_path=public as $$
 update upload_queue set state=case state when 'queued' then 'sending' else 'checking' end
 where (owner,id)=(select q.owner,q.id from upload_queue q
 where (state in ('queued','verify') and due<=now()) or (state='checking' and updated_at<now()-interval '5 minutes')
 order by due limit 1 for update skip locked) returning *;
$$;
revoke execute on function claim_job() from public,anon,authenticated;
grant execute on function claim_job() to service_role;
insert into storage.buckets(id,name,public,allowed_mime_types) values('staging','staging',false,array['video/mp4','video/quicktime','video/webm','video/x-m4v']);
create policy stage_video on storage.objects for insert to authenticated with check(bucket_id='staging' and (storage.foldername(name))[1]=auth.uid()::text);create unique index one_active_file on upload_queue(owner,(data->>'hash')) where state in ('queued','sending','paused','verify','checking','uncertain');
