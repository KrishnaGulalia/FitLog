create schema if not exists private;
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  name text not null check (length(name) <= 160 and length(trim(name)) > 0),
  age integer not null check (age <= 130 and age > 0),
  height numeric not null check (height <= 300 and height > 0),
  start_kg numeric not null check (start_kg <= 600 and start_kg > 0),
  target_kg numeric not null check (target_kg <= 600 and target_kg > 0),
  diet text not null check (length(diet) <= 160 and length(trim(diet)) > 0),
  equipment text not null check (length(equipment) <= 160 and length(trim(equipment)) > 0),
  capacity text not null check (length(capacity) <= 160 and length(trim(capacity)) > 0),
  preference text not null check (length(preference) <= 160 and length(trim(preference)) > 0),
  injuries text not null check (length(injuries) <= 2000),
  objective text not null check (length(objective) <= 2000),
  secondary text not null check (length(secondary) <= 2000),
  calories integer check (calories <= 1000000 and calories > 0),
  protein integer not null check (protein <= 1000000 and protein > 0),
  protein_max integer not null check (protein_max <= 1000000 and protein_max > 0),
  water integer not null check (water <= 1000000 and water > 0),
  steps integer check (steps <= 1000000 and steps > 0),
  sleep numeric check (sleep <= 24 and sleep > 0),
  carbs integer check (carbs <= 1000000 and carbs > 0),
  fat integer check (fat <= 1000000 and fat > 0),
  fibre integer check (fibre <= 1000000 and fibre > 0),
  waist numeric check (waist <= 600 and waist > 0),
  theme text not null check (theme in ('dark','light','system')),
  unique(user_id), check (protein_max >= protein and target_kg < start_kg)
);

create table public.weight_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  day date not null,
  time text not null check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  kg numeric not null check (kg <= 600 and kg > 0)
);
create index on public.weight_entries(user_id,day);
create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  day date not null,
  waist numeric check (waist <= 600 and waist > 0),
  chest numeric check (chest <= 600 and chest > 0),
  arm numeric check (arm <= 600 and arm > 0),
  hip numeric check (hip <= 600 and hip > 0),
  check(coalesce(arm,hip,chest,waist) is not null)
);
create index on public.body_measurements(user_id,day);
create table public.food_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  name text not null check (length(name) <= 160 and length(trim(name)) > 0),
  serving text not null check (length(serving) <= 160 and length(trim(serving)) > 0),
  calories numeric not null check (calories <= 50000 and calories >= 0),
  protein numeric not null check (protein <= 5000 and protein >= 0),
  carbs numeric not null check (carbs <= 5000 and carbs >= 0),
  fat numeric not null check (fat <= 5000 and fat >= 0),
  fibre numeric not null check (fibre <= 5000 and fibre >= 0),
  source text not null check (length(source) <= 160 and length(trim(source)) > 0)
);

create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  day date not null,
  food_id uuid not null,
  foreign key (user_id,food_id) references public.food_items(user_id,id) on delete cascade,
  meal text not null check (meal in ('Breakfast','Lunch','Evening snack','Pre-workout','Post-workout','Dinner')),
  quantity numeric not null check (quantity <= 100000 and quantity > 0),
  name text not null check (length(name) <= 160 and length(trim(name)) > 0),
  serving text not null check (length(serving) <= 160 and length(trim(serving)) > 0),
  calories numeric not null check (calories <= 50000 and calories >= 0),
  protein numeric not null check (protein <= 5000 and protein >= 0),
  carbs numeric not null check (carbs <= 5000 and carbs >= 0),
  fat numeric not null check (fat <= 5000 and fat >= 0),
  fibre numeric not null check (fibre <= 5000 and fibre >= 0),
  source text not null check (length(source) <= 160 and length(trim(source)) > 0)
);
create index on public.food_logs(user_id,day);
create index on public.food_logs(user_id,food_id);
create table public.saved_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  name text not null check (length(name) <= 160 and length(trim(name)) > 0),
  favourite boolean not null
);

create table public.saved_meal_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  meal_id uuid not null,
  foreign key (user_id,meal_id) references public.saved_meals(user_id,id) on delete cascade,
  food_id uuid not null,
  foreign key (user_id,food_id) references public.food_items(user_id,id) on delete cascade,
  quantity numeric not null check (quantity <= 100000 and quantity > 0)
);
create index on public.saved_meal_items(user_id,meal_id);
create index on public.saved_meal_items(user_id,food_id);
create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  weekday integer not null check (weekday <= 6 and weekday >= 0),
  name text not null check (length(name) <= 160 and length(trim(name)) > 0),
  kind text not null check (kind in ('Strength','Run','Recovery')),
  unique(user_id,weekday)
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  name text not null check (length(name) <= 160 and length(trim(name)) > 0),
  instructions text not null check (length(instructions) <= 2000)
);

