-- Families, their standing monthly plan, and purchases.
-- Income, the savings goal and named bills are hidden from Members by the database itself.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade, -- one family per person
  family_id uuid not null references public.families (id) on delete cascade,
  role text not null check (role in ('head', 'partner', 'member')),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  joined_at timestamptz not null default now(),
  unique (family_id, user_id)
);

create table public.plans (
  family_id uuid primary key references public.families (id) on delete cascade,
  savings_goal numeric(12, 2) not null default 0 check (savings_goal between 0 and 100000000)
);

-- Entered once and used every month until changed. Each line belongs to one person.
create table public.income (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  user_id uuid not null,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  amount numeric(12, 2) not null check (amount between 0 and 100000000),
  created_at timestamptz not null default now(),
  foreign key (family_id, user_id) references public.members (family_id, user_id) on delete cascade
);
create index income_owner on public.income (family_id, user_id);

create table public.baskets (
  family_id uuid not null references public.families (id) on delete cascade,
  category text not null check (category in ('food', 'transport', 'groceries', 'shopping', 'fun', 'bills_other')),
  budget numeric(12, 2) not null default 0 check (budget between 0 and 100000000),
  primary key (family_id, category)
);

-- Rent, EMI, school fees and other named monthly costs. Their total is the bills_other budget.
create table public.bills (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  amount numeric(12, 2) not null check (amount between 0 and 100000000),
  created_at timestamptz not null default now(),
  unique (family_id, id)
);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  user_id uuid not null default auth.uid(),
  label text not null default '' check (char_length(label) <= 60),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 100000000),
  category text not null check (category in ('food', 'transport', 'groceries', 'shopping', 'fun', 'bills_other')),
  feeling text check (feeling in ('happy', 'calm', 'bored', 'stressed', 'sad', 'angry', 'tired', 'neutral')),
  spent_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  bill_id uuid,
  created_at timestamptz not null default now(),
  foreign key (family_id, user_id) references public.members (family_id, user_id) on delete cascade,
  foreign key (family_id, bill_id) references public.bills (family_id, id) on delete set null (bill_id)
);
create index purchases_month on public.purchases (family_id, spent_on);
create index purchases_person on public.purchases (family_id, user_id);
-- A bill can be marked paid only once a month.
create unique index purchases_bill_once on public.purchases
  (family_id, bill_id, (extract(year from spent_on)), (extract(month from spent_on))) where bill_id is not null;

-- Who am I? These run as the owner so that the rules below do not call themselves.
create function private.my_family() returns uuid
  language sql stable security definer set search_path = '' as
$$ select family_id from public.members where user_id = (select auth.uid()) $$;

create function private.my_role() returns text
  language sql stable security definer set search_path = '' as
$$ select role from public.members where user_id = (select auth.uid()) $$;

revoke all on all functions in schema private from public, anon;
grant execute on function private.my_family(), private.my_role() to authenticated;

-- The bills_other budget always equals the total of the bill lines.
create function private.total_bills() returns trigger
  language plpgsql security definer set search_path = '' as
$$
declare fam uuid := coalesce(new.family_id, old.family_id);
begin
  update public.baskets set budget = (select coalesce(sum(amount), 0) from public.bills where family_id = fam)
  where family_id = fam and category = 'bills_other';
  return null;
end $$;
revoke all on function private.total_bills() from public, anon, authenticated;
create trigger bills_total after insert or update or delete on public.bills
  for each row execute function private.total_bills();

-- Creates the family, its head and six empty baskets together, or nothing at all.
create function public.create_family(family_name text, my_name text) returns uuid
  language plpgsql security definer set search_path = '' as
$$
declare fam uuid;
begin
  if (select auth.uid()) is null then raise exception 'Sign in first'; end if;
  if private.my_family() is not null then raise exception 'You already belong to a family'; end if;
  insert into public.families (name) values (btrim(family_name)) returning id into fam;
  insert into public.members (user_id, family_id, role, display_name) values ((select auth.uid()), fam, 'head', btrim(my_name));
  insert into public.plans (family_id) values (fam);
  insert into public.baskets (family_id, category)
    select fam, unnest(array['food', 'transport', 'groceries', 'shopping', 'fun', 'bills_other']);
  return fam;
end $$;

