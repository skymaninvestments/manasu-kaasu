-- Bills waiting to be paid. Each person sees their own; the head and partner see everyone's.
-- Paying one adds a purchase with the same id, so it can never be added twice.
create table public.to_pay (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  user_id uuid not null default auth.uid(),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 10000000),
  category text not null check (category in ('food', 'transport', 'groceries', 'shopping', 'fun', 'bills_other')),
  due_on date not null,
  created_at timestamptz not null default now(),
  foreign key (family_id, user_id) references public.members (family_id, user_id) on delete cascade
);
create index to_pay_due on public.to_pay (family_id, due_on);
create index to_pay_person on public.to_pay (family_id, user_id);

alter table public.to_pay enable row level security;
revoke all on public.to_pay from anon, authenticated;
grant select, delete on public.to_pay to authenticated;
grant insert (id, family_id, label, amount, category, due_on), update (label, amount, category, due_on) on public.to_pay to authenticated;
create policy "see bills to pay" on public.to_pay for select to authenticated
  using (family_id = (select private.my_family()) and (user_id = (select auth.uid()) or (select private.my_role()) in ('head', 'partner')));
create policy "add own bills to pay" on public.to_pay for insert to authenticated
  with check (family_id = (select private.my_family()) and user_id = (select auth.uid()));
create policy "change bills to pay" on public.to_pay for update to authenticated
  using (family_id = (select private.my_family()) and (user_id = (select auth.uid()) or (select private.my_role()) in ('head', 'partner')))
  with check (family_id = (select private.my_family()));
create policy "remove bills to pay" on public.to_pay for delete to authenticated
  using (family_id = (select private.my_family()) and (user_id = (select auth.uid()) or (select private.my_role()) in ('head', 'partner')));
create trigger touch after insert or update or delete on public.to_pay for each row execute function private.touch_family();

-- What the family has set aside in each basket: due this month, or late. Totals only, so everyone's "a day is safe" agrees.
create function public.month_to_pay(month_start date) returns table (category text, total numeric)
  language sql stable security definer set search_path = '' as
$$
  select t.category, sum(t.amount) from public.to_pay t
  where t.family_id = private.my_family()
    and t.due_on < (date_trunc('month', month_start) + interval '1 month')::date
    and not exists (select 1 from public.purchases p where p.id = t.id)
  group by t.category
$$;
revoke all on function public.month_to_pay(date) from public, anon;
grant execute on function public.month_to_pay(date) to authenticated;