create table public.plan_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  plan_id uuid not null,
  foreign key (user_id,plan_id) references public.workout_plans(user_id,id) on delete cascade,
  exercise_id uuid not null,
  foreign key (user_id,exercise_id) references public.exercises(user_id,id) on delete cascade,
  position integer not null check (position <= 1000000 and position >= 0)
);
create index on public.plan_exercises(user_id,plan_id);
create index on public.plan_exercises(user_id,exercise_id);
create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  day date not null,
  plan_id uuid not null,
  foreign key (user_id,plan_id) references public.workout_plans(user_id,id) on delete cascade,
  name text not null check (length(name) <= 160 and length(trim(name)) > 0),
  completed boolean not null,
  minutes numeric not null check (minutes <= 1440 and minutes > 0),
  rpe numeric check (rpe <= 10 and rpe >= 1),
  notes text not null check (length(notes) <= 2000)
);
create index on public.workout_sessions(user_id,day);
create index on public.workout_sessions(user_id,plan_id);
create table public.exercise_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  session_id uuid not null,
  foreign key (user_id,session_id) references public.workout_sessions(user_id,id) on delete cascade,
  exercise_id uuid not null,
  foreign key (user_id,exercise_id) references public.exercises(user_id,id) on delete cascade,
  position integer not null check (position <= 1000000 and position >= 0),
  reps integer not null check (reps <= 1000000 and reps > 0),
  kg numeric not null check (kg <= 2000 and kg >= 0),
  unit text not null check (unit in ('reps','sec','min'))
);
create index on public.exercise_sets(user_id,session_id);
create index on public.exercise_sets(user_id,exercise_id);
create table public.running_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  day date not null,
  km numeric not null check (km <= 1000 and km > 0),
  seconds integer not null check (seconds <= 86400 and seconds > 0),
  kind text not null check (kind in ('Easy run','Interval run','Long run','Recovery run','Tempo run')),
  notes text not null check (length(notes) <= 2000),
  rpe numeric check (rpe <= 10 and rpe >= 1)
);
create index on public.running_sessions(user_id,day);
create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  day date not null,
  ml integer not null check (ml <= 1000000 and ml > 0)
);
create index on public.water_logs(user_id,day);
create table public.daily_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  day date not null,
  steps integer check (steps <= 1000000 and steps >= 0),
  sleep numeric check (sleep <= 24 and sleep >= 0),
  unique(user_id,day), check(coalesce(steps,sleep) is not null)
);
create index on public.daily_habits(user_id,day);
create table public.fitness_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  name text not null check (length(name) <= 160 and length(trim(name)) > 0),
  kind text not null check (kind in ('weight','protein','run','strength','training','waist','abs','custom')),
  progress integer not null check (progress <= 100 and progress >= 0),
  target numeric check (target <= 100000 and target > 0)
);

create table public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  day date not null,
  notes text not null check (length(notes) <= 2000)
);
create index on public.progress_photos(user_id,day);
create table public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  kind text not null check (kind in ('Evening workout','Food logging','Water intake','Weight measurement','Weekly progress review')),
  enabled boolean not null,
  time text not null check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  zone text not null check (length(zone) <= 160 and length(trim(zone)) > 0),
  unique(user_id,kind)
);

create function private.fitlog_tables() returns text[] language sql immutable set search_path='' as $$ select array['profiles','weight_entries','body_measurements','food_items','food_logs','saved_meals','saved_meal_items','workout_plans','exercises','plan_exercises','workout_sessions','exercise_sets','running_sessions','water_logs','daily_habits','fitness_goals','progress_photos','notification_preferences']::text[] $$;

create table private.owner_account (
 id uuid primary key references auth.users on delete cascade,
 singleton boolean unique not null default true check(singleton)
);
alter table private.owner_account enable row level security;
create function public.fitlog_owner() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from private.owner_account where id=auth.uid())
$$;
revoke all on function public.fitlog_owner() from public;
grant execute on function public.fitlog_owner() to authenticated;
create function private.touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); new.created_at=old.created_at; return new; end $$;
create table public.sync_receipts (
 id uuid primary key, user_id uuid not null references auth.users on delete cascade,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.sync_receipts(user_id,created_at);
do $$
declare t text;
begin
 foreach t in array array_append(private.fitlog_tables(),'sync_receipts') loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public, anon, authenticated',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy owner_only on public.%I for all to authenticated using (user_id=(select auth.uid()) and (select public.fitlog_owner())) with check (user_id=(select auth.uid()) and (select public.fitlog_owner()))',t);
  execute format('create trigger touch before update on public.%I for each row execute function private.touch()',t);
 end loop;
end $$;
grant usage on schema private to authenticated;
revoke all on private.owner_account from anon, authenticated;
revoke update,delete on public.sync_receipts from authenticated;

-- One transaction per action. A retry can never restore a subsequently deleted entry.
create function public.apply_changes(batch_id uuid,changes jsonb) returns boolean
language plpgsql security invoker set search_path='' as $$
declare op jsonb; t text; cols text; assignments text;
begin
 if not public.fitlog_owner() or jsonb_array_length(changes) not between 1 and 500 then raise exception 'denied'; end if;
 insert into public.sync_receipts(id,user_id) values(batch_id,auth.uid()) on conflict do nothing;
 if not found then return false; end if;
 for op in select jsonb_array_elements(changes) loop
  t:=op->>'table';
  if t is null or not (t=any(private.fitlog_tables())) then raise exception 'unknown collection'; end if;
  if op ? 'remove' then
   execute format('delete from public.%I where user_id=auth.uid() and id=$1',t) using (op->>'remove')::uuid;
  else
   select string_agg(format('%I',attname),','),string_agg(format('%I=excluded.%I',attname,attname),',')
    into cols,assignments from pg_attribute where attrelid=format('public.%I',t)::regclass
    and attnum>0 and not attisdropped and attname not in ('updated_at','created_at','user_id');
   execute format('insert into public.%1$I(user_id,%2$s) select auth.uid(),%2$s from jsonb_populate_record(null::public.%1$I,$1) on conflict(id) do update set %3$s',t,cols,assignments) using op->'row';
  end if;
 end loop;
 return true;
end $$;
revoke all on function public.apply_changes(uuid,jsonb) from public;
grant execute on function public.apply_changes(uuid,jsonb) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('progress','progress',false,4000000,array['image/webp']);
create policy owner_photos on storage.objects for all to authenticated
 using (bucket_id='progress' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.fitlog_owner()))
 with check (bucket_id='progress' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.fitlog_owner()));
