begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
insert into private.owner_account(id) values('00000000-0000-4000-8000-000000000001');
set local role authenticated;
set local test.uid='00000000-0000-4000-8000-000000000001';
do $$
declare batch uuid=gen_random_uuid(); op jsonb='[{"table":"water_logs","row":{"id":"00000000-0000-4000-8000-000000000003","day":"2026-05-04","ml":500}}]';
begin
 assert public.apply_changes(batch,op);
 assert not public.apply_changes(batch,op);
 assert (select sum(ml)=500 from public.water_logs);
 insert into storage.objects values('progress',auth.uid()||'/photo');
 perform set_config('test.uid','00000000-0000-4000-8000-000000000002',true);
 assert (select count(*)=0 from public.water_logs);
 assert (select count(*)=0 from storage.objects);
 begin
 insert into public.water_logs(user_id,day,ml) values(auth.uid(),current_date,250);
 raise exception 'unexpected write';
 exception when insufficient_privilege then null;
 end;
end $$;
rollback;
