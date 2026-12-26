-- 14 checks: who can see and change big costs. Everything is rolled back at the end.
begin;
create temp table results (n serial, what text, ok boolean) on commit drop;
grant all on results to authenticated, anon; grant all on sequence results_n_seq to authenticated, anon;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000'||x)::uuid, x||'@example.test' from unnest(array['a1','a2','a3','b1']) x;
create function pg_temp.act(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000'||u,'role','authenticated')::text, true) $$;
create function pg_temp.denied(q text) returns boolean language plpgsql as $$
declare c int; begin execute q; get diagnostics c = row_count; return c = 0; exception when insufficient_privilege then return true; end $$;
create function pg_temp.bad(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when check_violation then return true; end $$;
create function pg_temp.fam() returns uuid language sql as $$ select id from public.families $$;
set local role authenticated;
select pg_temp.act('b1'); select public.create_family('B','Bee');
select set_config('test.b', pg_temp.fam()::text, true);
select pg_temp.act('a1'); select public.create_family('A','Aye');
reset role;
insert into public.members(user_id,family_id,role,display_name) select ('00000000-0000-0000-0000-0000000000'||v.u)::uuid,id,v.r,v.r from public.families, (values ('a2','partner'),('a3','member')) v(u,r) where name='A';
set local role authenticated;
select pg_temp.act('a1');
insert into public.big_costs(family_id,label,amount,start_on,due_on) select pg_temp.fam(),'Car insurance',9000,'2027-01-01','2027-06-15';
insert into results(what,ok) values
 ('head sees it',(select count(*)=1 from public.big_costs)),
 ('not more set aside than it costs',pg_temp.bad('update public.big_costs set had = 9001')),
 ('starts on the first of a month',pg_temp.bad('update public.big_costs set start_on = ''2027-01-02''')),
 ('needed after it starts',pg_temp.bad('update public.big_costs set due_on = ''2026-12-31''')),
 ('cannot move it to another family',pg_temp.denied('update public.big_costs set family_id = current_setting(''test.b'')::uuid')),
 ('cannot add to another family',pg_temp.denied('insert into public.big_costs(family_id,label,amount,start_on,due_on) values (current_setting(''test.b'')::uuid,''x'',5,''2027-01-01'',''2027-02-01'')'));
select pg_temp.act('a3');
insert into results(what,ok) values
 ('member does not see it',(select count(*)=0 from public.big_costs)),
 ('member cannot add one',pg_temp.denied('insert into public.big_costs(family_id,label,amount,start_on,due_on) select pg_temp.fam(),''x'',5,''2027-01-01'',''2027-02-01''')),
 ('member cannot change or remove one',pg_temp.denied('update public.big_costs set amount = 1') and pg_temp.denied('delete from public.big_costs'));
select pg_temp.act('b1');
insert into results(what,ok) values ('another family sees and changes nothing',(select count(*)=0 from public.big_costs) and pg_temp.denied('update public.big_costs set amount = 1'));
select pg_temp.act('a2');
update public.big_costs set paid_on = '2026-12-26';
insert into results(what,ok) values ('partner can mark it paid',(select paid_on='2026-12-26' from public.big_costs));
delete from public.big_costs;
insert into results(what,ok) values ('partner can remove it',(select count(*)=0 from public.big_costs));
reset role; set local role anon;
insert into results(what,ok) values ('visitors get nothing',pg_temp.denied('select * from public.big_costs'));
reset role;
set local role authenticated; select pg_temp.act('a1');
insert into public.big_costs(family_id,label,amount,start_on,due_on) select pg_temp.fam(),'Trip',5,'2027-01-01','2027-02-01';
select public.delete_family();
reset role;
insert into results(what,ok) values ('goes when the family is deleted',(select count(*)=0 from public.big_costs where label='Trip' and amount=5 and start_on='2027-01-01' and due_on='2027-02-01'));
create temp table keep as select count(*) filter (where ok) as passed, count(*) as total, string_agg(what,'; ') filter (where ok is not true) as failed from results;
select * from keep;
rollback;
