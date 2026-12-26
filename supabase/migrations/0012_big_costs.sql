-- Big costs that come now and then, such as insurance or a festival. A little is set aside in the plan each month.
-- What is set aside is always worked out from these dates, never stored month by month. For the head and partner only.
create table public.big_costs (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 10000000),
  had numeric(12, 2) not null default 0, -- already set aside before start_on
  start_on date not null check (extract(day from start_on) = 1),
  due_on date not null,
  paid_on date,
  created_at timestamptz not null default now(),
  check (had >= 0 and had <= amount),
  check (due_on >= start_on)
);
create index big_costs_family on public.big_costs (family_id, due_on);

alter table public.big_costs enable row level security;
revoke all on public.big_costs from anon, authenticated;
grant select, delete on public.big_costs to authenticated;
grant insert (id, family_id, label, amount, had, start_on, due_on), update (label, amount, had, start_on, due_on, paid_on) on public.big_costs to authenticated;
create policy "head and partner see big costs" on public.big_costs for select to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'));
create policy "head and partner add big costs" on public.big_costs for insert to authenticated
  with check (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'));
create policy "head and partner change big costs" on public.big_costs for update to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'))
  with check (family_id = (select private.my_family()));
create policy "head and partner remove big costs" on public.big_costs for delete to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'));
create trigger touch after insert or update or delete on public.big_costs for each row execute function private.touch_family();
