-- 14 checks: a mood can be read and changed only by the person who felt it. Everything is rolled back at the end.
begin;
create temp table results (n serial, what text, ok boolean) on commit drop;
grant all on results to authenticated, anon; grant all on sequence results_n_seq to authenticated, anon;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000'||x)::uuid, x||'@example.test' from unnest(array['a1','a2','a3','b1']) x;
create function pg_temp.act(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000'||u,'role','authenticated')::text, true) $$;
create function pg_temp.denied(q text) returns boolean language plpgsql as $$
declare c int; begin execute q; get diagnostics c = row_count; return c = 0; exception when insufficient_privilege then return true; end $$;
create function pg_temp.fam() returns uuid language sql as $$ select id from public.families $$;
create function pg_temp.d() returns date language sql as $$ select (now() at time zone 'Asia/Kolkata')::date $$;
create function pg_temp.moods() returns text language sql as $$ select coalesce(string_agg(feeling, ',' order by feeling), '') from public.my_moods(pg_temp.d()) $$;
set local role authenticated;
select pg_temp.act('b1'); select public.create_family('B','Bee');
insert into public.purchases(family_id,amount,category,feeling) select pg_temp.fam(),7,'food','angry';
select pg_temp.act('a1'); select public.create_family('A','Aye');
reset role;
insert into public.members(user_id,family_id,role,display_name) select ('00000000-0000-0000-0000-0000000000'||v.u)::uuid,id,v.r,v.r from public.families, (values ('a2','partner'),('a3','member')) v(u,r) where name='A';
set local role authenticated;
select pg_temp.act('a3');
insert into public.purchases(id,family_id,amount,category,feeling) select '00000000-0000-0000-0000-00000000c001',pg_temp.fam(),40,'food','sad';
insert into public.purchases(family_id,amount,category,feeling,spent_on) select pg_temp.fam(),40,'food','bored',(date_trunc('month',pg_temp.d())-interval '1 day')::date;
insert into results(what,ok) values
 ('own mood comes back',pg_temp.moods()='sad'),
 ('an earlier month gives its own moods',(select string_agg(feeling,',')='bored' from public.my_moods((date_trunc('month',pg_temp.d())-interval '1 day')::date))),
 ('even my own column is read only through my_moods',pg_temp.denied('select feeling from public.purchases'));
select pg_temp.act('a1');
insert into public.purchases(family_id,amount,category,feeling) select pg_temp.fam(),10,'fun','happy';
insert into results(what,ok) values
 ('head still sees everyone''s purchases',(select count(*)=3 from public.purchases)),
 ('head gets only their own moods',pg_temp.moods()='happy'),
 ('head cannot read the column',pg_temp.denied('select feeling from public.purchases')),
 ('nor find it by searching',pg_temp.denied('select id from public.purchases where feeling = ''sad''')),
 ('nor copy it into the name',pg_temp.denied('update public.purchases set label = feeling')),
 ('nor get it back from a change',pg_temp.denied('update public.purchases set amount = 41 returning feeling'));
update public.purchases set amount=45, feeling='happy' where id='00000000-0000-0000-0000-00000000c001';
insert into results(what,ok) values ('head can still correct the amount',(select amount=45 from public.purchases where id='00000000-0000-0000-0000-00000000c001'));
select pg_temp.act('a2');
insert into results(what,ok) values ('partner gets none of them',pg_temp.moods()='' and pg_temp.denied('select feeling from public.purchases'));
select pg_temp.act('a3');
insert into results(what,ok) values ('the mood stayed as it was felt',pg_temp.moods()='sad');
update public.purchases set feeling='calm' where id='00000000-0000-0000-0000-00000000c001';
insert into results(what,ok) values ('I can change my own',pg_temp.moods()='calm');
reset role; set local role anon;
insert into results(what,ok) values ('visitors get nothing',pg_temp.denied('select * from public.my_moods(current_date)'));
reset role;
create temp table keep as select count(*) filter (where ok) as passed, count(*) as total, string_agg(what,'; ') filter (where ok is not true) as failed from results;
select * from keep;
rollback;