-- Totals only, so a Member can see what is left without seeing who bought what.
create function public.month_spending(month_start date) returns table (category text, total numeric)
  language sql stable security definer set search_path = '' as
$$
  select p.category, sum(p.amount) from public.purchases p
  where p.family_id = private.my_family()
    and p.spent_on >= date_trunc('month', month_start)::date
    and p.spent_on < (date_trunc('month', month_start) + interval '1 month')::date
  group by p.category
$$;
revoke all on function public.create_family(text, text), public.month_spending(date) from public, anon;
grant execute on function public.create_family(text, text), public.month_spending(date) to authenticated;

-- Tables: nothing for visitors who are not signed in, and only the columns people may change.
alter table public.families enable row level security;
alter table public.members enable row level security;
alter table public.plans enable row level security;
alter table public.income enable row level security;
alter table public.baskets enable row level security;
alter table public.bills enable row level security;
alter table public.purchases enable row level security;

revoke all on public.families, public.members, public.plans, public.income, public.baskets, public.bills, public.purchases from anon, authenticated;
grant select on public.families, public.members, public.plans, public.income, public.baskets, public.bills, public.purchases to authenticated;
grant update (name) on public.families to authenticated;
grant update (savings_goal) on public.plans to authenticated;
grant update (budget) on public.baskets to authenticated;
grant insert (family_id, user_id, label, amount), update (label, amount), delete on public.income to authenticated;
grant insert (family_id, label, amount), update (label, amount), delete on public.bills to authenticated;
grant insert (family_id, label, amount, category, feeling, spent_on, bill_id),
      update (label, amount, category, feeling, spent_on), delete on public.purchases to authenticated;

create policy "see own family" on public.families for select to authenticated using (id = (select private.my_family()));
create policy "head renames" on public.families for update to authenticated
  using (id = (select private.my_family()) and (select private.my_role()) = 'head');

create policy "see own family members" on public.members for select to authenticated using (family_id = (select private.my_family()));

create policy "head and partner see plan" on public.plans for select to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'));
create policy "head changes plan" on public.plans for update to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) = 'head');

-- Heads handle anyone's income. A partner sees all of it and changes only their own.
create policy "head and partner see income" on public.income for select to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'));
create policy "add income" on public.income for insert to authenticated
  with check (family_id = (select private.my_family())
    and ((select private.my_role()) = 'head' or ((select private.my_role()) = 'partner' and user_id = (select auth.uid()))));
create policy "change income" on public.income for update to authenticated
  using (family_id = (select private.my_family())
    and ((select private.my_role()) = 'head' or ((select private.my_role()) = 'partner' and user_id = (select auth.uid()))));
create policy "remove income" on public.income for delete to authenticated
  using (family_id = (select private.my_family())
    and ((select private.my_role()) = 'head' or ((select private.my_role()) = 'partner' and user_id = (select auth.uid()))));

create policy "everyone sees baskets" on public.baskets for select to authenticated using (family_id = (select private.my_family()));
create policy "head changes baskets" on public.baskets for update to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) = 'head' and category <> 'bills_other');

create policy "head and partner see bills" on public.bills for select to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'));
create policy "head adds bills" on public.bills for insert to authenticated
  with check (family_id = (select private.my_family()) and (select private.my_role()) = 'head');
create policy "head changes bills" on public.bills for update to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) = 'head');
create policy "head removes bills" on public.bills for delete to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) = 'head');

-- Members see their own purchases; the head and partner see everyone's.
create policy "see purchases" on public.purchases for select to authenticated
  using (family_id = (select private.my_family())
    and (user_id = (select auth.uid()) or (select private.my_role()) in ('head', 'partner')));
create policy "add own purchases" on public.purchases for insert to authenticated
  with check (family_id = (select private.my_family()) and user_id = (select auth.uid())
    and (bill_id is null or (select private.my_role()) in ('head', 'partner')));
create policy "change purchases" on public.purchases for update to authenticated
  using (family_id = (select private.my_family()) and (user_id = (select auth.uid()) or (select private.my_role()) = 'head'));
create policy "remove purchases" on public.purchases for delete to authenticated
  using (family_id = (select private.my_family()) and (user_id = (select auth.uid()) or (select private.my_role()) = 'head'));
