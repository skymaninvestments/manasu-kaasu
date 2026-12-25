-- 33 checks. Everything is rolled back at the end.
begin;
create temp table results (n serial, what text, ok boolean) on commit drop;
grant all on results to authenticated, anon; grant all on sequence results_n_seq to authenticated, anon;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000'||x)::uuid, x||'@example.test' from unnest(array['a1','a2','a3','b1']) x;
create function pg_temp.act(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000'||u,'role','authenticated')::text, true) $$;
create function pg_temp.denied(q text) returns boolean language plpgsql as $$
declare c int; begin execute q; get diagnostics c = row_count; return c = 0; exception when insufficient_privilege or check_violation or unique_violation or raise_exception or foreign_key_violation then return true; end $$;
create function pg_temp.fam() returns uuid language sql as $$ select id from public.families $$;
create function pg_temp.u(x text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000'||x)::uuid $$;
create function pg_temp.bal(x text) returns numeric language sql as $$ select balance from public.account_balances() where id = pg_temp.u(x) $$;
create function pg_temp.mv(cols text, vals text) returns text language sql as $$ select format('insert into public.account_moves(family_id,%s) select pg_temp.fam(),%s', cols, vals) $$;
set local role authenticated;
select pg_temp.act('b1'); select public.create_family('B','Bee');
insert into public.accounts(id,family_id,bank,name,opening) select pg_temp.u('bc01'),pg_temp.fam(),'B bank','B',77;
select pg_temp.act('a1'); select public.create_family('A','Aye');
reset role;
insert into public.members(user_id,family_id,role,display_name) select pg_temp.u('00a2'),id,'partner','Pee' from public.families where name='A';
insert into public.members(user_id,family_id,role,display_name) select pg_temp.u('00a3'),id,'member','Em' from public.families where name='A';
update public.members set user_id=user_id;
select set_config('app.a',(select id::text from public.families where name='A'),true), set_config('app.before',(select changed_at::text from public.families where name='A'),true);
set local role authenticated;
select pg_temp.act('a1');
insert into public.accounts(id,family_id,bank,name,opening) select pg_temp.u('ac01'),pg_temp.fam(),'HDFC','Salary',10000;
insert into public.accounts(id,family_id,bank,name,opening) select pg_temp.u('ac02'),pg_temp.fam(),'SBI','House',500;
insert into public.lenders(id,family_id,kind,name,statement_day,due_day) select pg_temp.u('cc01'),pg_temp.fam(),'card','Card',15,5;
insert into public.income(family_id,user_id,label,amount) select pg_temp.fam(),auth.uid(),'Salary',4000;
insert into public.account_moves(family_id,kind,account_id,amount,income_id) select pg_temp.fam(),'income',pg_temp.u('ac01'),4000,id from public.income;
insert into public.account_moves(family_id,kind,account_id,to_account_id,amount) select pg_temp.fam(),'transfer',pg_temp.u('ac01'),pg_temp.u('ac02'),1500;
insert into public.account_moves(family_id,kind,account_id,amount,label) select pg_temp.fam(),'out',pg_temp.u('ac02'),100,'ATM';
insert into public.purchases(id,family_id,amount,category,account_id) select pg_temp.u('ae01'),pg_temp.fam(),250.50,'food',pg_temp.u('ac01');
insert into public.purchases(family_id,amount,category,account_id,spent_on) select pg_temp.fam(),999,'food',pg_temp.u('ac01'),(now() at time zone 'Asia/Kolkata')::date-1;
insert into public.purchases(family_id,amount,category) select pg_temp.fam(),60,'food';
insert into public.repayments(family_id,lender_id,amount,due_on,account_id) select pg_temp.fam(),pg_temp.u('cc01'),300,current_date,pg_temp.u('ac01');
insert into results(what,ok) values
 ('balance adds and takes off',pg_temp.bal('ac01')=11949.50),
 ('transfer arrives in the other account',pg_temp.bal('ac02')=1900),
 ('income is received once a month',pg_temp.denied('insert into public.account_moves(family_id,kind,account_id,amount,income_id) select pg_temp.fam(),''income'',pg_temp.u(''ac01''),4000,id from public.income')),
 ('account number refused as a name',pg_temp.denied('insert into public.accounts(family_id,bank,name) select pg_temp.fam(),''SBI'',''5010 0234 5678''')),
 ('cannot pay by card and account together',pg_temp.denied('insert into public.purchases(family_id,amount,category,account_id,lender_id) select pg_temp.fam(),1,''fun'',pg_temp.u(''ac01''),pg_temp.u(''cc01'')')),
 ('another family''s account refused for a purchase',pg_temp.denied('insert into public.purchases(family_id,amount,category,account_id) select pg_temp.fam(),1,''fun'',pg_temp.u(''bc01'')')),
 ('another family''s account refused for a transfer',pg_temp.denied(pg_temp.mv('kind,account_id,to_account_id,amount','''transfer'',pg_temp.u(''ac01''),pg_temp.u(''bc01''),5'))),
 ('no transfer to itself',pg_temp.denied(pg_temp.mv('kind,account_id,to_account_id,amount','''transfer'',pg_temp.u(''ac01''),pg_temp.u(''ac01''),5'))),
 ('no transfer to nowhere',pg_temp.denied(pg_temp.mv('kind,account_id,amount','''transfer'',pg_temp.u(''ac01''),5'))),
 ('no negative money in',pg_temp.denied(pg_temp.mv('kind,account_id,amount','''in'',pg_temp.u(''ac01''),-5'))),
 ('opening balance cannot be rewritten',pg_temp.denied('update public.accounts set opening=1')),
 ('used account cannot be removed',pg_temp.denied('delete from public.accounts where name=''House''')),
 ('unknown account cannot be corrected',pg_temp.denied('select public.correct_balance(pg_temp.u(''bc01''),5)'));
select public.correct_balance(pg_temp.u('ac02'),-20);
insert into results(what,ok) values ('correcting sets the balance',pg_temp.bal('ac02')=-20 and (select amount=-1920 from public.account_moves where kind='correct'));
-- partner
select pg_temp.act('a2');
insert into public.accounts(id,family_id,bank,name,opening) select pg_temp.u('ac03'),pg_temp.fam(),'ICICI','Pee own',5;
insert into results(what,ok) values
 ('partner sees and adds accounts',(select count(*)=3 from public.accounts)),
 ('unused account can be removed',not pg_temp.denied('delete from public.accounts where name=''Pee own'''));
-- member: goes to the main account, chosen by the database
select pg_temp.act('a3');
insert into public.purchases(id,family_id,amount,category,account_id) select pg_temp.u('ae03'),pg_temp.fam(),40,'transport',null;
insert into results(what,ok) values
 ('member sees no accounts',(select count(*)=0 from public.accounts)),
 ('member sees no moves',(select count(*)=0 from public.account_moves)),
 ('member sees no balances',(select count(*)=0 from public.account_balances())),
 ('member cannot correct a balance',pg_temp.denied('select public.correct_balance(pg_temp.u(''ac01''),5)')),
 ('member cannot add an account',pg_temp.denied('insert into public.accounts(family_id,bank,name) select pg_temp.fam(),''X'',''X''')),
 ('member can edit the amount',not pg_temp.denied('update public.purchases set amount=50, account_id=null'));
select pg_temp.act('a1');
insert into results(what,ok) values ('member''s purchase came out of the main account, and stays there',pg_temp.bal('ac01')=11899.50);
update public.accounts set main_since=now() where name='House';
select pg_temp.act('a3'); insert into public.purchases(family_id,amount,category) select pg_temp.fam(),30,'fun';
select pg_temp.act('a1');
insert into results(what,ok) values ('a new main account is used',pg_temp.bal('ac02')=-50);
update public.accounts set closed=true where name='House';
select pg_temp.act('a3'); insert into public.purchases(family_id,amount,category) select pg_temp.fam(),10,'fun';
select pg_temp.act('a1');
insert into results(what,ok) values ('a closed account is not used',pg_temp.bal('ac02')=-50 and pg_temp.bal('ac01')=11889.50);
select public.remove_member(pg_temp.u('00a3'));
insert into results(what,ok) values ('balances stay when someone leaves',pg_temp.bal('ac02')=-50 and pg_temp.bal('ac01')=11889.50);
delete from public.income;
insert into results(what,ok) values ('removing an income line keeps the money received',pg_temp.bal('ac01')=11889.50);
select pg_temp.act('b1');
insert into results(what,ok) values ('other family sees only its own',(select count(*)=1 from public.accounts) and (select sum(balance)=77 from public.account_balances()) and (select count(*)=0 from public.account_moves));
set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true);
insert into results(what,ok) values
 ('visitor sees no accounts',pg_temp.denied('select * from public.accounts')),('visitor sees no balances',pg_temp.denied('select * from public.account_balances()')),('visitor cannot correct',pg_temp.denied('select public.correct_balance(pg_temp.u(''ac01''),5)'));
reset role;
insert into results(what,ok) values ('changes send the live signal',(select changed_at > current_setting('app.before')::timestamptz from public.families where name='A'));
delete from public.families where id=current_setting('app.a')::uuid;
insert into results(what,ok) values ('a whole family can still be deleted',(select count(*)=0 from public.accounts where family_id=current_setting('app.a')::uuid));
create temp table keep as select count(*) filter (where ok) as passed, count(*) as total, string_agg(what,'; ') filter (where ok is not true) as failed from results;
select * from keep;
rollback;
