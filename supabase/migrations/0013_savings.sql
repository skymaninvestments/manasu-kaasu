-- Savings outside the bank accounts, such as a fixed deposit or gold. The family types what each is worth.
-- For the head and partner only. Never an account or folio number.
create table public.savings (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  kind text not null check (kind in ('deposit', 'mutual_funds', 'stocks', 'gold', 'other')),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 100000000),
  as_of date not null default (now() at time zone 'Asia/Kolkata')::date,
  created_at timestamptz not null default now()
);
create index savings_family on public.savings (family_id);

alter table public.savings enable row level security;
revoke all on public.savings from anon, authenticated;
grant select, delete on public.savings to authenticated;
grant insert (id, family_id, kind, name, amount), update (kind, name, amount, as_of) on public.savings to authenticated;
create policy "head and partner see savings" on public.savings for select to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'));
create policy "head and partner add savings" on public.savings for insert to authenticated
  with check (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'));
create policy "head and partner change savings" on public.savings for update to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'))
  with check (family_id = (select private.my_family()));
create policy "head and partner remove savings" on public.savings for delete to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'));
create trigger touch after insert or update or delete on public.savings for each row execute function private.touch_family();
