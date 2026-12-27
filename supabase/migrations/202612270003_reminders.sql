create table public.push_devices (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users on delete cascade,
 endpoint text not null check(length(endpoint) between 10 and 2048),
 p256dh text not null, auth text not null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(user_id,endpoint)
);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon,public,authenticated;
grant select,insert,update,delete on public.push_devices to authenticated;
create policy own_device on public.push_devices for all to authenticated
using (user_id=(select auth.uid()) and (select public.fitlog_owner()))
with check (user_id=(select auth.uid()) and (select public.fitlog_owner()));
create trigger touch before update on public.push_devices for each row execute function private.touch();
alter table public.notification_preferences add column last_sent date;
grant select,delete on public.push_devices to service_role;
grant select,update on public.notification_preferences to service_role;
