-- 12 checks: what someone chose not to buy is seen only by them, and the family shares one total. Everything is rolled back at the end.
begin;
create temp table results (n serial, what text, ok boolean) on commit drop;
grant all on results to authenticated, anon; grant all on sequence results_n_seq to authenticated, anon;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000'||x)::uuid, x||'@example.test' from unnest(array['a1','a2','a3','b1']) x;
create function pg_temp.act(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000'||u,'role','authenticated')::text, true) $$;
create function pg_temp.denied(q text) returns boolean language plpgsql as $$
declare c int; begin execute q; get diagnostics c = row_count; return c = 0; exception when insufficient_privilege then return true; end $$;
create function pg_temp.fam() returns uuid language sql as $$ select id from public.families $$;
create function pg_temp.kept() returns numeric language sql as $$ select public.month_kept((now() at time zone 'Asia/Kolkata')::date) $$;
set local role authenticated;
select pg_temp.act('b1'); select public.create_family('B','Bee');
select set_config('test.b', pg_temp.fam()::text, true);
select pg_temp.act('a1'); select public.create_family('A','Aye');
reset role;
insert into public.members(user_id,family_id,role,display_name) select ('00000000-0000-0000-0000-0000000000'||v.u)::uuid,id,v.r,v.r from public.families, (values ('a2','partner'),('a3','member')) v(u,r) where name='A';
set local role authenticated;
select pg_temp.act('a3');
insert into public.skips(family_id,label,amount,category) select pg_temp.fam(),'Game',800,'fun';
insert into results(what,ok) values
 ('I see my own',(select count(*)=1 from public.skips)),
 ('cannot add to another family',pg_temp.denied('insert into public.skips(family_id,amount,category) values (current_setting(''test.b'')::uuid,5,''fun'')')),
 ('cannot add as someone else',pg_temp.denied('insert into public.skips(family_id,user_id,amount,category) select pg_temp.fam(),''00000000-0000-0000-0000-0000000000a1'',5,''fun''')),
 ('cannot choose the date',pg_temp.denied('insert into public.skips(family_id,amount,category,skipped_on) select pg_temp.fam(),5,''fun'',''2020-01-01''')),
 ('cannot change one',pg_temp.denied('update public.skips set amount = 1'));
select pg_temp.act('a1');
insert into public.skips(family_id,label,amount,category) select pg_temp.fam(),'Bag',1400,'shopping';
insert into results(what,ok) values
 ('head sees only their own',(select count(*)=1 and min(label)='Bag' from public.skips)),
 ('the total covers the family',pg_temp.kept()=2200),
 ('head cannot remove a member''s',pg_temp.denied('delete from public.skips where label = ''Game'''));
select pg_temp.act('a2');
insert into results(what,ok) values ('partner sees the total and no items',pg_temp.kept()=2200 and (select count(*)=0 from public.skips));
select pg_temp.act('b1');
insert into results(what,ok) values ('another family sees nothing',pg_temp.kept()=0 and (select count(*)=0 from public.skips));
select pg_temp.act('a3'); delete from public.skips;
insert into results(what,ok) values ('removing mine lowers the total',pg_temp.kept()=1400);
reset role; set local role anon;
insert into results(what,ok) values ('visitors get nothing',pg_temp.denied('select public.month_kept(current_date)') and pg_temp.denied('select * from public.skips'));
reset role;
create temp table keep as select count(*) filter (where ok) as passed, count(*) as total, string_agg(what,'; ') filter (where ok is not true) as failed from results;
select * from keep;
rollback;
