-- 46 checks. Everything is rolled back at the end.
begin;
create temp table results (n serial, what text, ok boolean) on commit drop;
create temp table codes (k text, code text) on commit drop;
grant all on results, codes to authenticated, anon; grant all on sequence results_n_seq to authenticated, anon;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000'||x)::uuid, x||'@example.test' from unnest(array['a1','a2','a3','a4','b1']) x;
create function pg_temp.act(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000'||u,'role','authenticated')::text, true) $$;
create function pg_temp.denied(q text) returns boolean language plpgsql as $$
declare c int; begin execute q; get diagnostics c = row_count; return c = 0; exception when insufficient_privilege or check_violation or unique_violation or raise_exception then return true; end $$;
create function pg_temp.fam() returns uuid language sql as $$ select id from public.families $$;
create function pg_temp.d() returns date language sql as $$ select (now() at time zone 'Asia/Kolkata')::date $$;
set local role authenticated;
select pg_temp.act('b1'); select public.create_family('B','Bee');
insert into public.requests(id,family_id,amount,category) select '00000000-0000-0000-0000-00000000bb01',pg_temp.fam(),99,'fun';
select pg_temp.act('a1'); select public.create_family('A','Aye');
insert into codes select 'p', public.create_invite('partner'); insert into codes select 'm', public.create_invite('member'); insert into codes select 'old', public.create_invite('member');
insert into results(what,ok) values
 ('codes are 8 clear letters or digits',(select bool_and(code ~ '^[A-HJKMNP-Z2-9]{8}$') from codes)),
 ('cannot invite another head',pg_temp.denied('select public.create_invite(''head'')')),
 ('head already in a family cannot join again',pg_temp.denied(format('select public.join_family(%L,''x'')',(select code from codes where k='m'))));
reset role; update public.invites set expires_at = now() - interval '1 second' where code=(select code from codes where k='old');
select set_config('app.before',(select changed_at::text from public.families where name='A'),true);
set local role authenticated;
select pg_temp.act('a2');
insert into results(what,ok) values
 ('wrong code refused',pg_temp.denied('select public.join_family(''WRONG222'',''x'')')),
 ('expired code refused',pg_temp.denied(format('select public.join_family(%L,''x'')',(select code from codes where k='old'))));
select public.join_family(lower((select code from codes where k='p')),'Partner');
select pg_temp.act('a3'); select public.join_family(' '||(select code from codes where k='m')||' ','Member');
select pg_temp.act('a4');
insert into results(what,ok) values
 ('used code refused',pg_temp.denied(format('select public.join_family(%L,''x'')',(select code from codes where k='p')))),
 ('person with no family sees nothing',(select count(*)=0 from public.requests) and (select count(*)=0 from public.families) and (select count(*)=0 from public.invites));
-- member
select pg_temp.act('a3');
insert into public.requests(id,family_id,label,said,amount,category) select '00000000-0000-0000-0000-00000000aa01',pg_temp.fam(),'Shoes','Shoe venum',2000,'shopping';
insert into results(what,ok) values
 ('joined with the invited role',(select role='member' from public.members where user_id=auth.uid())),
 ('member cannot see invites',(select count(*)=0 from public.invites)),
 ('member cannot invite',pg_temp.denied('select public.create_invite(''partner'')')),
 ('member cannot accept own request',pg_temp.denied('select public.decide_request(''00000000-0000-0000-0000-00000000aa01'',''accepted'')')),
 ('member cannot edit a request into accepted',pg_temp.denied('update public.requests set status=''accepted'',decided_on=current_date')),
 ('member cannot send an accepted request',pg_temp.denied('insert into public.requests(family_id,amount,category,status,decided_on) select pg_temp.fam(),1,''fun'',''accepted'',current_date')),
 ('member cannot ask for someone else',pg_temp.denied('insert into public.requests(family_id,amount,category,for_name) select pg_temp.fam(),1,''fun'',''Son''')),
 ('member cannot promote self',pg_temp.denied('select public.set_role(auth.uid(),''head'')')),
 ('member cannot remove people',pg_temp.denied('select public.remove_member(''00000000-0000-0000-0000-0000000000a2'')'));
-- partner
select pg_temp.act('a2');
insert into public.requests(id,family_id,label,amount,category,for_name) select '00000000-0000-0000-0000-00000000aa02',pg_temp.fam(),'Trip',1500,'bills_other','Son';
insert into public.income(family_id,user_id,label,amount) select pg_temp.fam(),auth.uid(),'Salary',20000;
insert into results(what,ok) values
 ('partner sees all requests',(select count(*)=2 from public.requests)),
 ('partner cannot decide',pg_temp.denied('select public.decide_request(''00000000-0000-0000-0000-00000000aa01'',''accepted'')')),
 ('partner adds own income',(select count(*)=1 from public.income)),
 ('partner cannot delete member''s request',pg_temp.denied('delete from public.requests where id=''00000000-0000-0000-0000-00000000aa01'''));
-- member sees only own
select pg_temp.act('a3');
insert into results(what,ok) values ('member sees only own requests',(select count(*)=1 from public.requests)),('member still sees no income',(select count(*)=0 from public.income));
-- head decides
select pg_temp.act('a1');
select public.decide_request('00000000-0000-0000-0000-00000000aa01','accepted'); select public.decide_request('00000000-0000-0000-0000-00000000aa02','rejected');
insert into results(what,ok) values
 ('only accepted requests add to a basket',(select count(*)=1 and sum(total)=2000 from public.month_accepted(pg_temp.d()))),
 ('accepted request does not carry into next month',(select count(*)=0 from public.month_accepted((pg_temp.d() + interval '1 month')::date))),
 ('standing basket amount is unchanged',(select budget=0 from public.baskets where category='shopping')),
 ('head cannot decide for another family',pg_temp.denied('select public.decide_request(''00000000-0000-0000-0000-00000000bb01'',''accepted'')')),
 ('nonsense decision refused',pg_temp.denied('select public.decide_request(''00000000-0000-0000-0000-00000000aa01'',''maybe'')')),
 ('last head cannot step down',pg_temp.denied('select public.set_role(auth.uid(),''member'')')),
 ('head cannot remove self',pg_temp.denied('select public.remove_member(auth.uid())')),
 ('head cannot remove another family''s person',pg_temp.denied('select public.remove_member(''00000000-0000-0000-0000-0000000000b1'')'));
select pg_temp.act('a3');
insert into results(what,ok) values
 ('member sees the decision',(select status='accepted' from public.requests)),
 ('member sees the bigger basket',(select total=2000 from public.month_accepted(pg_temp.d()))),
 ('answered request cannot be taken back',pg_temp.denied('delete from public.requests'));
select pg_temp.act('a1'); select public.decide_request('00000000-0000-0000-0000-00000000aa01','waiting');
insert into results(what,ok) values ('undo takes the money out again',(select count(*)=0 from public.month_accepted(pg_temp.d())));
select public.set_role('00000000-0000-0000-0000-0000000000a2','head'); select public.set_role('00000000-0000-0000-0000-0000000000a1','partner');
insert into results(what,ok) values ('can hand over to a second head',(select role='partner' from public.members where user_id=auth.uid())),('old head can no longer decide',pg_temp.denied('select public.decide_request(''00000000-0000-0000-0000-00000000aa01'',''accepted'')'));
select pg_temp.act('a2'); select public.remove_member('00000000-0000-0000-0000-0000000000a3');
insert into results(what,ok) values ('removed person''s requests go too',(select count(*)=1 from public.requests));
select pg_temp.act('a3'); insert into results(what,ok) values ('removed person sees nothing',(select count(*)=0 from public.families) and (select count(*)=0 from public.requests));
select pg_temp.act('b1'); insert into results(what,ok) values ('other family sees only its own request',(select count(*)=1 and sum(amount)=99 from public.requests)),('other family has no extra money',(select count(*)=0 from public.month_accepted(pg_temp.d())));
set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true);
insert into results(what,ok) values
 ('signed-out visitor cannot join',pg_temp.denied(format('select public.join_family(%L,''x'')','WRONG222'))),
 ('signed-out visitor sees no requests',pg_temp.denied('select * from public.requests')),
 ('signed-out visitor sees no invites',pg_temp.denied('select * from public.invites'));
reset role;
insert into results(what,ok) values
 ('every change sends the live signal',(select changed_at > current_setting('app.before')::timestamptz from public.families where name='A')),
 ('live updates share only the families table',(select array_agg(tablename::text)=array['families'] from pg_publication_tables where pubname='supabase_realtime'));
delete from auth.users where id='00000000-0000-0000-0000-0000000000a2';
insert into results(what,ok) values ('deleting an account works',(select count(*)=0 from public.members where user_id='00000000-0000-0000-0000-0000000000a2'));
create temp table keep as select count(*) filter (where ok) as passed, count(*) as total, string_agg(what,'; ') filter (where ok is not true) as failed from results;
select * from keep;
rollback;
