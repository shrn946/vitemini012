-- Storage objects must be removed through the Storage API.
create function public.expired_staging() returns table(path text)
language sql security definer set search_path='' as $$
 select o.name from storage.objects o
 where o.bucket_id='staging' and o.created_at < now()-interval '24 hours'
 and not exists (
   select 1 from public.upload_queue q where q.data->>'path'=o.name
   and q.state not in ('cancelled','published')
 )
 order by o.created_at limit 50
$$;
revoke execute on function public.expired_staging() from public,anon,authenticated;
grant execute on function public.expired_staging() to service_role;
create index queued_object on public.upload_queue ((data->>'path'));