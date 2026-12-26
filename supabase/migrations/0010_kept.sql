-- Things someone asked about and then chose not to buy. Each person sees only their own. The family shares one total.
create table public.skips (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  user_id uuid not null default auth.uid(),
  label text not null default '' check (char_length(label) <= 60),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 10000000),
  category text not null check (category in ('food', 'transport', 'groceries', 'shopping', 'fun', 'bills_other')),
  skipped_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  created_at timestamptz not null default now(),
  foreign key (family_id, user_id) references public.members (family_id, user_id) on delete cascade
);
create index skips_month on public.skips (family_id, skipped_on);
create index skips_person on public.skips (family_id, user_id);

alter table public.skips enable row level security;
revoke all on public.skips from anon, authenticated;
grant select, delete on public.skips to authenticated;
grant insert (id, family_id, label, amount, category) on public.skips to authenticated;
create policy "own skips" on public.skips for all to authenticated
  using (family_id = (select private.my_family()) and user_id = (select auth.uid()))
  with check (family_id = (select private.my_family()) and user_id = (select auth.uid()));
create trigger touch after insert or delete on public.skips for each row execute function private.touch_family();

-- The total only, never who or what.
create function public.month_kept(month_start date) returns numeric
  language sql stable security definer set search_path = '' as
$$
  select coalesce(sum(s.amount), 0) from public.skips s
  where s.family_id = private.my_family()
    and s.skipped_on >= date_trunc('month', month_start)::date
    and s.skipped_on < (date_trunc('month', month_start) + interval '1 month')::date
$$;
revoke all on function public.month_kept(date) from public, anon;
grant execute on function public.month_kept(date) to authenticated;
