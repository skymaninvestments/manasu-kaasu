-- 16 checks. Everything is rolled back at the end.
begin;
create temp table results (n serial, what text, ok boolean) on commit drop;
grant all on results to authenticated, anon; grant all on sequence results_n_seq to authenticated, anon;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000'||x)::uuid, x||'@example.test' from unnest(array['a1','a2','a3','b1','c1']) x;
create function pg_temp.act(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000'||u,'role','authenticated')::text, true) $$;
create function pg_temp.says(q text) returns text language plpgsql as $$ begin execute q; return 'done'; exception when others then return sqlerrm; end $$;
create function pg_temp.u(x text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000'||x)::uuid $$;
create function pg_temp.fam() returns uuid language sql as $$ select id from public.families $$;
set local role authenticated;
select pg_temp.act('b1'); select public.create_family('B','Bee');
insert into public.purchases(family_id,amount,category) select pg_temp.fam(),7,'food';
select pg_temp.act('a1'); select public.create_family('A','Aye');
reset role;
insert into public.members(user_id,family_id,role,display_name) select pg_temp.u('00a2'),id,'partner','Pee' from public.families where name='A';
insert into public.members(user_id,family_id,role,display_name) select pg_temp.u('00a3'),id,'member','Em' from public.families where name='A';
set local role authenticated;
select pg_temp.act('a1');
insert into public.accounts(id,family_id,bank,name,opening) select pg_temp.u('ac01'),pg_temp.fam(),'HDFC','Salary',1000;
insert into public.lenders(id,family_id,kind,name,statement_day,due_day) select pg_temp.u('cc01'),pg_temp.fam(),'card','Card',15,5;
insert into public.bills(family_id,label,amount) select pg_temp.fam(),'Rent',10;
insert into public.income(family_id,user_id,label,amount) select pg_temp.fam(),auth.uid(),'Salary',4000;
insert into public.account_moves(family_id,kind,account_id,amount,income_id) select pg_temp.fam(),'income',pg_temp.u('ac01'),4000,id from public.income;
insert into public.purchases(family_id,amount,category,account_id) select pg_temp.fam(),50,'food',pg_temp.u('ac01');
insert into public.purchases(family_id,amount,category,lender_id) select pg_temp.fam(),60,'food',pg_temp.u('cc01');
insert into public.repayments(family_id,lender_id,amount,due_on,account_id) select pg_temp.fam(),pg_temp.u('cc01'),5,current_date,pg_temp.u('ac01');
select public.create_invite('member');
insert into results(what,ok) values ('only head is told to hand over first', pg_temp.says('select public.delete_account()')='last_head');
select pg_temp.act('a3');
insert into public.purchases(family_id,amount,category) select pg_temp.fam(),40,'fun';
insert into public.requests(family_id,label,amount,category) select pg_temp.fam(),'Shoes',9,'shopping';
insert into results(what,ok) values ('member cannot delete the family', pg_temp.says('select public.delete_family()')='only_head'),
 ('member deletes own account', pg_temp.says('select public.delete_account()')='done');
select pg_temp.act('a2');
insert into results(what,ok) values ('partner cannot delete the family', pg_temp.says('select public.delete_family()')='only_head');
select pg_temp.act('a1');
insert into results(what,ok) values
 ('their purchases and requests are gone', (select count(*)=2 from public.purchases) and (select count(*)=0 from public.requests)),
 ('the bank balance did not move', (select balance=4905 from public.account_balances())),
 ('no name is left on the correction', (select bool_and(label='Spent by someone who left') from public.account_moves where kind='correct'));
reset role;
insert into results(what,ok) values ('their login is gone', not exists(select 1 from auth.users where id=pg_temp.u('00a3')));
set local role authenticated; select pg_temp.act('a1');
insert into results(what,ok) values ('head deletes the family', pg_temp.says('select public.delete_family()')='done');
reset role;
insert into results(what,ok) values
 ('nothing of the family is left', not exists(select 1 from public.families where name='A') and not exists(select 1 from public.accounts where id=pg_temp.u('ac01')) and not exists(select 1 from public.lenders where id=pg_temp.u('cc01'))
   and not exists(select 1 from public.members where user_id in (pg_temp.u('00a1'),pg_temp.u('00a2')))),
 ('people keep their logins', (select count(*)=2 from auth.users where id in (pg_temp.u('00a1'),pg_temp.u('00a2')))),
 ('the other family is untouched', (select count(*)=1 from public.purchases where user_id=pg_temp.u('00b1')));
set local role authenticated; select pg_temp.act('b1');
insert into results(what,ok) values ('someone alone deletes everything', pg_temp.says('select public.delete_account()')='done');
select pg_temp.act('c1');
insert into results(what,ok) values ('works before joining a family', pg_temp.says('select public.delete_account()')='done');
reset role;
insert into results(what,ok) values ('no trace of either', not exists(select 1 from auth.users where id in (pg_temp.u('00b1'),pg_temp.u('00c1'))) and not exists(select 1 from public.families where name='B'));
set local role anon; select set_config('request.jwt.claims','',true);
insert into results(what,ok) values ('signed-out visitors refused', pg_temp.says('select public.delete_account()') like 'permission denied%');
reset role;
select count(*) filter (where ok) as passed, count(*) as checks, string_agg(what, '; ') filter (where ok is not true) as failed from results;
rollback;
