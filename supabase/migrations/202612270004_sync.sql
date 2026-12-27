-- Merge independently created daily totals for the same calendar date.
create or replace function public.apply_changes(batch_id uuid,changes jsonb) returns boolean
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
  elsif t='daily_habits' then
   insert into public.daily_habits(id,user_id,day,steps,sleep)
   select id,auth.uid(),day,steps,sleep from jsonb_populate_record(null::public.daily_habits,op->'row')
   on conflict(user_id,day) do update set steps=coalesce(excluded.steps,daily_habits.steps),sleep=coalesce(excluded.sleep,daily_habits.sleep);
  else
   select string_agg(format('%I',attname),','),string_agg(format('%I=excluded.%I',attname,attname),',')
    into cols,assignments from pg_attribute where attrelid=format('public.%I',t)::regclass
    and attnum>0 and not attisdropped and attname not in ('updated_at','created_at','user_id');
   execute format('insert into public.%1$I(user_id,%2$s) select auth.uid(),%2$s from jsonb_populate_record(null::public.%1$I,$1) on conflict(id) do update set %3$s',t,cols,assignments) using op->'row';
  end if;
 end loop;
 return true;
end $$;
