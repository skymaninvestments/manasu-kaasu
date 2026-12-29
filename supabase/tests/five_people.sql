-- 9 checks. Everything is rolled back at the end.
begin;
create temp table results (n serial, what text, ok boolean) on commit drop;
create temp table codes (k int, code text) on commit drop;
grant all on results, codes to authenticated; grant all on sequence results_n_seq to authenticated;
create function pg_temp.u(x text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000'||x)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(x), x||'@example.test' from unnest(array['a1','a2','a3','a4','a5','a6']) x;
create function pg_temp.act(x text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub',pg_temp.u(x),'role','authenticated')::text, true) $$;
create function pg_temp.says(q text) returns text language plpgsql as $$ begin execute q; return 'ok'; exception when raise_exception then return sqlerrm; end $$;
set local role authenticated;
select pg_temp.act('a1'); select public.create_family('A','Aye');
insert into codes select 1, public.create_invite('partner'); insert into codes select 2, public.create_invite('member');
insert into codes select 3, public.create_invite('member'); insert into codes select 4, public.create_invite('member');
insert into results(what,ok) values ('one person and four codes leave no place',pg_temp.says('select public.create_invite(''member'')')='full');
reset role; insert into public.invites(code,family_id,role) select 'SPARE222', id, 'member' from public.families where id=(select family_id from public.members where user_id=pg_temp.u('a1')); -- a code from before the limit
set local role authenticated;
select pg_temp.act('a2'); select public.join_family((select code from codes where k=1),'Two');
select pg_temp.act('a3'); select public.join_family((select code from codes where k=2),'Three');
select pg_temp.act('a4'); select public.join_family((select code from codes where k=3),'Four');
select pg_temp.act('a5'); insert into results(what,ok) values ('the fifth person gets in',pg_temp.says(format('select public.join_family(%L,''Five'')',(select code from codes where k=4)))='ok');
select pg_temp.act('a6');
insert into results(what,ok) values
 ('the sixth is refused, even with a good code',pg_temp.says('select public.join_family(''SPARE222'',''Six'')')='family_full'),
 ('and belongs to no family',(select count(*)=0 from public.members)),
 ('and a wrong code still says so',pg_temp.says('select public.join_family(''WRONG222'',''Six'')')='bad_code');
select pg_temp.act('a1');
insert into results(what,ok) values
 ('five people are in',(select count(*)=5 from public.members)),
 ('the refused code is not used up',(select count(*)=1 from public.invites where code='SPARE222'));
select public.remove_member(pg_temp.u('a5'));
select pg_temp.act('a6'); insert into results(what,ok) values ('a place opens when someone leaves',pg_temp.says('select public.join_family(''SPARE222'',''Six'')')='ok');
select pg_temp.act('a2'); insert into results(what,ok) values ('only the head makes codes',pg_temp.says('select public.create_invite(''member'')')='only_head');
create temp table keep as select count(*) filter (where ok) as passed, count(*) as total, string_agg(what,'; ') filter (where ok is not true) as failed from results;
select * from keep;
rollback;
