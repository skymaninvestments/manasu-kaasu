-- 22 checks. Run after migration 0007. Everything is rolled back at the end.
begin;
create temp table results (n serial, what text, ok boolean) on commit drop;
grant all on results to authenticated, anon; grant all on sequence results_n_seq to authenticated, anon;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000'||x)::uuid, x||'@example.test' from unnest(array['a1','a2','a3','b1']) x;
create function pg_temp.act(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000'||u,'role','authenticated')::text, true) $$;
create function pg_temp.says(q text) returns text language plpgsql as $$ begin execute q; return 'done'; exception when others then return sqlerrm; end $$;
create function pg_temp.u(x text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000'||x)::uuid $$;
create function pg_temp.fam() returns uuid language sql as $$ select id from public.families $$;
set local role authenticated;
select pg_temp.act('b1'); select public.create_family('B','Bee');
select pg_temp.act('a1'); select public.create_family('A','Aye');
reset role;
insert into public.members(user_id,family_id,role,display_name) select pg_temp.u('00a2'),family_id,'partner','Pee' from public.members where user_id=pg_temp.u('00a1');
insert into public.members(user_id,family_id,role,display_name) select pg_temp.u('00a3'),family_id,'member','Em' from public.members where user_id=pg_temp.u('00a1');
set local role authenticated;
select pg_temp.act('a1');
insert into public.accounts(id,family_id,bank,name,opening) select pg_temp.u('ac01'),pg_temp.fam(),'HDFC','Salary',1000;
insert into public.lenders(id,family_id,kind,name,statement_day,due_day) select pg_temp.u('cc01'),pg_temp.fam(),'card','Card',15,5;
insert into public.subscriptions(id,family_id,name,amount,every,first_on,used_by,account_id) select pg_temp.u('5b01'),pg_temp.fam(),'Netflix',649,'month',current_date,'Kavin',pg_temp.u('ac01');
insert into results(what,ok) values
 ('a card number is refused as a name', pg_temp.says('insert into public.subscriptions(family_id,name,amount,every,first_on) select pg_temp.fam(),''4111 1111 1111 1111'',5,''month'',current_date') like '%check%'),
 ('zero is refused', pg_temp.says('insert into public.subscriptions(family_id,name,amount,every,first_on) select pg_temp.fam(),''X'',0,''month'',current_date') like '%check%'),
 ('card and account together are refused', pg_temp.says('update public.subscriptions set lender_id=pg_temp.u(''cc01'')') like '%check%'),
 ('head cannot add to another family', pg_temp.says('insert into public.subscriptions(family_id,name,amount,every,first_on) values (gen_random_uuid(),''X'',5,''month'',current_date)') like '%security%');
select pg_temp.act('a2');
insert into public.subscriptions(id,family_id,name,amount,every,first_on,lender_id) select pg_temp.u('5b02'),pg_temp.fam(),'Prime',1499,'year',current_date,pg_temp.u('cc01');
insert into results(what,ok) values ('partner sees both', (select count(*)=2 from public.subscriptions));
insert into results(what,ok) values ('partner settles the card one', pg_temp.says('select public.settle_subscription(pg_temp.u(''5b02''),current_date,gen_random_uuid())')='done');
select pg_temp.act('a1');
insert into results(what,ok) values ('head settles', pg_temp.says('select public.settle_subscription(pg_temp.u(''5b01''),current_date,gen_random_uuid())')='done');
select pg_temp.act('a2');
insert into results(what,ok) values ('a second phone settles the same one', pg_temp.says('select public.settle_subscription(pg_temp.u(''5b01''),current_date,gen_random_uuid())')='done');
insert into results(what,ok) values
 ('it was added once', (select count(*)=1 from public.purchases where label='Netflix' and amount=649 and category='fun')),
 ('the balance went down once', (select balance=351 from public.account_balances())),
 ('the card one is on the card', (select count(*)=1 from public.purchases where lender_id=pg_temp.u('cc01') and amount=1499)),
 ('answering without spending adds nothing', pg_temp.says('select public.settle_subscription(pg_temp.u(''5b01''),current_date+31,null)')='done' and (select count(*)=2 from public.purchases)),
 ('a removed one says so', pg_temp.says('select public.settle_subscription(pg_temp.u(''9999''),current_date,null)')='gone');
select pg_temp.act('a3');
insert into results(what,ok) values
 ('member sees none', (select count(*)=0 from public.subscriptions)),
 ('member cannot add', pg_temp.says('insert into public.subscriptions(family_id,name,amount,every,first_on) select pg_temp.fam(),''X'',5,''month'',current_date') like '%security%'),
 ('member cannot settle', pg_temp.says('select public.settle_subscription(pg_temp.u(''5b01''),current_date+62,gen_random_uuid())')='gone');
select pg_temp.act('b1');
insert into results(what,ok) values ('another family sees none', (select count(*)=0 from public.subscriptions));
select pg_temp.act('a1');
insert into public.accounts(id,family_id,bank,name,opening) select pg_temp.u('ac02'),pg_temp.fam(),'SBI','House',5;
update public.subscriptions set account_id=pg_temp.u('ac02') where id=pg_temp.u('5b01');
delete from public.accounts where id=pg_temp.u('ac02');
insert into results(what,ok) values ('removing an unused account keeps the subscription', (select account_id is null from public.subscriptions where id=pg_temp.u('5b01')));
set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true);
insert into results(what,ok) values ('visitor sees nothing', pg_temp.says('select * from public.subscriptions') like 'permission denied%'), ('visitor cannot settle', pg_temp.says('select public.settle_subscription(pg_temp.u(''5b01''),current_date,null)') like 'permission denied%');
set local role authenticated; select pg_temp.act('a1');
insert into results(what,ok) values ('the family can still be deleted', pg_temp.says('select public.delete_family()')='done');
reset role;
insert into results(what,ok) values ('and its subscriptions go too', not exists(select 1 from public.subscriptions));
create temp table summary as select count(*) filter (where ok) as passed, count(*) as checks, string_agg(what, '; ') filter (where ok is not true) as failed from results;
select * from summary;
rollback;
