-- Subscriptions: what renews, when, and who pays. The head and partner run them. Members never see them.
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40 and char_length(regexp_replace(name, '[^0-9]', '', 'g')) < 8),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 10000000),
  every text not null check (every in ('month', 'quarter', 'year')),
  first_on date not null, -- one renewal date; the others are counted from it
  settled_on date, -- the last renewal the family has answered for
  checked_on date, -- the renewal for which someone said "still using it"
  stopping boolean not null default false, -- on the "to cancel" list
  used_by text check (char_length(btrim(used_by)) between 1 and 40),
  category text not null default 'fun' check (category in ('food', 'transport', 'groceries', 'shopping', 'fun', 'bills_other')),
  lender_id uuid,
  account_id uuid,
  created_at timestamptz not null default now(),
  check (lender_id is null or account_id is null),
  foreign key (family_id, lender_id) references public.lenders (family_id, id) on delete set null (lender_id),
  foreign key (family_id, account_id) references public.accounts (family_id, id) on delete set null (account_id)
);
create index subscriptions_family on public.subscriptions (family_id);
create index subscriptions_lender on public.subscriptions (family_id, lender_id) where lender_id is not null;
create index subscriptions_account on public.subscriptions (family_id, account_id) where account_id is not null;

alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant select, delete on public.subscriptions to authenticated;
grant insert (id, family_id, name, amount, every, first_on, used_by, category, lender_id, account_id),
      update (name, amount, every, first_on, settled_on, checked_on, stopping, used_by, category, lender_id, account_id) on public.subscriptions to authenticated;
create policy "head and partner" on public.subscriptions for all to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'))
  with check (family_id = (select private.my_family()) and (select private.my_role()) in ('head', 'partner'));
create trigger touch after insert or update or delete on public.subscriptions for each row execute function private.touch_family();

-- One renewal is answered once, even if two phones answer together. With a purchase id, the money is added to spending.
-- Runs with the caller's own rights, so the rules above still apply.
create function public.settle_subscription(sub uuid, due date, purchase uuid default null) returns void
  language plpgsql security invoker set search_path = '' as
$$
declare s public.subscriptions;
begin
  update public.subscriptions set settled_on = due where id = sub and (settled_on is null or settled_on < due) returning * into s;
  if not found then
    if not exists (select 1 from public.subscriptions where id = sub) then raise exception 'gone'; end if;
    return;
  end if;
  if purchase is not null then
    insert into public.purchases (id, family_id, label, amount, category, spent_on, lender_id, account_id)
      values (purchase, s.family_id, btrim(s.name), s.amount, s.category, due, s.lender_id, s.account_id);
  end if;
end $$;
revoke all on function public.settle_subscription(uuid, date, uuid) from public, anon;
grant execute on function public.settle_subscription(uuid, date, uuid) to authenticated;
