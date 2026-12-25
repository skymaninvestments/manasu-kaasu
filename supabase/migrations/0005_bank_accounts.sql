-- Bank accounts with an opening balance. The balance is worked out, never stored, so it cannot drift.
-- The head and partner run them. Members never see an account or a balance.

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  bank text not null check (char_length(btrim(bank)) between 1 and 40),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  opening numeric(12, 2) not null default 0 check (opening between -100000000 and 100000000),
  opened_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  main_since timestamptz, -- the open account chosen last is the main one; until then, the oldest
  closed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (family_id, id),
  -- a name, never an account number
  check (char_length(regexp_replace(name, '[^0-9]', '', 'g')) < 8 and char_length(regexp_replace(bank, '[^0-9]', '', 'g')) < 8)
);

alter table public.income add unique (family_id, id);

-- Money that moved without being a purchase or a repayment.
create table public.account_moves (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  kind text not null check (kind in ('income', 'in', 'out', 'transfer', 'correct')),
  account_id uuid not null,
  to_account_id uuid,
  amount numeric(12, 2) not null check (amount <> 0 and abs(amount) <= 200000000),
  label text not null default '' check (char_length(label) <= 60),
  income_id uuid,
  moved_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  created_at timestamptz not null default now(),
  check (amount > 0 or kind = 'correct'),
  check ((kind = 'transfer') = (to_account_id is not null)),
  check (to_account_id <> account_id),
  check (income_id is null or kind = 'income'),
  -- an account that was used is closed, not removed, so no other balance changes
  foreign key (family_id, account_id) references public.accounts (family_id, id),
  foreign key (family_id, to_account_id) references public.accounts (family_id, id),
  foreign key (family_id, income_id) references public.income (family_id, id) on delete set null (income_id)
);
create index account_moves_from on public.account_moves (family_id, account_id);
create index account_moves_to on public.account_moves (family_id, to_account_id) where to_account_id is not null;
-- An income can be received only once a month.
create unique index account_moves_income_once on public.account_moves
  (family_id, income_id, (extract(year from moved_on)), (extract(month from moved_on))) where income_id is not null;

alter table public.purchases
  add column account_id uuid,
  add foreign key (family_id, account_id) references public.accounts (family_id, id),
  add constraint purchases_one_way_to_pay check (lender_id is null or account_id is null);
create index purchases_account on public.purchases (family_id, account_id) where account_id is not null;
alter table public.repayments
  add column account_id uuid,
  add foreign key (family_id, account_id) references public.accounts (family_id, id);
create index repayments_account on public.repayments (family_id, account_id) where account_id is not null;
grant insert (account_id), update (account_id) on public.purchases to authenticated;
grant insert (account_id) on public.repayments to authenticated;

-- A Member's purchase comes out of the main account. The database decides, so their phone never needs to know it.
create function private.set_account() returns trigger
  language plpgsql security definer set search_path = '' as
$$
begin
  if private.my_role() is distinct from 'member' then return new; end if;
  if tg_op = 'UPDATE' then new.account_id := old.account_id;
  else
    new.account_id := (select id from public.accounts where family_id = new.family_id and not closed
      order by main_since desc nulls last, created_at, id limit 1);
  end if;
  return new;
end $$;
create trigger set_account before insert or update on public.purchases for each row execute function private.set_account();

-- When someone leaves, their purchases go with them, but the money did leave the bank.
create function private.keep_balance() returns trigger
  language plpgsql security definer set search_path = '' as
$$
begin
  if exists (select 1 from public.families where id = old.family_id) then
    insert into public.account_moves (family_id, kind, account_id, amount, label)
      select p.family_id, 'correct', p.account_id, -sum(p.amount), 'Spent by someone who left'
      from public.purchases p join public.accounts a on a.family_id = p.family_id and a.id = p.account_id
      where p.family_id = old.family_id and p.user_id = old.user_id and p.spent_on >= a.opened_on
      group by p.family_id, p.account_id;
  end if;
  return old;
end $$;
create trigger keep_balance before delete on public.members for each row execute function private.keep_balance();
revoke all on function private.set_account(), private.keep_balance() from public, anon, authenticated;

alter table public.accounts enable row level security;
alter table public.account_moves enable row level security;
revoke all on public.accounts, public.account_moves from anon, authenticated;
grant select, delete on public.accounts, public.account_moves to authenticated;
grant insert (id, family_id, bank, name, opening), update (bank, name, main_since, closed) on public.accounts to authenticated;
grant insert (id, family_id, kind, account_id, to_account_id, amount, label, income_id) on public.account_moves to authenticated;

do $$
declare t text;
begin
  foreach t in array array['accounts', 'account_moves'] loop
    execute format('create policy "head and partner" on public.%I for all to authenticated
      using (family_id = (select private.my_family()) and (select private.my_role()) in (''head'', ''partner''))
      with check (family_id = (select private.my_family()) and (select private.my_role()) in (''head'', ''partner''))', t);
    execute format('create trigger touch after insert or update or delete on public.%I for each row execute function private.touch_family()', t);
  end loop;
end $$;

-- Runs with the caller's own rights, so a Member gets nothing.
create function public.account_balances() returns table (id uuid, balance numeric)
  language sql stable security invoker set search_path = '' as
$$
  select a.id, a.opening
    + coalesce((select sum(case when m.kind in ('out', 'transfer') then -m.amount else m.amount end) from public.account_moves m where m.family_id = a.family_id and m.account_id = a.id), 0)
    + coalesce((select sum(m.amount) from public.account_moves m where m.family_id = a.family_id and m.to_account_id = a.id), 0)
    - coalesce((select sum(p.amount) from public.purchases p where p.family_id = a.family_id and p.account_id = a.id and p.spent_on >= a.opened_on), 0)
    - coalesce((select sum(r.amount) from public.repayments r where r.family_id = a.family_id and r.account_id = a.id and r.paid_on >= a.opened_on), 0)
  from public.accounts a
$$;

-- Sets the balance to what the bank says. The difference is worked out here, from the newest entries.
create function public.correct_balance(account uuid, actual numeric) returns void
  language plpgsql security invoker set search_path = '' as
$$
declare difference numeric := actual - (select b.balance from public.account_balances() b where b.id = account);
begin
  if difference is null then raise exception 'gone'; end if;
  if difference <> 0 then
    insert into public.account_moves (family_id, kind, account_id, amount) values (private.my_family(), 'correct', account, difference);
  end if;
end $$;
revoke all on function public.account_balances(), public.correct_balance(uuid, numeric) from public, anon;
grant execute on function public.account_balances(), public.correct_balance(uuid, numeric) to authenticated;
