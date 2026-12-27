-- 13 checks: who can see and change savings. Everything is rolled back at the end.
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
insert into public.members(user_id,family_id,role,display_name) select ('00000000-0000-0000-0000-0000000000'||v.u)::uuid,m.family_id,v.r,v.r from public.members m, (values ('a2','partner'),('a3','member')) v(u,r) where m.user_id='00000000-0000-0000-0000-0000000000a1';
set local role authenticated;
select pg_temp.act('a1');
insert into public.savings(family_id,kind,name,amount) select pg_temp.fam(),'deposit','Fixed deposit',50000;
insert into results(what,ok) values
 ('head sees it',(select count(*)=1 from public.savings)),
 ('only known kinds',pg_temp.bad('update public.savings set kind = ''bank''')),
 ('worth more than nothing',pg_temp.bad('update public.savings set amount = 0')),
 ('cannot move it to another family',pg_temp.denied('update public.savings set family_id = current_setting(''test.b'')::uuid')),
 ('cannot add to another family',pg_temp.denied('insert into public.savings(family_id,kind,name,amount) values (current_setting(''test.b'')::uuid,''gold'',''x'',5)'));
select pg_temp.act('a3');
insert into results(what,ok) values
 ('member does not see it',(select count(*)=0 from public.savings)),
 ('member cannot add one',pg_temp.denied('insert into public.savings(family_id,kind,name,amount) select pg_temp.fam(),''gold'',''x'',5')),
 ('member cannot change or remove one',pg_temp.denied('update public.savings set amount = 1') and pg_temp.denied('delete from public.savings'));
select pg_temp.act('b1');
insert into results(what,ok) values ('another family sees and changes nothing',(select count(*)=0 from public.savings) and pg_temp.denied('update public.savings set amount = 1'));
select pg_temp.act('a2');
update public.savings set amount = 60000, as_of = '2026-12-26';
insert into results(what,ok) values ('partner can change it',(select amount=60000 from public.savings));
delete from public.savings;
insert into results(what,ok) values ('partner can remove it',(select count(*)=0 from public.savings));
reset role; set local role anon;
insert into results(what,ok) values ('visitors get nothing',pg_temp.denied('select * from public.savings'));
reset role;
set local role authenticated; select pg_temp.act('a1');
insert into public.savings(family_id,kind,name,amount) select pg_temp.fam(),'gold','Test gold 0013',5;
select public.delete_family();
reset role;
insert into results(what,ok) values ('goes when the family is deleted',(select count(*)=0 from public.savings where name='Test gold 0013'));
create temp table keep as select count(*) filter (where ok) as passed, count(*) as total, string_agg(what,'; ') filter (where ok is not true) as failed from results;
select * from keep;
rollback;
