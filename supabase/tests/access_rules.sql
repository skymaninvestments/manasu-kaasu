-- Two made-up families check who can see and change what. Everything is rolled back at the end.
-- Run it in the Supabase SQL editor. It should report 35 passed out of 35.
begin;
create temp table results (n serial, what text, ok boolean) on commit drop;
grant all on results to authenticated, anon; grant all on sequence results_n_seq to authenticated, anon;
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-0000000000a1','a-head@example.test'),('00000000-0000-0000-0000-0000000000a2','a-partner@example.test'),
 ('00000000-0000-0000-0000-0000000000a3','a-member@example.test'),('00000000-0000-0000-0000-0000000000b1','b-head@example.test');
create function pg_temp.act(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true) $$;
create function pg_temp.denied(q text) returns boolean language plpgsql as $$
declare c int; begin execute q; get diagnostics c = row_count; return c = 0; exception when insufficient_privilege or check_violation or unique_violation or raise_exception then return true; end $$;
create function pg_temp.fam() returns uuid language sql as $$ select id from public.families $$;

set local role authenticated;
select pg_temp.act('00000000-0000-0000-0000-0000000000b1'); select public.create_family('B','Bee');
insert into public.income(family_id,user_id,label,amount) select pg_temp.fam(),'00000000-0000-0000-0000-0000000000b1','Salary',999;
insert into public.purchases(family_id,amount,category) select pg_temp.fam(),77,'food';
select pg_temp.act('00000000-0000-0000-0000-0000000000a1'); select public.create_family('A','Aye');
insert into results(what,ok) select 'second family refused', pg_temp.denied('select public.create_family(''X'',''Y'')');
reset role;
insert into public.members(user_id,family_id,role,display_name) select v.u::uuid, m.family_id, v.r, v.r from public.members m, (values ('00000000-0000-0000-0000-0000000000a2','partner'),('00000000-0000-0000-0000-0000000000a3','member')) v(u,r) where m.user_id='00000000-0000-0000-0000-0000000000a1';
set local role authenticated;
-- head
insert into public.income(family_id,user_id,label,amount) select pg_temp.fam(),'00000000-0000-0000-0000-0000000000a1','Salary',40000;
insert into public.income(family_id,user_id,label,amount) select pg_temp.fam(),'00000000-0000-0000-0000-0000000000a2','Salary',20000;
insert into public.bills(family_id,label,amount) select pg_temp.fam(),'Rent',18000 union all select pg_temp.fam(),'EMI',9000;
update public.baskets set budget=6000 where category='food';
insert into public.purchases(family_id,amount,category) select pg_temp.fam(),450,'food';
insert into public.purchases(family_id,amount,category,bill_id) select pg_temp.fam(),18000,'bills_other',id from public.bills where label='Rent';
insert into results(what,ok) values
 ('bills total becomes the bills budget',(select budget=27000 from public.baskets where category='bills_other')),
 ('head sees both incomes only from own family',(select count(*)=2 and sum(amount)=60000 from public.income)),
 ('head sees one family',(select count(*)=1 from public.families)),
 ('rent cannot be paid twice in a month',pg_temp.denied('insert into public.purchases(family_id,amount,category,bill_id) select pg_temp.fam(),18000,''bills_other'',id from public.bills where label=''Rent''')),
 ('bills budget cannot be typed over',pg_temp.denied('update public.baskets set budget=1 where category=''bills_other''')),
 ('cannot make self another role',pg_temp.denied('update public.members set role=''member''')),
 ('cannot add a member directly',pg_temp.denied('insert into public.members(user_id,family_id,role,display_name) select ''00000000-0000-0000-0000-0000000000b1'',pg_temp.fam(),''member'',''x''')),
 ('cannot buy in someone else''s name',pg_temp.denied('insert into public.purchases(family_id,user_id,amount,category) select pg_temp.fam(),''00000000-0000-0000-0000-0000000000a3'',5,''food''')),
 ('zero or negative purchase refused',pg_temp.denied('insert into public.purchases(family_id,amount,category) select pg_temp.fam(),-5,''food'''));
-- partner
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
insert into results(what,ok) values
 ('partner sees all income',(select count(*)=2 from public.income)),
 ('partner cannot change head''s income',pg_temp.denied('update public.income set amount=1 where user_id=''00000000-0000-0000-0000-0000000000a1''')),
 ('partner can change own income',not pg_temp.denied('update public.income set amount=21000 where user_id=''00000000-0000-0000-0000-0000000000a2''')),
 ('partner cannot change baskets',pg_temp.denied('update public.baskets set budget=1 where category=''food''')),
 ('partner cannot change savings goal',pg_temp.denied('update public.plans set savings_goal=1')),
 ('partner cannot add bills',pg_temp.denied('insert into public.bills(family_id,label,amount) select pg_temp.fam(),''x'',1')),
 ('partner cannot edit head''s purchase',pg_temp.denied('update public.purchases set amount=1'));
-- member
select pg_temp.act('00000000-0000-0000-0000-0000000000a3');
insert into public.purchases(family_id,amount,category) select pg_temp.fam(),60,'food';
insert into results(what,ok) values
 ('member sees no income',(select count(*)=0 from public.income)),
 ('member sees no savings goal',(select count(*)=0 from public.plans)),
 ('member sees no named bills',(select count(*)=0 from public.bills)),
 ('member sees six baskets',(select count(*)=6 from public.baskets)),
 ('member sees only own purchase',(select count(*)=1 and sum(amount)=60 from public.purchases)),
 ('member sees family totals',(select total=510 from public.month_spending((now() at time zone 'Asia/Kolkata')::date) where category='food')),
 ('member cannot add income',pg_temp.denied('insert into public.income(family_id,user_id,label,amount) select pg_temp.fam(),''00000000-0000-0000-0000-0000000000a3'',''x'',1')),
 ('member cannot delete others'' purchases',pg_temp.denied('delete from public.purchases where amount<>60')),
 ('member cannot change baskets',pg_temp.denied('update public.baskets set budget=1'));
-- other family
select pg_temp.act('00000000-0000-0000-0000-0000000000b1');
insert into results(what,ok) values
 ('other family sees only its own income',(select sum(amount)=999 from public.income)),
 ('other family sees only its own purchases',(select sum(amount)=77 from public.purchases)),
 ('other family sees only its own people',(select count(*)=1 from public.members)),
 ('other family totals are separate',(select sum(total)=77 from public.month_spending((now() at time zone 'Asia/Kolkata')::date)));
reset role;
select set_config('app.a', (select family_id::text from public.members where user_id='00000000-0000-0000-0000-0000000000a1'), true);
set local role authenticated;
insert into results(what,ok) values
 ('cannot buy into another family',pg_temp.denied('insert into public.purchases(family_id,amount,category) values (current_setting(''app.a'')::uuid,5,''food'')')),
 ('cannot add income to another family',pg_temp.denied('insert into public.income(family_id,user_id,label,amount) values (current_setting(''app.a'')::uuid,''00000000-0000-0000-0000-0000000000a1'',''x'',5)'));
set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true);
insert into results(what,ok) values
 ('signed-out visitor sees nothing',pg_temp.denied('select * from public.families')),
 ('signed-out visitor cannot create a family',pg_temp.denied('select public.create_family(''X'',''Y'')')),
 ('signed-out visitor cannot read totals',pg_temp.denied('select * from public.month_spending(current_date)'));
reset role;
create temp table keep as select count(*) filter (where ok) as passed, count(*) as total, string_agg(what,'; ') filter (where ok is not true) as failed from results;
select * from keep;
rollback;
