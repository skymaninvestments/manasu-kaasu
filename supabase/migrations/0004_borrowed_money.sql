-- Where extra money came from, who is owed, and what has been paid back.
-- All of it is hidden from Members. They get only totals, so the purse shows them the right amount.

create table public.lenders (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  kind text not null check (kind in ('card', 'loan', 'person')),
  name text not null check (char_length(btrim(name)) between 1 and 40), -- a nickname, never a card number
  statement_day int check (statement_day between 1 and 31),
  due_day int check (due_day between 1 and 31),
  owed numeric(12, 2) not null default 0 check (owed between 0 and 100000000), -- a card's bill from before the app, or the whole loan
  emi numeric(12, 2) check (emi > 0 and emi <= 100000000),
  due_on date, -- first EMI, the agreed day, or when a card's older bill is due
  finished boolean not null default false,
  created_at timestamptz not null default now(),
  unique (family_id, id),
  check (char_length(regexp_replace(name, '[^0-9]', '', 'g')) < 12),
  check (case kind
    when 'card' then statement_day is not null and due_day is not null and emi is null and (owed = 0) = (due_on is null)
    when 'loan' then statement_day is null and due_day is null and emi is not null and due_on is not null
    else statement_day is null and due_day is null and emi is null and due_on is not null and owed > 0 end)
);

create table public.top_ups (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  month date not null default date_trunc('month', now() at time zone 'Asia/Kolkata')::date check (extract(day from month) = 1),
  source text not null check (source in ('cash', 'save_less', 'past_savings', 'card', 'loan', 'person')),
  taken_from text check (taken_from in ('bank', 'deposit', 'mutual_funds', 'stocks', 'gold', 'other')),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 100000000),
  lender_id uuid,
  into_purse boolean not null default false, -- covers overspending during the month, not a gap in the plan
  created_at timestamptz not null default now(),
  check ((source in ('card', 'loan', 'person')) = (lender_id is not null)),
  check ((source = 'past_savings') = (taken_from is not null)),
  check (not (into_purse and source = 'card')),
  foreign key (family_id, lender_id) references public.lenders (family_id, id) on delete cascade
);
create index top_ups_month on public.top_ups (family_id, month);
create index top_ups_lender on public.top_ups (family_id, lender_id);

create table public.repayments (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  lender_id uuid not null,
  amount numeric(12, 2) not null check (amount > 0 and amount <= 100000000),
  due_on date not null, -- the due date this payment settles
  paid_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  from_purse numeric(12, 2) not null default 0, -- the part this month's plan had not set aside
  created_at timestamptz not null default now(),
  check (from_purse between 0 and amount),
  foreign key (family_id, lender_id) references public.lenders (family_id, id) on delete cascade
);
create index repayments_lender on public.repayments (family_id, lender_id);

alter table public.purchases
  add column lender_id uuid,
  add column next_statement boolean not null default false,
  add foreign key (family_id, lender_id) references public.lenders (family_id, id); -- a card with purchases cannot be removed
create index purchases_card on public.purchases (family_id, lender_id) where lender_id is not null;
grant insert (lender_id, next_statement), update (lender_id, next_statement) on public.purchases to authenticated;

-- Only the head and partner say that something was paid by card.
create function private.check_card() returns trigger
  language plpgsql security definer set search_path = '' as
$$
begin
  if tg_op = 'UPDATE' and new.lender_id is not distinct from old.lender_id and new.next_statement = old.next_statement then return new; end if;
  if new.lender_id is null then
    new.next_statement := false;
    if tg_op = 'INSERT' or old.lender_id is null then return new; end if;
  elsif not exists (select 1 from public.lenders where id = new.lender_id and family_id = new.family_id and kind = 'card') then
    raise exception 'not_a_card';
  end if;
  if private.my_role() = 'member' then raise exception 'only_head'; end if;
  return new;
end $$;
revoke all on function private.check_card() from public, anon, authenticated;
create trigger card before insert or update on public.purchases for each row execute function private.check_card();

alter table public.lenders enable row level security;
alter table public.top_ups enable row level security;
alter table public.repayments enable row level security;
revoke all on public.lenders, public.top_ups, public.repayments from anon, authenticated;
grant select, delete on public.lenders, public.top_ups, public.repayments to authenticated;
grant insert (id, family_id, kind, name, statement_day, due_day, owed, emi, due_on),
      update (name, statement_day, due_day, owed, emi, due_on, finished) on public.lenders to authenticated;
grant insert (id, family_id, source, taken_from, amount, lender_id, into_purse) on public.top_ups to authenticated;
grant insert (id, family_id, lender_id, amount, due_on, from_purse) on public.repayments to authenticated;

do $$
declare t text;
begin
  foreach t in array array['lenders', 'top_ups', 'repayments'] loop
    execute format('create policy "head and partner see" on public.%I for select to authenticated using (family_id = (select private.my_family()) and (select private.my_role()) in (''head'', ''partner''))', t);
    execute format('create policy "head adds" on public.%I for insert to authenticated with check (family_id = (select private.my_family()) and (select private.my_role()) = ''head'')', t);
    execute format('create policy "head removes" on public.%I for delete to authenticated using (family_id = (select private.my_family()) and (select private.my_role()) = ''head'')', t);
    execute format('create trigger touch after insert or update or delete on public.%I for each row execute function private.touch_family()', t);
  end loop;
end $$;
create policy "head changes" on public.lenders for update to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) = 'head');

-- Several sources, and any new lender they need, are saved together or not at all. The rules above still apply.
create function public.add_money(new_lenders jsonb, sources jsonb) returns void
  language plpgsql security invoker set search_path = '' as
$$
begin
  insert into public.lenders (id, family_id, kind, name, statement_day, due_day, owed, emi, due_on)
    select x.id, private.my_family(), x.kind, btrim(x.name), x.statement_day, x.due_day, coalesce(x.owed, 0), x.emi, x.due_on
    from jsonb_to_recordset(new_lenders) as x(id uuid, kind text, name text, statement_day int, due_day int, owed numeric, emi numeric, due_on date);
  insert into public.top_ups (id, family_id, source, taken_from, amount, lender_id, into_purse)
    select x.id, private.my_family(), x.source, x.taken_from, x.amount, x.lender_id, coalesce(x.into_purse, false)
    from jsonb_to_recordset(sources) as x(id uuid, source text, taken_from text, amount numeric, lender_id uuid, into_purse boolean);
end $$;

-- Totals only, so a Member's purse is right without showing them any borrowing.
create function public.month_cash(month_start date) returns table (card_planned numeric, card_spent numeric, from_purse numeric, added numeric)
  language sql stable security definer set search_path = '' as
$$
  with m as (select private.my_family() as fam, date_trunc('month', month_start)::date as first, (date_trunc('month', month_start) + interval '1 month')::date as next)
  select
    (select coalesce(sum(t.amount), 0) from public.top_ups t where t.family_id = m.fam and t.month = m.first and t.source = 'card'),
    (select coalesce(sum(p.amount), 0) from public.purchases p where p.family_id = m.fam and p.lender_id is not null and p.spent_on >= m.first and p.spent_on < m.next),
    (select coalesce(sum(r.from_purse), 0) from public.repayments r where r.family_id = m.fam and r.paid_on >= m.first and r.paid_on < m.next),
    (select coalesce(sum(t.amount), 0) from public.top_ups t where t.family_id = m.fam and t.month = m.first and t.into_purse)
  from m
$$;
revoke all on function public.add_money(jsonb, jsonb), public.month_cash(date) from public, anon;
grant execute on function public.add_money(jsonb, jsonb), public.month_cash(date) to authenticated;
