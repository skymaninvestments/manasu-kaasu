-- 45 checks. Everything is rolled back at the end.
begin;
create temp table results (n serial, what text, ok boolean) on commit drop;
grant all on results to authenticated, anon; grant all on sequence results_n_seq to authenticated, anon;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000'||x)::uuid, x||'@example.test' from unnest(array['a1','a2','a3','b1']) x;
create function pg_temp.act(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000'||u,'role','authenticated')::text, true) $$;
create function pg_temp.denied(q text) returns boolean language plpgsql as $$
declare c int; begin execute q; get diagnostics c = row_count; return c = 0; exception when insufficient_privilege or check_violation or unique_violation or raise_exception or foreign_key_violation then return true; end $$;
create function pg_temp.fam() returns uuid language sql as $$ select id from public.families $$;
create function pg_temp.d() returns date language sql as $$ select (now() at time zone 'Asia/Kolkata')::date $$;
create function pg_temp.u(x text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000'||x)::uuid $$;
create function pg_temp.lend(cols text, vals text) returns text language sql as $$ select format('insert into public.lenders(family_id,%s) select pg_temp.fam(),%s', cols, vals) $$;
set local role authenticated;
select pg_temp.act('b1'); select public.create_family('B','Bee');
insert into public.lenders(id,family_id,kind,name,statement_day,due_day) select pg_temp.u('bc01'),pg_temp.fam(),'card','B card',1,20;
select pg_temp.act('a1'); select public.create_family('A','Aye');
reset role;
insert into public.members(user_id,family_id,role,display_name) select '00000000-0000-0000-0000-0000000000a2',id,'partner','Pee' from public.families where name='A';
insert into public.members(user_id,family_id,role,display_name) select '00000000-0000-0000-0000-0000000000a3',id,'member','Em' from public.families where name='A';
select set_config('app.a',(select id::text from public.families where name='A'),true), set_config('app.before',(select changed_at::text from public.families where name='A'),true);
set local role authenticated;
select pg_temp.act('a1');
select public.add_money(
 jsonb_build_array(jsonb_build_object('id',pg_temp.u('ac01'),'kind','card','name',' My card ','statement_day',15,'due_day',5),
  jsonb_build_object('id',pg_temp.u('a101'),'kind','loan','name','Loan','owed',6000,'emi',500,'due_on',pg_temp.d()+40)),
 jsonb_build_array(jsonb_build_object('id',pg_temp.u('af01'),'source','card','amount',1000,'lender_id',pg_temp.u('ac01')),
  jsonb_build_object('id',pg_temp.u('af02'),'source','loan','amount',6000,'lender_id',pg_temp.u('a101')),
  jsonb_build_object('id',pg_temp.u('af03'),'source','cash','amount',300,'into_purse',true),
  jsonb_build_object('id',pg_temp.u('af04'),'source','past_savings','taken_from','gold','amount',50)));
insert into results(what,ok) values
 ('head saves sources and lenders together',(select count(*)=4 from public.top_ups) and (select count(*)=2 from public.lenders)),
 ('card name is trimmed',(select name='My card' from public.lenders where kind='card')),
 ('money belongs to this month',(select bool_and(month=date_trunc('month',pg_temp.d())::date) from public.top_ups)),
 ('sending the same money again saves nothing twice',pg_temp.denied(format('select public.add_money(''[]'',%L)',jsonb_build_array(jsonb_build_object('id',pg_temp.u('af03'),'source','cash','amount',300))))),
 ('a bad source saves no lender either',pg_temp.denied(format('select public.add_money(%L,%L)',jsonb_build_array(jsonb_build_object('id',pg_temp.u('a102'),'kind','person','name','X','owed',5,'due_on',pg_temp.d())),jsonb_build_array(jsonb_build_object('id',pg_temp.u('af09'),'source','person','amount',-5,'lender_id',pg_temp.u('a102')))))),
 ('and the lender is really not there',(select count(*)=2 from public.lenders)),
 ('card needs its dates',pg_temp.denied(pg_temp.lend('kind,name','''card'',''x'''))),
 ('loan needs an EMI',pg_temp.denied(pg_temp.lend('kind,name,due_on','''loan'',''x'',current_date'))),
 ('person needs a date',pg_temp.denied(pg_temp.lend('kind,name,owed','''person'',''x'',5'))),
 ('a card number is refused as a name',pg_temp.denied(pg_temp.lend('kind,name,statement_day,due_day','''card'',''4111 1111 1111 1111'',1,2'))),
 ('no statement on day 32',pg_temp.denied(pg_temp.lend('kind,name,statement_day,due_day','''card'',''x'',32,2'))),
 ('card planned spending cannot fill the purse',pg_temp.denied(format('insert into public.top_ups(family_id,source,amount,lender_id,into_purse) select pg_temp.fam(),''card'',5,%L,true',pg_temp.u('ac01')))),
 ('borrowed money needs a lender',pg_temp.denied('insert into public.top_ups(family_id,source,amount) select pg_temp.fam(),''loan'',5')),
 ('cannot use another family''s lender',pg_temp.denied(format('insert into public.top_ups(family_id,source,amount,lender_id) select pg_temp.fam(),''card'',5,%L',pg_temp.u('bc01')))),
 ('cannot add to another family',pg_temp.denied(format('insert into public.top_ups(family_id,source,amount) select family_id,''cash'',5 from (select %L::uuid family_id) x','11111111-1111-1111-1111-111111111111')));
insert into public.purchases(id,family_id,label,amount,category,lender_id) select pg_temp.u('ae01'),pg_temp.fam(),'Shoes',700,'shopping',pg_temp.u('ac01');
insert into public.repayments(family_id,lender_id,amount,due_on,from_purse) select pg_temp.fam(),pg_temp.u('ac01'),200,pg_temp.d()+40,200;
insert into results(what,ok) values
 ('a loan is not a card',pg_temp.denied(format('insert into public.purchases(family_id,amount,category,lender_id) select pg_temp.fam(),1,''fun'',%L',pg_temp.u('a101')))),
 ('another family''s card is refused',pg_temp.denied(format('insert into public.purchases(family_id,amount,category,lender_id) select pg_temp.fam(),1,''fun'',%L',pg_temp.u('bc01')))),
 ('a card with purchases cannot be removed',pg_temp.denied('delete from public.lenders where kind=''card''')),
 ('purse part cannot be more than the payment',pg_temp.denied(format('insert into public.repayments(family_id,lender_id,amount,due_on,from_purse) select pg_temp.fam(),%L,5,current_date,6',pg_temp.u('ac01')))),
 ('month cash is right',(select (card_planned,card_spent,from_purse,added)=(1000,700,200,300) from public.month_cash(pg_temp.d()))),
 ('other months are empty',(select (card_planned,card_spent,from_purse,added)=(0,0,0,0) from public.month_cash((pg_temp.d()+interval '2 months')::date)));
-- partner
select pg_temp.act('a2');
insert into public.purchases(family_id,label,amount,category,lender_id) select pg_temp.fam(),'Petrol',100,'transport',pg_temp.u('ac01');
insert into results(what,ok) values
 ('partner sees lenders, sources and repayments',(select count(*)=2 from public.lenders) and (select count(*)=4 from public.top_ups) and (select count(*)=1 from public.repayments)),
 ('partner can buy with the card',(select count(*)=2 from public.purchases where lender_id is not null)),
 ('partner cannot add sources',pg_temp.denied('insert into public.top_ups(family_id,source,amount) select pg_temp.fam(),''cash'',5')),
 ('partner cannot add money through the function',pg_temp.denied(format('select public.add_money(''[]'',%L)',jsonb_build_array(jsonb_build_object('id',pg_temp.u('af0a'),'source','cash','amount',5))))),
 ('partner cannot change a lender',pg_temp.denied('update public.lenders set finished=true')),
 ('partner cannot remove a repayment',pg_temp.denied('delete from public.repayments'));
-- member
select pg_temp.act('a3');
insert into public.purchases(id,family_id,label,amount,category) select pg_temp.u('ae03'),pg_temp.fam(),'Bus',20,'transport';
insert into results(what,ok) values
 ('member sees no lenders',(select count(*)=0 from public.lenders)),
 ('member sees no sources',(select count(*)=0 from public.top_ups)),
 ('member sees no repayments',(select count(*)=0 from public.repayments)),
 ('member gets the purse totals',(select (card_planned,card_spent,from_purse,added)=(1000,800,200,300) from public.month_cash(pg_temp.d()))),
 ('member cannot buy with a card',pg_temp.denied(format('insert into public.purchases(family_id,amount,category,lender_id) select pg_temp.fam(),1,''fun'',%L',pg_temp.u('ac01')))),
 ('member cannot move a purchase to a card',pg_temp.denied(format('update public.purchases set lender_id=%L',pg_temp.u('ac01')))),
 ('member cannot add sources',pg_temp.denied('insert into public.top_ups(family_id,source,amount) select pg_temp.fam(),''cash'',5'));
-- head moves the member's purchase to the card, and the member can still fix its name but not the card
select pg_temp.act('a1'); update public.purchases set lender_id=pg_temp.u('ac01') where id=pg_temp.u('ae03');
select pg_temp.act('a3');
insert into results(what,ok) values
 ('member can still rename it',not pg_temp.denied('update public.purchases set label=''Bus pass''')),
 ('member cannot take it off the card',pg_temp.denied('update public.purchases set lender_id=null'));
select pg_temp.act('b1');
insert into results(what,ok) values
 ('other family sees only its own',(select count(*)=1 from public.lenders) and (select count(*)=0 from public.top_ups) and (select count(*)=0 from public.repayments)),
 ('other family''s totals are empty',(select (card_planned,card_spent,from_purse,added)=(0,0,0,0) from public.month_cash(pg_temp.d())));
select pg_temp.act('a1'); delete from public.lenders where kind='loan';
insert into results(what,ok) values ('removing a loan removes its money',(select count(*)=3 from public.top_ups));
set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true);
insert into results(what,ok) values
 ('visitor sees no lenders',pg_temp.denied('select * from public.lenders')),
 ('visitor sees no sources',pg_temp.denied('select * from public.top_ups')),
 ('visitor gets no totals',pg_temp.denied('select * from public.month_cash(current_date)')),
 ('visitor cannot add money',pg_temp.denied('select public.add_money(''[]'',''[]'')'));
reset role;
insert into results(what,ok) values ('changes send the live signal',(select changed_at > current_setting('app.before')::timestamptz from public.families where name='A'));
delete from public.families where id=current_setting('app.a')::uuid;
insert into results(what,ok) values ('a whole family can still be deleted',(select count(*)=0 from public.lenders where family_id=current_setting('app.a')::uuid));
create temp table keep as select count(*) filter (where ok) as passed, count(*) as total, string_agg(what,'; ') filter (where ok is not true) as failed from results;
select * from keep;
rollback;
