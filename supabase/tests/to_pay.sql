-- 16 checks: who can see and change bills waiting to be paid. Everything is rolled back at the end.
begin;
create temp table results (n serial, what text, ok boolean) on commit drop;
grant all on results to authenticated, anon; grant all on sequence results_n_seq to authenticated, anon;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000'||x)::uuid, x||'@example.test' from unnest(array['a1','a2','a3','b1']) x;
create function pg_temp.act(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000'||u,'role','authenticated')::text, true) $$;
create function pg_temp.denied(q text) returns boolean language plpgsql as $$
declare c int; begin execute q; get diagnostics c = row_count; return c = 0; exception when insufficient_privilege then return true; end $$;
create function pg_temp.fam() returns uuid language sql as $$ select id from public.families $$;
create function pg_temp.d() returns date language sql as $$ select (now() at time zone 'Asia/Kolkata')::date $$;
create function pg_temp.aside() returns numeric language sql as $$ select coalesce(sum(total), 0) from public.month_to_pay(pg_temp.d()) $$;
set local role authenticated;
select pg_temp.act('b1'); select public.create_family('B','Bee');
select set_config('test.b', pg_temp.fam()::text, true);
select pg_temp.act('a1'); select public.create_family('A','Aye');
reset role;
insert into public.members(user_id,family_id,role,display_name) select ('00000000-0000-0000-0000-0000000000'||v.u)::uuid,id,v.r,v.r from public.families, (values ('a2','partner'),('a3','member')) v(u,r) where name='A';
set local role authenticated;
select pg_temp.act('a1');
insert into public.to_pay(id,family_id,label,amount,category,due_on) select '00000000-0000-0000-0000-00000000d001',pg_temp.fam(),'Electricity',2340,'bills_other',pg_temp.d();
insert into public.to_pay(family_id,label,amount,category,due_on) select pg_temp.fam(),'School bus',1200,'transport',(date_trunc('month',pg_temp.d())+interval '1 month')::date;
insert into public.to_pay(family_id,label,amount,category,due_on) select pg_temp.fam(),'Late one',100,'bills_other',(date_trunc('month',pg_temp.d())-interval '3 days')::date;
insert into results(what,ok) values
 ('head sees them',(select count(*)=3 from public.to_pay)),
 ('late and this month count, next month does not',pg_temp.aside()=2440);
select pg_temp.act('a3');
insert into results(what,ok) values
 ('member does not see them',(select count(*)=0 from public.to_pay)),
 ('member gets the total',pg_temp.aside()=2440),
 ('member cannot change one',pg_temp.denied('update public.to_pay set amount = 1')),
 ('member cannot remove one',pg_temp.denied('delete from public.to_pay')),
 ('cannot add to another family',pg_temp.denied('insert into public.to_pay(family_id,label,amount,category,due_on) values (current_setting(''test.b'')::uuid,''x'',5,''fun'',current_date)')),
 ('cannot add as someone else',pg_temp.denied('insert into public.to_pay(family_id,user_id,label,amount,category,due_on) select pg_temp.fam(),''00000000-0000-0000-0000-0000000000a1'',''x'',5,''fun'',current_date'));
insert into public.to_pay(family_id,label,amount,category,due_on) select pg_temp.fam(),'Phone',300,'bills_other',pg_temp.d();
insert into results(what,ok) values ('member sees their own',(select count(*)=1 and min(label)='Phone' from public.to_pay));
select pg_temp.act('a2');
insert into results(what,ok) values ('partner sees all',(select count(*)=4 from public.to_pay));
update public.to_pay set amount = 310 where label = 'Phone';
insert into results(what,ok) values
 ('partner can change one',(select amount=310 from public.to_pay where label='Phone')),
 ('but not whose it is',pg_temp.denied('update public.to_pay set user_id = ''00000000-0000-0000-0000-0000000000a2'''));
insert into public.purchases(id,family_id,label,amount,category) select id,family_id,label,amount,category from public.to_pay where label='Electricity';
insert into results(what,ok) values ('a paid one stops counting at once',pg_temp.aside()=410);
delete from public.to_pay where label='Electricity';
insert into results(what,ok) values ('partner can take off the head''s bill',(select count(*)=3 from public.to_pay));
select pg_temp.act('b1');
insert into results(what,ok) values ('another family sees nothing',pg_temp.aside()=0 and (select count(*)=0 from public.to_pay));
reset role; set local role anon;
insert into results(what,ok) values ('visitors get nothing',pg_temp.denied('select * from public.month_to_pay(current_date)') and pg_temp.denied('select * from public.to_pay'));
reset role;
create temp table keep as select count(*) filter (where ok) as passed, count(*) as total, string_agg(what,'; ') filter (where ok is not true) as failed from results;
select * from keep;
rollback;
