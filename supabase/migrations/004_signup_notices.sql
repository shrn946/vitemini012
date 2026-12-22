-- Tells the admin, in the app's Notifications, when a visitor registers and when they verify their email.
-- Run after 003_visitors.sql, which marks the admin account.
create function public.notify_signup() returns trigger language plpgsql security definer set search_path='' as $$
begin
 begin
  insert into public.notifications(owner, id, data)
  select a.id, 'signup-' || new.id, jsonb_build_object('message',
   case when new.email_confirmed_at is null then 'New registration, waiting for verification: '
   else 'New user verified: ' end || coalesce(new.email, 'unknown'))
  from auth.users a where a.raw_app_meta_data ->> 'role' = 'admin' and a.id <> new.id
  on conflict (owner, id) do update set data = excluded.data;
 exception when others then
  -- A failed notice must never stop someone from registering.
  raise warning 'signup notice failed: %', sqlerrm;
 end;
 return null;
end $$;

create trigger notify_signup_new after insert on auth.users
 for each row execute function public.notify_signup();
create trigger notify_signup_verified after update of email_confirmed_at on auth.users
 for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
 execute function public.notify_signup();
